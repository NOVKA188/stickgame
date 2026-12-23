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
}

interface Anim {
  frames: Pose[];
  fps: number;
}

const wave = (i: number, n: number, phase = 0) => Math.sin(((i / n + phase) % 1) * Math.PI * 2);
const frames = (n: number, pose: (i: number) => Pose) => Array.from({ length: n }, (_, i) => pose(i));

const ANIMS = {
  idle: {
    fps: 6,
    frames: frames(4, (i) => ({
      hip: { x: 0, y: -27 + wave(i, 4) * 0.6 },
      lean: 0.02,
      hands: [{ x: -9, y: 20 + wave(i, 4) * 0.6 }, { x: 10, y: 20 + wave(i, 4) * 0.6 }],
      feet: [{ x: -8, y: 0 }, { x: 8, y: 0 }],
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
    })),
  },
  fall: {
    fps: 10,
    frames: frames(2, (i) => ({
      hip: { x: 0, y: -29 },
      lean: -0.05,
      hands: [{ x: -21, y: -2 - i * 5 }, { x: 21, y: -7 + i * 5 }],
      feet: [{ x: -11, y: -5 + i * 2 }, { x: 11, y: -3 - i * 2 }],
    })),
  },
  land: {
    fps: 10,
    frames: frames(2, (i) => ({
      hip: { x: -2, y: -16 - i * 2 },
      lean: 0.35,
      hands: [{ x: -17, y: 9 }, { x: 17, y: 11 }],
      feet: [{ x: -11, y: 0 }, { x: 10, y: 0 }],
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
    })),
  },
} satisfies Record<string, Anim>;

export type StickAnim = keyof typeof ANIMS;
const NAMES = Object.keys(ANIMS) as StickAnim[];

export const STICKMAN_KEY = 'stickman';
/** Sprite origin that puts the feet on the sprite's position. */
export const STICKMAN_ORIGIN = { x: 0.5, y: FEET_Y / CELL };

/** Draws every frame with the pencil and registers the animations. */
export function createStickman(scene: Phaser.Scene): void {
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
      return { key: STICKMAN_KEY, frame: index++ };
    });
    scene.anims.create({ key: name, frames: keys, frameRate: ANIMS[name].fps, repeat: -1 });
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  texture.refresh();
}

function drawPose(ctx: CanvasRenderingContext2D, pose: Pose, rnd: () => number): void {
  const pencil = new Pencil(ctx, rnd);
  const up = { x: Math.sin(pose.lean), y: -Math.cos(pose.lean) };
  const along = (d: number): Pt => ({ x: pose.hip.x + up.x * d, y: pose.hip.y + up.y * d });
  const shoulder = along(TORSO - 3);
  const neck = along(TORSO);
  const head = along(TORSO + HEAD - 1);

  const limb = (from: Pt, to: Pt, bone: number, bend: number, dark: number) =>
    pencil.stroke(curve([from, joint(from, to, bone, bend), to], 6), { width: 2.7, dark, wobble: 0.5 });
  const arm = (i: 0 | 1, dark: number) =>
    limb(shoulder, { x: shoulder.x + pose.hands[i].x, y: shoulder.y + pose.hands[i].y }, ARM, 1, dark);
  const leg = (i: 0 | 1, dark: number) => limb(pose.hip, pose.feet[i], LEG, -1, dark);

  // Pressed much harder than the platforms, so he stands out. The far arm and leg are lighter.
  arm(0, 1.3);
  leg(0, 1.3);
  pencil.sketchLine(pose.hip, neck, { width: 2.6, dark: 1.8, wobble: 0.4 });
  leg(1, 2.2);
  arm(1, 2.2);

  ctx.fillStyle = COLORS.paper;
  ctx.beginPath();
  ctx.arc(head.x, head.y, HEAD, 0, Math.PI * 2);
  ctx.fill();
  pencil.loop(head.x, head.y, HEAD, { width: 2.5, dark: 1.9 });
  for (const x of [2.2, 6.6]) {
    pencil.stroke([{ x: head.x + x, y: head.y - 3 }, { x: head.x + x, y: head.y + 1.2 }], {
      width: 2,
      dark: 2.6,
      wobble: 0,
      taper: false,
    });
  }
}

/** Where the elbow or knee goes, for two bones of equal length between two points. */
function joint(a: Pt, b: Pt, bone: number, bend: number): Pt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const out = Math.sqrt(Math.max(0, bone * bone - (d / 2) * (d / 2))) * bend;
  return { x: a.x + dx / 2 - (dy / d) * out, y: a.y + dy / 2 + (dx / d) * out };
}
