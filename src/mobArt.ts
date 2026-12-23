import type Phaser from 'phaser';
import type { MobId } from './mobs';
import { curve, seeded, type Pencil, type Pt } from './pencil';
import { drawnTexture } from './ui';

/** `ready` is the warning before an attack. Only some have their own `rest` drawing. */
export const MOB_POSES = ['walk0', 'walk1', 'walk2', 'walk3', 'ready', 'attack', 'dizzy', 'rest'] as const;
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
    DRAWINGS[id](pencil, pose, ctx);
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

const PAPER_LINE = { width: 2.2, dark: 1.45, wobble: 0.4, taper: false };

/** Folded paper: white inside, with a clear edge. `shade` puts pencil lines on the side away from the light. */
function sheet(pencil: Pencil, points: Pt[], shade = false): void {
  pencil.fillShape([...points, points[0]]);
  if (shade) {
    const [a, b, c] = points;
    for (let t = 0.15; t < 0.95; t += 0.16) {
      pencil.stroke([between(a, b, t), between(a, c, t)], { width: 1.6, dark: 0.7, wobble: 0.3 });
    }
  }
  points.forEach((point, i) => pencil.stroke([point, points[(i + 1) % points.length]], PAPER_LINE));
}

const between = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** An origami crane. Unfolds into a creased sheet when it is parried. */
function drawCrane(pencil: Pencil, pose: MobPose): void {
  if (pose === 'dizzy') {
    const [a, b, c, d] = [{ x: -25, y: -15 }, { x: 4, y: -26 }, { x: 26, y: -13 }, { x: -3, y: -2 }];
    sheet(pencil, [a, b, c, d]);
    const crease = { width: 1.6, dark: 0.8, wobble: 0.4 };
    pencil.stroke([a, c], crease);
    pencil.stroke([b, d], crease);
    pencil.stroke([between(a, b, 0.5), between(d, c, 0.5)], crease);
    face(pencil, 2, -14, 'dizzy', 7);
    return;
  }
  const wingTip = { ready: { x: -8, y: -48 }, attack: { x: -30, y: -28 } }[pose as string] ?? { x: -4, y: [-46, -30, -6, -30][stepOf(pose)] };
  const neck = {
    ready: [{ x: 7, y: -16 }, { x: 1, y: -30 }, { x: 10, y: -39 }, { x: 19, y: -34 }],
    attack: [{ x: 7, y: -16 }, { x: 22, y: -19 }, { x: 32, y: -20 }, { x: 43, y: -16 }],
  }[pose as string] ?? [{ x: 7, y: -16 }, { x: 14, y: -28 }, { x: 20, y: -37 }, { x: 29, y: -31 }];

  // Tail, far wing, body, neck, near wing.
  sheet(pencil, [{ x: -7, y: -18 }, { x: -25, y: -34 }, { x: -9, y: -11 }]);
  sheet(pencil, [{ x: wingTip.x + 8, y: wingTip.y + 3 }, { x: -2, y: -18 }, { x: 9, y: -17 }]);
  sheet(pencil, [{ x: -12, y: -14 }, { x: 0, y: -22 }, { x: 12, y: -14 }, { x: 0, y: -5 }]);
  const [base, bend, head, beak] = neck;
  sheet(pencil, [{ x: base.x + 4, y: base.y + 3 }, { x: base.x - 5, y: base.y }, bend, head]);
  sheet(pencil, [{ x: head.x - 3, y: head.y - 2 }, beak, { x: head.x - 1, y: head.y + 5 }]);
  sheet(pencil, [wingTip, { x: -9, y: -17 }, { x: 7, y: -16 }], true);
  // One small angry eye.
  pencil.stroke([{ x: head.x + 1, y: head.y + 1 }, { x: head.x + 3, y: head.y + 2.5 }], { width: 3, dark: 1.8, wobble: 0 });
  if (pose === 'ready') warning(pencil, 8, -51);
  if (pose === 'attack') speedLines(pencil, [[-36, -30, 12], [-34, -18, 18], [-30, -8, 12]]);
}

/** A ballpoint pen standing on its button. */
function drawPen(pencil: Pencil, pose: MobPose, ctx: CanvasRenderingContext2D): void {
  const down = pose === 'ready' ? 6 : 0;
  ctx.save();
  if (pose === 'dizzy') ctx.rotate(0.3);
  ctx.translate(0, down);
  const line = { ...PAPER_LINE, width: 2.4 };
  // The button is pushed in while it gets ready.
  if (!down) {
    const button = [{ x: -4, y: -7 }, { x: -4, y: 0 }, { x: 4, y: 0 }, { x: 4, y: -7 }];
    pencil.fillShape([...button, button[0]]);
    pencil.stroke(button, line);
  }
  const out = pose === 'ready' || pose === 'attack' || pose === 'rest';
  if (out) {
    for (let x = -2; x <= 2; x++) pencil.stroke([{ x, y: -57 }, { x: x * 0.2, y: -67 }], { width: 1.8, dark: 1.7, wobble: 0.1 });
  }
  if (pose === 'dizzy') {
    const spring = Array.from({ length: 9 }, (_, i) => ({ x: (i % 2 ? 6 : -5) + i * 0.8, y: -57 - i * 2.6 }));
    pencil.stroke(spring, { width: 1.8, dark: 1.2, wobble: 0.3, taper: false });
  }
  const barrel = [{ x: -9, y: -7 }, { x: -9, y: -46 }, { x: -3, y: -58 }, { x: 3, y: -58 }, { x: 9, y: -46 }, { x: 9, y: -7 }];
  pencil.fillShape([...barrel, barrel[0]]);
  // A dark grip below the tip.
  for (let y = -46; y < -39; y += 2.2) pencil.stroke([{ x: -8, y }, { x: 8, y: y - 0.6 }], { width: 2, dark: 1, wobble: 0.3 });
  for (let i = 1; i < barrel.length; i++) pencil.stroke([barrel[i - 1], barrel[i]], line);
  pencil.stroke([barrel[5], barrel[0]], line);
  pencil.stroke([{ x: -9, y: -46 }, { x: 9, y: -46 }], line);
  pencil.stroke([{ x: 9, y: -10 }, { x: 13, y: -12 }, { x: 13, y: -28 }], { ...line, width: 2.8 });
  face(pencil, 1, -27, moodOf(pose), 4.6);
  ctx.restore();
  if (pose === 'ready') {
    warning(pencil, -17, -52);
    warning(pencil, 17, -52);
  }
  if (pose === 'attack') {
    for (const [x, length] of [[-6, 6], [0, 11], [6, 7]]) pencil.stroke([{ x, y: 3 }, { x, y: 3 + length }], { width: 1.8, dark: 0.9 });
  }
}

/** A folded paper plane. Its nose points where it is going. */
function drawPlane(pencil: Pencil, pose: MobPose, ctx: CanvasRenderingContext2D): void {
  const nose = { ready: -0.5, attack: 1.15, rest: 1.15 }[pose as string] ?? Math.sin((stepOf(pose) / 4) * Math.PI * 2) * 0.06;
  ctx.save();
  ctx.translate(0, pose === 'rest' ? -17 : -16);
  ctx.rotate(nose);
  const tip = { x: 26, y: 1 };
  sheet(pencil, [tip, { x: -9, y: 12 }, { x: -14, y: 1 }], true);
  sheet(pencil, [tip, { x: -25, y: -11 }, { x: -14, y: 1 }]);
  // One angry eye, a bit bigger than its wing.
  pencil.fillShape(oval(-3, -4, 4.6, 4.8));
  pencil.stroke(oval(-3, -4, 4.6, 4.8), { width: 1.6, dark: 1.4, wobble: 0.2 });
  pencil.stroke([{ x: -2, y: -4 }, { x: -1, y: -2.5 }], { width: 3, dark: 1.8, wobble: 0 });
  pencil.stroke([{ x: -8, y: -10.5 }, { x: 3, y: -6.5 }], { width: 2.6, dark: 1.8, wobble: 0.1, taper: false });
  if (pose === 'attack') speedLines(pencil, [[-31, -9, 12], [-26, 2, 18], [-20, 13, 12]]);
  ctx.restore();
  if (pose === 'ready') warning(pencil, 14, -44);
}

/** Lines behind something fast, each as [x, y, length]. */
function speedLines(pencil: Pencil, lines: [number, number, number][]): void {
  for (const [x, y, length] of lines) pencil.stroke([{ x, y }, { x: x - length, y }], { width: 1.8, dark: 0.9 });
}

const DRAWINGS: Record<MobId, (pencil: Pencil, pose: MobPose, ctx: CanvasRenderingContext2D) => void> = {
  scribble: drawScribble,
  inkBottle: drawInkBottle,
  eraser: drawEraser,
  crane: drawCrane,
  pen: drawPen,
  plane: drawPlane,
};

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
