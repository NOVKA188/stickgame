import type Phaser from 'phaser';
import { drawCalculator, drawStapler } from './bossArt';
import { face, oval, warning, type Mood } from './face';
import { drawMetronome } from './metronomeArt';
import type { MobId } from './mobs';
import { curve, seeded, type Pencil, type Pt } from './pencil';
import { drawScissors } from './scissorsArt';
import { drawnTexture } from './ui';

/** `ready` is the warning before an attack. Only some have their own `rest` drawing. */
export const MOB_POSES = ['walk0', 'walk1', 'walk2', 'walk3', 'ready', 'attack', 'dizzy', 'rest'] as const;
export type MobPose = (typeof MOB_POSES)[number];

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

/** A folded paper fortune teller, seen from the side: two jaws that open to the right. */
function drawFortuneTeller(pencil: Pencil, pose: MobPose, ctx: CanvasRenderingContext2D): void {
  if (pose === 'dizzy') {
    // Turned inside out: a flat square with its corners folded in.
    const corners = [{ x: 0, y: -52 }, { x: 28, y: -24 }, { x: 0, y: 4 }, { x: -28, y: -24 }];
    sheet(pencil, corners);
    const crease = { width: 1.6, dark: 0.8, wobble: 0.4 };
    corners.forEach((corner, i) => pencil.stroke([between(corner, corners[(i + 1) % 4], 0.5), between(corners[(i + 1) % 4], corners[(i + 2) % 4], 0.5)], crease));
    pencil.stroke([corners[1], corners[3]], crease);
    face(pencil, 0, -27, 'dizzy', 7);
    return;
  }
  const open = { ready: 0.6, attack: 0.78, rest: 0.42 }[pose as string] ?? [0, 0.05, 0.1, 0.05][stepOf(pose)];
  const back = { x: -21, y: -23 };
  const tipOf = (way: number): Pt => ({ x: back.x + Math.cos(open) * 45, y: back.y + way * Math.sin(open) * 45 });
  if (open > 0.2) {
    const inside = [back, tipOf(-1), tipOf(1)];
    pencil.fillShape([...inside, back]);
    for (let t = 0.12; t < 0.86; t += 0.09) pencil.stroke([between(back, inside[1], t), between(back, inside[2], t)], { width: 2.6, dark: 1.2, wobble: 0.5 });
  }
  for (const way of [1, -1]) {
    ctx.save();
    ctx.translate(back.x, back.y);
    ctx.rotate(way * open);
    if (open > 0.2) for (const x of [14, 24, 34]) sheet(pencil, [{ x: x - 5, y: way }, { x: x + 5, y: way }, { x, y: -way * 8 }]);
    const [corner, top, tip] = [{ x: -3, y: way * 19 }, { x: 23, y: way * 23 }, { x: 45, y: 0 }];
    sheet(pencil, [{ x: 0, y: 0 }, corner, top, tip]);
    pencil.stroke([{ x: 0, y: 0 }, top], { width: 1.6, dark: 0.9, wobble: 0.4 });
    if (way > 0) for (const [x, y] of [[21, 9], [27, 13], [29, 7]]) pencil.loop(x, y, 1.6, { width: 2, dark: 1.3 });
    else face(pencil, 20, -10, 'angry', 5.2);
    ctx.restore();
  }
  if (pose === 'ready') warning(pencil, -14, -52);
}

/** A pushpin that points to the right. In a wall, the end of its needle is hidden. */
function drawPushpin(pencil: Pencil, pose: MobPose): void {
  const loose = pose === 'ready' || pose === 'attack';
  const line = { ...PAPER_LINE, width: 2.4 };
  for (const y of [-11.8, -11, -10.2]) pencil.stroke([{ x: 5, y }, { x: loose ? 27 : 15.5, y: loose ? -11 : y }], { width: 1.8, dark: 1.6, wobble: 0.1 });
  const plate = (x0: number, x1: number, half: number, shaded: boolean) => {
    const shape = [{ x: x0, y: -11 - half }, { x: x1, y: -11 - half }, { x: x1, y: -11 + half }, { x: x0, y: -11 + half }];
    pencil.fillShape([...shape, shape[0]]);
    if (shaded) for (let x = x0 + 1.5; x < x1; x += 2.2) pencil.stroke([{ x, y: -11 - half }, { x, y: -11 + half }], { width: 2, dark: 1, wobble: 0.3 });
    shape.forEach((point, i) => pencil.stroke([point, shape[(i + 1) % 4]], line));
  };
  plate(-9, 3, 7, false);
  plate(2, 7, 10, true);
  plate(-15, -8, 13, true);
  face(pencil, -3, -12, moodOf(pose), 4.4);
  if (pose === 'ready') warning(pencil, -4, -30);
  if (pose === 'attack') speedLines(pencil, [[-20, -20, 12], [-20, -11, 18], [-20, -2, 12]]);
}

/** Length of a leg of the compass. */
export const COMPASS_LEG = 72;

/** Where the hinge of the compass is while its needle stands at 0,0 and its pencil is at `tip`. */
export function compassHinge(tip: Pt): Pt {
  const half = Math.hypot(tip.x, tip.y) / 2;
  const angle = Math.atan2(-tip.y, tip.x);
  // It turns like a real one: seen from the side, its legs line up when the pencil is right above the needle.
  const bend = Math.sqrt(Math.max(0, COMPASS_LEG ** 2 - half ** 2)) * Math.cos(angle);
  return { x: half * Math.cos(angle) - Math.sin(angle) * bend, y: -half * Math.sin(angle) - Math.cos(angle) * bend };
}

/** A leg from its hinge at 0,0 to its end at COMPASS_LEG,0. */
function drawCompassLeg(pencil: Pencil, writes: boolean): void {
  const line = { ...PAPER_LINE, width: 2.2 };
  const end = writes ? 44 : 56;
  const shape = [{ x: 0, y: -4 }, { x: end, y: -3 }, { x: end, y: 3 }, { x: 0, y: 4 }];
  pencil.fillShape([...shape, shape[0]]);
  shape.forEach((point, i) => pencil.stroke([point, shape[(i + 1) % 4]], line));
  if (!writes) {
    for (const y of [-1, 0, 1]) pencil.stroke([{ x: end, y }, { x: COMPASS_LEG, y: 0 }], { width: 2, dark: 1.7, wobble: 0.1 });
    return;
  }
  // The clamp, and a short pencil in it.
  const stub = [{ x: 38, y: -5 }, { x: 60, y: -5 }, { x: COMPASS_LEG, y: 0 }, { x: 60, y: 5 }, { x: 38, y: 5 }];
  pencil.fillShape([...stub, stub[0]]);
  stub.forEach((point, i) => pencil.stroke([point, stub[(i + 1) % 5]], line));
  pencil.stroke([{ x: 60, y: -5 }, { x: 60, y: 5 }], line);
  for (const y of [-1.4, 0, 1.4]) pencil.stroke([{ x: 66, y }, { x: COMPASS_LEG, y: 0 }], { width: 2.6, dark: 1.8, wobble: 0 });
  for (let x = 41; x < 59; x += 3) pencil.stroke([{ x, y: -4 }, { x: x + 2, y: 4 }], { width: 1.8, dark: 0.8, wobble: 0.2 });
}

/** The hinge at 0,0 with its face and the handle on top. */
function drawCompassHead(pencil: Pencil, mood: Mood): void {
  const handle = [{ x: -3.5, y: -10 }, { x: -3.5, y: -23 }, { x: 3.5, y: -23 }, { x: 3.5, y: -10 }];
  pencil.fillShape([...handle, handle[0]]);
  for (let y = -21; y < -11; y += 2.6) pencil.stroke([{ x: -3, y }, { x: 3, y }], { width: 1.8, dark: 0.9, wobble: 0.2 });
  pencil.stroke(handle, PAPER_LINE);
  pencil.fillShape(oval(0, 0, 13, 12));
  pencil.stroke(oval(0, 0, 13, 12, 1.2), { width: 2.4, dark: 1.4, wobble: 0.4 });
  face(pencil, 1.5, 0, mood, 5.4);
}

function drawCompass(pencil: Pencil, pose: MobPose, ctx: CanvasRenderingContext2D): void {
  const flat = pose === 'dizzy';
  if (!flat) {
    // Only the Mobs page shows it standing like this, in the game its parts move. Made to fit the frame there.
    ctx.scale(0.84, 0.84);
    ctx.translate(-19, 0);
  }
  const hinge = flat ? { x: 0, y: -13 } : compassHinge({ x: 38, y: 0 });
  const ends = flat ? [{ x: -51, y: -2 }, { x: 51, y: -2 }] : [{ x: 0, y: 0 }, { x: 38, y: 0 }];
  ends.forEach((end, i) => {
    ctx.save();
    ctx.translate(hinge.x, hinge.y);
    ctx.rotate(Math.atan2(end.y - hinge.y, end.x - hinge.x));
    // Flat on the ground they point towards us a bit, so they look shorter.
    ctx.scale(Math.hypot(end.x - hinge.x, end.y - hinge.y) / COMPASS_LEG, 1);
    drawCompassLeg(pencil, i === 1);
    ctx.restore();
  });
  ctx.save();
  ctx.translate(hinge.x, hinge.y);
  drawCompassHead(pencil, moodOf(pose));
  ctx.restore();
}

/** The compass in pieces, for when its legs move. */
export function compassPart(scene: Phaser.Scene, part: 'needle' | 'pencil' | 'head'): string {
  return drawnTexture(scene, `compass:${part}`, 90, 60, (pencil, ctx) => {
    if (part === 'head') {
      ctx.translate(45, 36);
      drawCompassHead(pencil, 'angry');
    } else {
      ctx.translate(9, 30);
      drawCompassLeg(pencil, part === 'pencil');
    }
  });
}

/** The warning as a picture of its own, for enemies that are made of parts. */
export function warningMarks(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'warning', 90, 60, (pencil) => warning(pencil, 45, 40));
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
  fortuneTeller: drawFortuneTeller,
  pushpin: drawPushpin,
  compass: drawCompass,
  // Only the Mobs page shows them like this. In the game they are much bigger, and their parts move.
  stapler: (pencil, _pose, ctx) => drawStapler(pencil, ctx),
  calculator: (pencil, _pose, ctx) => drawCalculator(pencil, ctx),
  scissors: (pencil, _pose, ctx) => drawScissors(pencil, ctx),
  metronome: (pencil, _pose, ctx) => drawMetronome(pencil, ctx),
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

/** Spikes all around a body of this size, for the word "dangerously". Its middle is the middle of the picture. */
export function spikesAround(scene: Phaser.Scene, width: number, height: number): string {
  const [rx, ry] = [width / 2 + 5, height / 2 + 5];
  return drawnTexture(scene, `spikes:${width}x${height}`, rx * 2 + 34, ry * 2 + 34, (pencil) => {
    const count = Math.round((rx + ry) / 4.6) * 2;
    const points = Array.from({ length: count + 1 }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      const far = i % 2 ? 12 : 0;
      return { x: rx + 17 + Math.cos(angle) * (rx + far), y: ry + 17 + Math.sin(angle) * (ry + far) };
    });
    pencil.stroke(points, { width: 2.2, dark: 1.4, wobble: 0.4, taper: false });
  });
}

/** A thin bubble around a body of this size, for the word "safely". */
export function bubbleAround(scene: Phaser.Scene, width: number, height: number): string {
  const [rx, ry] = [width / 2 + 13, height / 2 + 13];
  return drawnTexture(scene, `bubble:${width}x${height}`, rx * 2 + 12, ry * 2 + 12, (pencil) => {
    const at = (angle: number, far: number): Pt => ({ x: rx + 6 + Math.cos(angle) * rx * far, y: ry + 6 + Math.sin(angle) * ry * far });
    pencil.stroke(Array.from({ length: 41 }, (_, i) => at((i / 40) * Math.PI * 2, 1)), { width: 2, dark: 1.1, wobble: 0.5, taper: false });
    pencil.stroke(Array.from({ length: 8 }, (_, i) => at(-2.7 + i * 0.12, 0.84)), { width: 2.4, dark: 0.9, wobble: 0.2 });
    pencil.stroke([at(-1.72, 0.84), at(-1.6, 0.84)], { width: 2.4, dark: 0.9, wobble: 0 });
  });
}

/** Fire on something of this width. The ground is the bottom of the picture. */
export function flamesOn(scene: Phaser.Scene, width: number, frame: number): string {
  const wide = width + 16;
  return drawnTexture(scene, `flames:${width}:${frame}`, wide, 52, (pencil, ctx) => {
    const count = Math.max(3, Math.round(wide / 15));
    for (let i = 0; i < count; i++) {
      const x = 8 + ((i + 0.5) / count) * (wide - 16);
      const tall = 20 + ((i * 7 + frame * 11) % 5) * 5;
      const lean = ((i + frame) % 3) * 3 - 3;
      const flame = curve([{ x: x - 7, y: 51 }, { x: x - 7, y: 51 - tall * 0.4 }, { x: x + lean, y: 51 - tall }, { x: x + 6, y: 51 - tall * 0.42 }, { x: x + 6, y: 51 }], 5);
      ctx.globalAlpha = 0.75;
      pencil.fillShape(flame);
      ctx.globalAlpha = 1;
      pencil.stroke(flame, { width: 2.3, dark: 1.5, wobble: 0.4, taper: false });
      pencil.stroke([{ x: x - 1, y: 50 }, { x: x + lean * 0.4, y: 51 - tall * 0.45 }], { width: 1.8, dark: 1, wobble: 0.4 });
    }
  });
}

/** Little stars that go around the head. */
export function dizzyStars(scene: Phaser.Scene, frame: number): string {
  return drawnTexture(scene, `dizzy:${frame}`, 60, 24, (pencil) => {
    for (let i = 0; i < 3; i++) {
      const angle = ((i + frame / 3) / 3) * Math.PI * 2;
      const x = 30 + Math.cos(angle) * 20;
      const y = 12 + Math.sin(angle) * 5;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI + 0.3;
        const dx = Math.cos(a) * 5;
        const dy = Math.sin(a) * 5;
        pencil.stroke([{ x: x - dx, y: y - dy }, { x: x + dx, y: y + dy }], { width: 1.8, dark: 1.4, wobble: 0, taper: false });
      }
    }
  });
}
