import type Phaser from 'phaser';
import { COLORS, RES } from './config';
import { curve, Pencil, seeded, type Pt } from './pencil';

/** Each animation frame is a square this big, with the feet at FEET_Y. */
const CELL = 104;
const FEET_Y = 92;
const SHEET_COLS = 6;

const HEAD = 11;
const TORSO = 21;
const ARM = 11.5;
const LEG = 14.5;

/**
 * One drawing of the stick man, facing right. The origin is on the ground between his feet.
 * Index 0 is the far arm or leg, index 1 the near one.
 */
interface Pose {
  hip: Pt;
  /** Forward lean of the body, in radians. */
  lean: number;
  /** Relative to the shoulders. */
  hands: [Pt, Pt];
  feet: [Pt, Pt];
  /** Which way something in the near hand points, in degrees. 0 = forward, negative = up. */
  grip: number;
}

interface Anim {
  frames: Pose[];
  fps: number;
}

const wave = (i: number, n: number, phase = 0) => Math.sin(((i / n + phase) % 1) * Math.PI * 2);
const frames = (n: number, pose: (i: number) => Pose) => Array.from({ length: n }, (_, i) => pose(i));

interface SwingStep {
  hand: Pt;
  lean: number;
  grip: number;
}

/** From behind the head down to the front. */
const FORWARD: SwingStep[] = [
  { hand: { x: -10, y: -13 }, lean: -0.12, grip: -150 },
  { hand: { x: 13, y: -16 }, lean: 0.12, grip: -70 },
  { hand: { x: 22, y: 1 }, lean: 0.28, grip: 8 },
  { hand: { x: 15, y: 13 }, lean: 0.3, grip: 48 },
];

/** From the front up over the head. */
const UPWARD: SwingStep[] = [
  { hand: { x: 18, y: 6 }, lean: 0.12, grip: 15 },
  { hand: { x: 19, y: -11 }, lean: 0, grip: -45 },
  { hand: { x: 5, y: -22 }, lean: -0.1, grip: -88 },
  { hand: { x: -9, y: -19 }, lean: -0.15, grip: -128 },
];

/** From the front down under his feet. */
const DOWNWARD: SwingStep[] = [
  { hand: { x: 18, y: -9 }, lean: 0.1, grip: -25 },
  { hand: { x: 20, y: 8 }, lean: 0.25, grip: 45 },
  { hand: { x: 6, y: 21 }, lean: 0.3, grip: 90 },
  { hand: { x: -4, y: 21 }, lean: 0.25, grip: 112 },
];

/** Four drawings of a swing. */
const swing = (steps: SwingStep[], feet: [Pt, Pt], hipY: number): Pose[] =>
  steps.map(({ hand, lean, grip }) => ({ hip: { x: 0, y: hipY }, lean, grip, hands: [{ x: -15, y: 9 }, hand], feet }));

const ANIMS = {
  idle: {
    fps: 6,
    frames: frames(4, (i) => ({
      hip: { x: 0, y: -27 + wave(i, 4) * 0.6 },
      lean: 0.02,
      hands: [{ x: -9, y: 20 + wave(i, 4) * 0.6 }, { x: 10, y: 20 + wave(i, 4) * 0.6 }],
      feet: [{ x: -8, y: 0 }, { x: 8, y: 0 }],
      grip: -62 + wave(i, 4) * 2,
    })),
  },
  run: {
    fps: 18,
    frames: frames(8, (i) => {
      // Half of the cycle the foot slides back along the ground, the other half it swings forward.
      const foot = (phase: number): Pt => {
        const a = (i / 8 + phase) * Math.PI * 2;
        const lift = Math.max(0, -Math.sin(a));
        return { x: 19 * Math.cos(a) - 3 - lift * 4, y: -lift * 14 };
      };
      const hand = (phase: number): Pt => {
        const swing = Math.cos((i / 8 + phase) * Math.PI * 2);
        return { x: 3 + 15 * swing, y: 11 - 5 * swing };
      };
      return {
        hip: { x: 0, y: -25 - Math.abs(wave(i, 8)) * 2.5 },
        lean: 0.24,
        hands: [hand(0), hand(0.5)],
        feet: [foot(0.5), foot(0)],
        grip: -38 + wave(i, 8, 0.25) * 9,
      };
    }),
  },
  jump: {
    fps: 8,
    frames: frames(2, (i) => ({
      hip: { x: 0, y: -28 },
      lean: 0.1,
      hands: [{ x: -20, y: 3 - i }, { x: 21, y: -7 + i }],
      feet: [{ x: -9, y: -2 + i }, { x: 9, y: -14 }],
      grip: -35,
    })),
  },
  fall: {
    fps: 10,
    frames: frames(2, (i) => ({
      hip: { x: 0, y: -29 },
      lean: -0.05,
      hands: [{ x: -21, y: -2 - i * 5 }, { x: 21, y: -7 + i * 5 }],
      feet: [{ x: -11, y: -5 + i * 2 }, { x: 11, y: -3 - i * 2 }],
      grip: -55,
    })),
  },
  // Hanging from an open umbrella, held up in front of him.
  float: {
    fps: 4,
    frames: frames(4, (i) => ({
      hip: { x: 0, y: -28 },
      lean: -0.06 + wave(i, 4) * 0.05,
      hands: [{ x: -12, y: 15 + wave(i, 4) }, { x: 13, y: -15 }],
      feet: [{ x: -7 - wave(i, 4) * 2, y: -2 }, { x: 7 - wave(i, 4) * 2, y: -6 }],
      grip: -90,
    })),
  },
  land: {
    fps: 10,
    frames: frames(2, (i) => ({
      hip: { x: -2, y: -16 - i * 2 },
      lean: 0.35,
      hands: [{ x: -17, y: 9 }, { x: 17, y: 11 }],
      feet: [{ x: -11, y: 0 }, { x: 10, y: 0 }],
      grip: -25,
    })),
  },
  // Turning around: already facing the new way, feet still sliding the old way behind him.
  skid: {
    fps: 10,
    frames: frames(2, (i) => ({
      hip: { x: 3, y: -22 - i },
      lean: 0.3,
      hands: [{ x: -14, y: 6 }, { x: 16, y: 4 + i }],
      feet: [{ x: -16, y: 0 }, { x: -2, y: 0 }],
      grip: -48,
    })),
  },
  // Leaning back with one leg stretched out, and whatever he holds pointing ahead over his legs.
  slide: {
    fps: 12,
    frames: frames(2, (i) => ({
      hip: { x: -5, y: -7 },
      lean: -1.0,
      hands: [{ x: -11, y: 14 - i }, { x: 21, y: -8 + i * 0.6 }],
      feet: [{ x: 11, y: 0 }, { x: 24, y: -1 - i }],
      grip: -4,
    })),
  },
  // Sliding down a wall that is right in front of him.
  wall: {
    fps: 8,
    frames: frames(2, (i) => ({
      hip: { x: -3, y: -26 },
      lean: 0.04,
      hands: [{ x: 13, y: -13 + i }, { x: -10, y: 12 }],
      feet: [{ x: 9, y: -13 }, { x: 9, y: -1 - i }],
      grip: 152,
    })),
  },
  // Whatever he holds is up in front of his face. Without a sword, both arms are.
  parry: {
    fps: 10,
    frames: frames(2, (i) => ({
      hip: { x: -2, y: -24 },
      lean: -0.06,
      hands: [{ x: 14 + i, y: -7 }, { x: 18 + i, y: 1 }],
      feet: [{ x: -14, y: 0 }, { x: 12, y: 0 }],
      grip: -84,
    })),
  },
  // Held over his head like a roof, or flat under him.
  parryUp: {
    fps: 10,
    frames: frames(2, (i) => ({
      hip: { x: 0, y: -23 },
      lean: 0,
      hands: [{ x: -12, y: 8 }, { x: 17, y: -14 - i }],
      feet: [{ x: -12, y: 0 }, { x: 12, y: 0 }],
      grip: -152,
    })),
  },
  parryDown: {
    fps: 10,
    frames: frames(2, (i) => ({
      hip: { x: 0, y: -29 },
      lean: 0.22,
      hands: [{ x: 9, y: 20 + i }, { x: -13, y: 18 + i }],
      feet: [{ x: -13, y: -15 }, { x: 9, y: -17 }],
      grip: 4,
    })),
  },
  hurt: {
    fps: 12,
    frames: frames(2, (i) => ({
      hip: { x: 2, y: -26 },
      lean: -0.5,
      hands: [{ x: 13, y: -16 + i * 3 }, { x: 20, y: -5 - i * 2 }],
      feet: [{ x: 6, y: 0 }, { x: 19, y: -9 + i * 2 }],
      grip: -30,
    })),
  },
  // Flat on his back.
  dead: {
    fps: 4,
    frames: frames(2, () => ({
      hip: { x: 6, y: -4 },
      lean: -1.5,
      hands: [{ x: 10, y: 4 }, { x: -20, y: 2 }],
      feet: [{ x: 28, y: -1 }, { x: 33, y: -1 }],
      grip: 178,
    })),
  },
  swing: { fps: 16, frames: swing(FORWARD, [{ x: -13, y: 0 }, { x: 14, y: 0 }], -25) },
  airSwing: { fps: 16, frames: swing(FORWARD, [{ x: -9, y: -2 }, { x: 9, y: -14 }], -28) },
  swingUp: { fps: 16, frames: swing(UPWARD, [{ x: -12, y: 0 }, { x: 12, y: 0 }], -26) },
  airSwingUp: { fps: 16, frames: swing(UPWARD, [{ x: -8, y: -1 }, { x: 7, y: -12 }], -28) },
  swingDown: { fps: 16, frames: swing(DOWNWARD, [{ x: -14, y: -14 }, { x: 10, y: -17 }], -30) },
} satisfies Record<string, Anim>;

export type StickAnim = keyof typeof ANIMS;
const NAMES = Object.keys(ANIMS) as StickAnim[];

export const STICKMAN_KEY = 'stickman';
/** Sprite origin that puts the feet on the sprite's position. */
export const STICKMAN_ORIGIN = { x: 0.5, y: FEET_Y / CELL };

/** Where the near hand is in each frame, measured from the feet, and where it points. */
export const GRIPS: { x: number; y: number; angle: number }[] = [];

/** Draws every frame with the pencil and registers the animations. */
export function createStickman(scene: Phaser.Scene): void {
  if (scene.textures.exists(STICKMAN_KEY)) return;
  const total = NAMES.reduce((sum, name) => sum + ANIMS[name].frames.length, 0);
  const rows = Math.ceil(total / SHEET_COLS);
  const size = CELL * RES;
  const texture = scene.textures.createCanvas(STICKMAN_KEY, SHEET_COLS * size, rows * size)!;
  const ctx = texture.context;

  let index = 0;
  for (const name of NAMES) {
    const keys = ANIMS[name].frames.map((pose) => {
      const x = (index % SHEET_COLS) * size;
      const y = Math.floor(index / SHEET_COLS) * size;
      ctx.setTransform(RES, 0, 0, RES, x + (CELL / 2) * RES, y + FEET_Y * RES);
      // A new seed per frame redraws the lines slightly differently, so he shimmers like a flipbook.
      drawPose(ctx, pose, seeded(100 + index));
      texture.add(index, 0, x, y, size, size);
      GRIPS[index] = { ...nearHand(pose), angle: pose.grip };
      return { key: STICKMAN_KEY, frame: index++ };
    });
    scene.anims.create({ key: name, frames: keys, frameRate: ANIMS[name].fps, repeat: -1 });
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  texture.refresh();
}

const upwards = (pose: Pose): Pt => ({ x: Math.sin(pose.lean), y: -Math.cos(pose.lean) });

function shoulderOf(pose: Pose): Pt {
  const up = upwards(pose);
  return { x: pose.hip.x + up.x * (TORSO - 3), y: pose.hip.y + up.y * (TORSO - 3) };
}

function nearHand(pose: Pose): Pt {
  const shoulder = shoulderOf(pose);
  return { x: shoulder.x + pose.hands[1].x, y: shoulder.y + pose.hands[1].y };
}

/** Draws one pose with the feet at 0,0. */
function drawPose(ctx: CanvasRenderingContext2D, pose: Pose, rnd: () => number): void {
  const pencil = new Pencil(ctx, rnd);
  const up = upwards(pose);
  const along = (d: number): Pt => ({ x: pose.hip.x + up.x * d, y: pose.hip.y + up.y * d });
  const shoulder = shoulderOf(pose);
  const head = along(TORSO + HEAD - 1);

  const limb = (from: Pt, to: Pt, bone: number, bend: number, dark: number) =>
    pencil.stroke(curve([from, joint(from, to, bone, bend), to], 6), { width: 2.8, dark, wobble: 0.5 });
  const arm = (i: 0 | 1, dark: number) =>
    limb(shoulder, { x: shoulder.x + pose.hands[i].x, y: shoulder.y + pose.hands[i].y }, ARM, 1, dark);
  const leg = (i: 0 | 1, dark: number) => limb(pose.hip, pose.feet[i], LEG, -1, dark);

  // Pressed much harder than the platforms, so he stands out. The far arm and leg are a bit lighter.
  arm(0, 1.5);
  leg(0, 1.5);
  pencil.sketchLine(pose.hip, along(TORSO), { width: 2.7, dark: 2.2, wobble: 0.4 });
  leg(1, 2.4);
  arm(1, 2.4);

  ctx.fillStyle = COLORS.paper;
  ctx.beginPath();
  ctx.arc(head.x, head.y, HEAD, 0, Math.PI * 2);
  ctx.fill();
  pencil.loop(head.x, head.y, HEAD, { width: 2.7, dark: 2.2 });
}

/** Where the elbow or knee goes, for two bones of equal length between two points. */
function joint(a: Pt, b: Pt, bone: number, bend: number): Pt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const out = Math.sqrt(Math.max(0, bone * bone - (d / 2) * (d / 2))) * bend;
  return { x: a.x + dx / 2 - (dy / d) * out, y: a.y + dy / 2 + (dx / d) * out };
}
