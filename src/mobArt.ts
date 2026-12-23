import type Phaser from 'phaser';
import type { MobId } from './mobs';
import { curve, seeded, type Pencil, type Pt } from './pencil';
import { drawnTexture } from './ui';

/** `ready` is the warning before an attack. */
export const MOB_POSES = ['walk0', 'walk1', 'walk2', 'walk3', 'ready', 'attack', 'dizzy'] as const;
export type MobPose = (typeof MOB_POSES)[number];
type Mood = 'angry' | 'dizzy';

const CELL = 110;
const FEET_Y = 96;
/** Image origin that puts the feet on the image's position. */
export const MOB_ORIGIN = { x: 0.5, y: FEET_Y / CELL };

/** One drawing of an enemy, facing right. */
export function mobTexture(scene: Phaser.Scene, id: MobId, pose: MobPose, scale = 1): string {
  return drawnTexture(scene, `mob:${id}:${pose}:${scale}`, CELL * scale, CELL * scale, (pencil, ctx) => {
    ctx.scale(scale, scale);
    ctx.translate(CELL / 2, FEET_Y);
    ({ scribble: drawScribble, inkBottle: drawInkBottle, eraser: drawEraser })[id](pencil, pose, ctx);
  });
}

/** An angry ball of scribbles on two thin legs. */
function drawScribble(pencil: Pencil, pose: MobPose): void {
  const shape = {
    ready: { y: -19, rx: 21, ry: 14, feet: [{ x: -11, y: 0 }, { x: 11, y: 0 }] },
    attack: { y: -30, rx: 16, ry: 19, feet: [{ x: -17, y: -6 }, { x: -7, y: -3 }] },
    dizzy: { y: -22, rx: 19, ry: 16, feet: [{ x: -14, y: 0 }, { x: 14, y: 0 }] },
  }[pose as string] ?? { y: -26 - (stepOf(pose) % 2) * 2, rx: 18, ry: 17, feet: walkingFeet(pose, 6, 7) };
  const { y, rx, ry, feet } = shape;

  feet.forEach((foot, i) => {
    const hip = { x: i ? 6 : -6, y: y + ry - 5 };
    pencil.stroke([hip, foot, { x: foot.x + 5, y: foot.y }], { width: 2.4, dark: 1.6, wobble: 0.5 });
  });
  pencil.fillShape(oval(0, y, rx, ry));
  // Always the same tangle, so he keeps his shape while the pencil lines shimmer.
  const own = seeded(11);
  const tangle: Pt[] = Array.from({ length: 46 }, (_, i) => {
    const angle = i * 2.6 + own() * 1.2;
    const r = 0.45 + own() * 0.55;
    return { x: Math.cos(angle) * rx * r, y: y + Math.sin(angle) * ry * r };
  });
  pencil.stroke(curve(tangle, 5), { width: 1.9, dark: 0.95, wobble: 0.6 });
  pencil.stroke(oval(0, y, rx, ry, 1.6), { width: 2.2, dark: 1.3, wobble: 1.6 });
  face(pencil, 5, y - 1, moodOf(pose));
  if (pose === 'ready') warning(pencil, 0, y - ry - 8);
}

/** Spits ink out of its neck. */
function drawInkBottle(pencil: Pencil, pose: MobPose): void {
  const [sx, sy] = pose === 'ready' ? [1.16, 0.8] : pose === 'attack' ? [0.88, 1.16] : [1, 1 + (stepOf(pose) % 2) * 0.03];
  const at = (x: number, y: number): Pt => ({ x: x * sx, y: y * sy });
  const outline = [at(-8, -31), at(-8, -26), at(-16, -20), at(-17, -1), at(17, -1), at(16, -20), at(8, -26), at(8, -31)];
  pencil.fillShape(outline);
  // Ink up to the shoulders.
  for (let y = -3; y > -19; y -= 2.4) {
    pencil.stroke([at(-15, y), at(15, y - 1)], { width: 2.4, dark: 1.1, wobble: 0.5 });
  }
  const line = { width: 2.4, dark: 1.5, wobble: 0.5, taper: false };
  for (let i = 1; i < outline.length; i++) pencil.stroke([outline[i - 1], outline[i]], line);
  pencil.sketchLine(at(-11, -33), at(11, -33), { width: 3.4, dark: 1.6, wobble: 0.4 });
  face(pencil, 3 * sx, -12 * sy, moodOf(pose));
  if (pose === 'ready') warning(pencil, 0, -36 * sy - 6);
}

/** A big school eraser in its paper sleeve. */
function drawEraser(pencil: Pencil, pose: MobPose, ctx: CanvasRenderingContext2D): void {
  const tilt = { ready: -0.2, attack: 0.13, dizzy: 0.05 }[pose as string] ?? (stepOf(pose) % 2 ? 0.03 : -0.03);
  const feet = pose === 'ready' ? [{ x: -16, y: 0 }, { x: 10, y: 0 }] : walkingFeet(pose, 13, 6);
  feet.forEach((foot, i) => {
    pencil.stroke([{ x: i ? 13 : -13, y: -12 }, foot, { x: foot.x + 6, y: foot.y }], { width: 3, dark: 1.6, wobble: 0.4 });
  });

  ctx.save();
  ctx.translate(0, -8);
  ctx.rotate(tilt);
  const top = -36;
  const block: Pt[] = [{ x: -29, y: top }, { x: 23, y: top }, { x: 29, y: top + 7 }, { x: 29, y: -5 }, { x: 24, y: 0 }, { x: -29, y: 0 }, { x: -29, y: top }];
  pencil.fillShape(block);
  for (let i = 1; i < block.length; i++) pencil.sketchLine(block[i - 1], block[i], { width: 2.4, dark: 1.3, wobble: 0.5 });
  // The sleeve covers the back, with stripes on it.
  pencil.sketchLine({ x: 1, y: top }, { x: 1, y: 0 }, { width: 2.4, dark: 1.3, wobble: 0.4 });
  for (let x = -25; x < 0; x += 5) pencil.stroke([{ x: x + 3, y: top + 3 }, { x: x - 2, y: -3 }], { width: 2, dark: 0.8, wobble: 0.6 });
  face(pencil, 15, top + 15, moodOf(pose), 5.5);
  ctx.restore();

  if (pose === 'ready') warning(pencil, 4, -60);
  if (pose === 'attack') {
    for (const [y, length] of [[-34, 14], [-22, 20], [-10, 12]]) {
      pencil.stroke([{ x: -34, y }, { x: -34 - length, y }], { width: 1.8, dark: 0.8 });
    }
  }
}

const stepOf = (pose: MobPose) => (pose.startsWith('walk') ? Number(pose.slice(4)) : 0);
const moodOf = (pose: MobPose): Mood => (pose === 'dizzy' ? 'dizzy' : 'angry');

/** Each foot steps back and forth under its own hip, which is `apart` from the middle. */
function walkingFeet(pose: MobPose, apart: number, lift: number): Pt[] {
  return [-1, 1].map((side) => {
    const angle = (stepOf(pose) / 4) * Math.PI * 2 + (side > 0 ? Math.PI : 0) + 0.8;
    return { x: side * apart + Math.cos(angle) * 7, y: -Math.max(0, -Math.sin(angle)) * lift };
  });
}

function oval(cx: number, cy: number, rx: number, ry: number, turns = 1): Pt[] {
  const count = Math.round(28 * turns);
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = -2 + (i / count) * turns * Math.PI * 2;
    return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
  });
}

function face(pencil: Pencil, x: number, y: number, mood: Mood, apart = 6): void {
  for (const side of [-1, 1]) {
    const eye = { x: x + side * apart, y };
    pencil.fillShape(oval(eye.x, eye.y, 5, 5.5));
    pencil.stroke(oval(eye.x, eye.y, 5, 5.5), { width: 1.6, dark: 1.4, wobble: 0.2 });
    const line = { width: 2.2, dark: 1.8, wobble: 0.1, taper: false };
    if (mood === 'dizzy') {
      pencil.stroke([{ x: eye.x - 2.5, y: y - 2.5 }, { x: eye.x + 2.5, y: y + 2.5 }], line);
      pencil.stroke([{ x: eye.x + 2.5, y: y - 2.5 }, { x: eye.x - 2.5, y: y + 2.5 }], line);
    } else {
      pencil.stroke([{ x: eye.x + 1, y: y - 0.5 }, { x: eye.x + 2, y: y + 1.5 }], { ...line, width: 3 });
      pencil.stroke([{ x: eye.x + side * 5.5, y: y - 8 }, { x: eye.x - side * 5, y: y - 3.5 }], { ...line, width: 2.6 });
    }
  }
}

/** Three short lines that say: something is coming. */
function warning(pencil: Pencil, x: number, y: number): void {
  for (const lean of [-0.6, 0, 0.6]) {
    pencil.stroke(
      [{ x: x + lean * 9, y }, { x: x + lean * 20, y: y - 11 + Math.abs(lean) * 5 }],
      { width: 2.6, dark: 1.8, wobble: 0.2 },
    );
  }
}
