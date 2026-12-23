import type Phaser from 'phaser';
import { face, oval, type Mood } from './face';
import { curve, type Pencil, type Pt } from './pencil';
import { drawnTexture } from './ui';

const EDGE = { width: 2.8, dark: 1.45, wobble: 0.5, taper: false };

function shape(pencil: Pencil, points: Pt[], line = EDGE): void {
  pencil.fillShape([...points, points[0]]);
  points.forEach((point, i) => pencil.stroke([point, points[(i + 1) % points.length]], line));
}

/** A row of teeth from one spot to another. They point up or down. */
function teeth(pencil: Pencil, from: Pt, to: Pt, count: number, length: number): void {
  const at = (t: number): Pt => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
  for (let i = 0; i < count; i++) {
    const middle = at((i + 0.5) / count);
    shape(pencil, [at(i / count), { x: middle.x, y: middle.y + length }, at((i + 1) / count)], { ...EDGE, width: 2 });
  }
}

/** Where the hinge of the stapler is, seen from the middle of its feet while it faces right. */
export const HINGE = { x: -70, y: -30 };

/** The lower jaw, from the feet up. */
function drawBase(pencil: Pencil): void {
  teeth(pencil, { x: 12, y: -12 }, { x: 74, y: -12 }, 5, -9);
  shape(pencil, [{ x: -84, y: -10 }, { x: 84, y: -12 }, { x: 88, y: -5 }, { x: 84, y: 0 }, { x: -82, y: 0 }, { x: -88, y: -4 }]);
  for (let x = -80; x < 82; x += 8) pencil.stroke([{ x: x + 5, y: -9 }, { x, y: -2 }], { width: 1.8, dark: 0.8, wobble: 0.3 });
  // The post that holds the hinge.
  shape(pencil, [{ x: -82, y: -10 }, { x: -78, y: -36 }, { x: -62, y: -36 }, { x: -54, y: -10 }]);
}

/** The upper jaw. Its hinge is at 0,0 and it points to the right. */
function drawArm(pencil: Pencil, mood: Mood): void {
  teeth(pencil, { x: 80, y: 6 }, { x: 146, y: 6 }, 5, 9);
  // The rail with the staples in it, then the handle on top.
  shape(pencil, [{ x: 4, y: -4 }, { x: 150, y: -4 }, { x: 150, y: 7 }, { x: 4, y: 7 }], { ...EDGE, width: 2.2 });
  for (let x = 10; x < 148; x += 4) pencil.stroke([{ x, y: -3 }, { x, y: 6 }], { width: 1.5, dark: 0.75, wobble: 0.2 });
  const top = curve([{ x: -12, y: -4 }, { x: -13, y: -16 }, { x: 4, y: -28 }, { x: 62, y: -36 }, { x: 124, y: -36 }, { x: 152, y: -28 }, { x: 160, y: -14 }, { x: 158, y: -4 }], 6);
  shape(pencil, top);
  const shade = { width: 1.9, dark: 0.7, wobble: 0.5 };
  for (let x = -4; x < 96; x += 9) pencil.stroke([{ x: x + 9, y: -23 - Math.min(9, x / 8) }, { x, y: -8 }], shade);
  pencil.stroke([{ x: 154, y: -24 }, { x: 146, y: -8 }], shade);
  // The hinge.
  pencil.fillShape(oval(0, -6, 7, 7));
  pencil.stroke(oval(0, -6, 7, 7, 1.2), { ...EDGE, width: 2.2 });
  const middle = { x: 124, y: -18 };
  pencil.fillShape(oval(middle.x, middle.y, 19, 13));
  face(pencil, middle.x, middle.y + 1, mood, 7.5);
}

export type StaplerPart = 'base' | 'arm' | 'dizzyArm';

/** The two jaws. The origin is the middle of its feet for the base, and the hinge for the arm. */
export const STAPLER_ORIGIN = { base: { x: 0.5, y: 50 / 60 }, arm: { x: 24 / 200, y: 50 / 76 } };

export function staplerPart(scene: Phaser.Scene, part: StaplerPart): string {
  if (part === 'base') {
    return drawnTexture(scene, 'stapler:base', 200, 60, (pencil, ctx) => {
      ctx.translate(100, 50);
      drawBase(pencil);
    });
  }
  return drawnTexture(scene, `stapler:${part}`, 200, 76, (pencil, ctx) => {
    ctx.translate(24, 50);
    drawArm(pencil, part === 'arm' ? 'angry' : 'dizzy');
  });
}

/** The whole stapler, small enough for the Mobs page. */
export function drawStapler(pencil: Pencil, ctx: CanvasRenderingContext2D): void {
  ctx.scale(0.5, 0.5);
  ctx.save();
  ctx.translate(HINGE.x, HINGE.y);
  ctx.rotate(-0.38);
  drawArm(pencil, 'angry');
  ctx.restore();
  drawBase(pencil);
}

/** A loose staple that flies with its points first. */
export function stapleTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'staple', 48, 40, (pencil) => {
    pencil.stroke([{ x: 36, y: 10 }, { x: 18, y: 10 }, { x: 18, y: 30 }, { x: 36, y: 30 }], { width: 3.6, dark: 1.8, wobble: 0.2, taper: false });
    for (const [y, length] of [[12, 9], [20, 13], [28, 9]]) pencil.stroke([{ x: 12, y }, { x: 12 - length, y }], { width: 1.8, dark: 0.9, wobble: 0.3 });
  });
}

/** The floor jumps up like this after a hard landing. It runs to the right. */
export function waveTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'wave', 60, 40, (pencil) => {
    const crest = [{ x: 4, y: 38 }, { x: 14, y: 26 }, { x: 18, y: 31 }, { x: 30, y: 9 }, { x: 35, y: 22 }, { x: 47, y: 14 }, { x: 54, y: 38 }];
    pencil.fillShape([...crest, crest[0]]);
    pencil.stroke(crest, { width: 2.8, dark: 1.5, wobble: 0.5, taper: false });
    for (const x of [18, 26, 34, 42]) pencil.stroke([{ x: x + 4, y: 26 }, { x, y: 37 }], { width: 1.8, dark: 0.9, wobble: 0.4 });
  });
}

/** What the calculator can show. The signs are also what it throws. */
export type Sign = 'plus' | 'minus' | 'times' | 'divide' | 'equals' | 'power';
export type Display = Sign | 'off' | 'eyes' | 'tired' | 'error';

const BODY = { half: 44, bottom: -8, top: -128 };
export const SCREEN = { x: 0, y: -103, width: 70, height: 36 };

/** The strokes of each sign in a square from -1 to 1. */
const SIGNS: Record<Sign, Pt[][]> = {
  plus: [[{ x: -1, y: 0 }, { x: 1, y: 0 }], [{ x: 0, y: -1 }, { x: 0, y: 1 }]],
  minus: [[{ x: -1, y: 0 }, { x: 1, y: 0 }]],
  times: [[{ x: -0.8, y: -0.8 }, { x: 0.8, y: 0.8 }], [{ x: 0.8, y: -0.8 }, { x: -0.8, y: 0.8 }]],
  divide: [[{ x: -1, y: 0 }, { x: 1, y: 0 }]],
  power: [[{ x: -0.85, y: 0.5 }, { x: 0.06, y: -0.62 }], [{ x: -0.06, y: -0.62 }, { x: 0.85, y: 0.5 }]],
  equals: [[{ x: -1, y: -0.42 }, { x: 1, y: -0.42 }], [{ x: -1, y: 0.42 }, { x: 1, y: 0.42 }]],
};

/** A sign in thick strokes, gone over a few times. */
function drawSign(pencil: Pencil, sign: Sign, x: number, y: number, size: number, thick: number): void {
  for (const line of SIGNS[sign]) {
    const [a, b] = line.map((p) => ({ x: x + p.x * size, y: y + p.y * size }));
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    const side = { x: -(b.y - a.y) / long, y: (b.x - a.x) / long };
    for (let k = -1; k <= 1; k += 0.5) {
      const shift = (k * thick) / 2;
      const move = (p: Pt): Pt => ({ x: p.x + side.x * shift, y: p.y + side.y * shift });
      pencil.stroke([move(a), move(b)], { width: 2.6, dark: 1.5, wobble: 0.4, taper: false });
    }
  }
  if (sign === 'divide') for (const way of [-1, 1]) for (let r = 1; r <= thick * 0.75; r++) pencil.loop(x, y + way * size * 0.75, r, { width: 2, dark: 1.6 });
}

function drawBody(pencil: Pencil): void {
  for (const x of [-22, 22]) pencil.stroke([{ x, y: BODY.bottom }, { x, y: 0 }, { x: x + 9, y: 0 }], { width: 3.4, dark: 1.6, wobble: 0.4, taper: false });
  const { half, top, bottom } = BODY;
  shape(pencil, [{ x: -half + 7, y: top }, { x: half - 7, y: top }, { x: half, y: top + 7 }, { x: half, y: bottom - 7 }, { x: half - 7, y: bottom }, { x: 7 - half, y: bottom }, { x: -half, y: bottom - 7 }, { x: -half, y: top + 7 }]);
  // Shaded down its back.
  for (let y = top + 14; y < bottom - 2; y += 6) pencil.stroke([{ x: 5 - half, y: y - 5 }, { x: 1 - half, y }], { width: 2, dark: 0.9, wobble: 0.2 });
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      // The big key in the corner is as high as two.
      if (row === 3 && col === 3) continue;
      const [x, y] = [-33 + col * 17.4, -77 + row * 16.4];
      const height = row === 2 && col === 3 ? 27.4 : 11;
      pencil.box(x, y, 13.5, height, { width: 1.9, dark: 1.1, wobble: 0.3 });
      if (col === 3 || (row + col) % 4 === 1) for (let k = 2.5; k < height; k += 2.6) pencil.stroke([{ x: x + 1.5, y: y + k }, { x: x + 12, y: y + k }], { width: 1.8, dark: 0.85, wobble: 0.2 });
    }
  }
}

function drawDisplay(pencil: Pencil, shows: Display): void {
  const { width, height } = SCREEN;
  pencil.fillPaper(-width / 2, -height / 2, width, height);
  pencil.box(-width / 2, -height / 2, width, height, { width: 2.4, dark: 1.3, wobble: 0.3 });
  switch (shows) {
    case 'off':
      return;
    case 'eyes':
    case 'error':
      face(pencil, 0, 3, shows === 'eyes' ? 'angry' : 'dizzy', 12);
      return;
    case 'tired':
      for (const x of [-12, 12]) pencil.stroke([{ x: x - 6, y: 2 }, { x, y: 4.5 }, { x: x + 6, y: 2 }], { width: 3, dark: 1.7, wobble: 0.1, taper: false });
      return;
    default:
      drawSign(pencil, shows, 0, 0, shows === 'divide' || shows === 'plus' || shows === 'times' ? 13 : 17, 6);
  }
}

export function calculatorBody(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'calculator:body', 110, 144, (pencil, ctx) => {
    ctx.translate(55, 138);
    drawBody(pencil);
  });
}
/** Its feet, in the picture of its body. */
export const CALCULATOR_ORIGIN = { x: 0.5, y: 138 / 144 };

export function calculatorDisplay(scene: Phaser.Scene, shows: Display): string {
  return drawnTexture(scene, `calculator:${shows}`, SCREEN.width + 10, SCREEN.height + 10, (pencil, ctx) => {
    ctx.translate(SCREEN.width / 2 + 5, SCREEN.height / 2 + 5);
    drawDisplay(pencil, shows);
  });
}

/** The whole calculator, small enough for the Mobs page. */
export function drawCalculator(pencil: Pencil, ctx: CanvasRenderingContext2D): void {
  ctx.scale(0.66, 0.66);
  drawBody(pencil);
  ctx.translate(SCREEN.x, SCREEN.y);
  drawDisplay(pencil, 'eyes');
}

/** The signs as things that fly around. "dot" is one of the two dots of the divide sign. */
export function signTexture(scene: Phaser.Scene, sign: 'plus' | 'minus' | 'times' | 'dot' | 'power'): string {
  // The hat of "to the power of" is drawn on its side, because it points where it flies.
  const [width, height] = { power: [50, 50], plus: [56, 56], minus: [120, 28], times: [76, 76], dot: [40, 40] }[sign];
  return drawnTexture(scene, `sign:${sign}`, width, height, (pencil, ctx) => {
    const [x, y] = [width / 2, height / 2];
    if (sign === 'power') {
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-x, -y);
    }
    if (sign === 'dot') for (let r = 1; r <= 13; r += 1.5) pencil.loop(x, y, r, { width: 2.2, dark: 1.6 });
    else drawSign(pencil, sign, x, y, { plus: 20, minus: 50, times: 32, power: 19 }[sign], { plus: 9, minus: 10, times: 11, power: 7 }[sign]);
  });
}
