import type Phaser from 'phaser';
import { face, oval, type Mood } from './face';
import type { Pencil, Pt } from './pencil';
import { drawnTexture } from './ui';

const EDGE = { width: 2.8, dark: 1.45, wobble: 0.5, taper: false };

/** Where its rod is fixed, seen from its feet, and how long the rod is. */
export const PIVOT = { x: 0, y: -40 };
export const ROD = 104;

function shape(pencil: Pencil, points: Pt[], line = EDGE): void {
  pencil.fillShape([...points, points[0]]);
  points.forEach((point, i) => pencil.stroke([point, points[(i + 1) % points.length]], line));
}

/** The case: narrow at the top, with a scale behind the rod and a face below it. */
function drawCase(pencil: Pencil, mood: Mood): void {
  for (const x of [-30, 30]) shape(pencil, [{ x: x - 7, y: -8 }, { x: x + 7, y: -8 }, { x: x + 5, y: 0 }, { x: x - 5, y: 0 }], { ...EDGE, width: 2.2 });
  shape(pencil, [{ x: -19, y: -122 }, { x: 19, y: -122 }, { x: 42, y: -8 }, { x: -42, y: -8 }]);
  for (let y = -114; y < -12; y += 6.5) {
    const edge = -19 - ((y + 122) / 114) * 23;
    pencil.stroke([{ x: edge + 8, y: y - 4 }, { x: edge + 2, y: y + 3 }], { width: 1.9, dark: 0.85, wobble: 0.2 });
  }
  // The window with the scale.
  shape(pencil, [{ x: -11, y: -114 }, { x: 11, y: -114 }, { x: 18, y: -44 }, { x: -18, y: -44 }], { ...EDGE, width: 2 });
  for (let i = 0; i < 9; i++) {
    const y = -108 + i * 7;
    const long = i % 2 ? 4 : 7;
    for (const side of [-1, 1]) pencil.stroke([{ x: side * (9.5 + i * 0.7), y }, { x: side * (9.5 + i * 0.7 - long), y }], { width: 1.4, dark: 0.85, wobble: 0.1, taper: false });
  }
  pencil.stroke([{ x: -35, y: -42 }, { x: 35, y: -42 }], { width: 2, dark: 1, wobble: 0.3 });
  face(pencil, 0, -25, mood, 11);
}

/** The rod points up from 0,0. The weight sits lower when it beats faster. */
function drawRod(pencil: Pencil, fast: boolean): void {
  pencil.stroke([{ x: -1.2, y: 0 }, { x: -1.2, y: -ROD }], { width: 2.2, dark: 1.6, wobble: 0.1, taper: false });
  pencil.stroke([{ x: 1.2, y: 0 }, { x: 1.2, y: -ROD }], { width: 2.2, dark: 1.6, wobble: 0.1, taper: false });
  const y = fast ? -58 : -84;
  shape(pencil, [{ x: -12, y: y - 9 }, { x: 12, y: y - 9 }, { x: 8, y: y + 10 }, { x: -8, y: y + 10 }], { ...EDGE, width: 2.4 });
  for (let k = -6; k < 10; k += 4) pencil.stroke([{ x: k + 2, y: y - 6 }, { x: k - 2, y: y + 6 }], { width: 1.8, dark: 1, wobble: 0.1 });
  pencil.fillShape(oval(0, -ROD, 5, 5));
  for (const r of [5, 3, 1.5]) pencil.stroke(oval(0, -ROD, r, r), { width: 2, dark: 1.6, wobble: 0.1 });
  pencil.fillShape(oval(0, 0, 4, 4));
  pencil.stroke(oval(0, 0, 4, 4, 1.2), { width: 2, dark: 1.5, wobble: 0.1 });
}

export const CASE_ORIGIN = { x: 0.5, y: 132 / 138 };

export function metronomeCase(scene: Phaser.Scene, mood: Mood): string {
  return drawnTexture(scene, `metronome:${mood}`, 104, 138, (pencil, ctx) => {
    ctx.translate(52, 132);
    drawCase(pencil, mood);
  });
}

export const ROD_ORIGIN = { x: 0.5, y: 116 / 126 };

export function metronomeRod(scene: Phaser.Scene, fast: boolean): string {
  return drawnTexture(scene, `metronome:rod:${fast}`, 40, 126, (pencil, ctx) => {
    ctx.translate(20, 116);
    drawRod(pencil, fast);
  });
}

/** The whole thing, small enough for the Mobs page. */
export function drawMetronome(pencil: Pencil, ctx: CanvasRenderingContext2D): void {
  ctx.scale(0.62, 0.62);
  drawCase(pencil, 'angry');
  ctx.translate(PIVOT.x, PIVOT.y);
  ctx.rotate(0.42);
  drawRod(pencil, false);
}

/** A quaver, or two that hold on to each other. */
export function noteTexture(scene: Phaser.Scene, pair: boolean): string {
  return drawnTexture(scene, `quaver:${pair}`, 62, 60, (pencil) => {
    const head = (x: number, y: number) => {
      for (const [rx, ry] of [[8.5, 6], [6, 4], [3, 2]]) pencil.stroke(oval(x, y, rx, ry, 1.2), { width: 2.8, dark: 1.8, wobble: 0.2, taper: false });
    };
    const line = { width: 3, dark: 1.7, wobble: 0.2, taper: false };
    if (pair) {
      head(15, 47);
      head(43, 43);
      pencil.stroke([{ x: 23, y: 46 }, { x: 23, y: 13 }, { x: 51, y: 9 }, { x: 51, y: 42 }], line);
      for (const y of [2, 4, 6]) pencil.stroke([{ x: 23, y: 13 + y }, { x: 51, y: 9 + y }], line);
    } else {
      head(24, 46);
      pencil.stroke([{ x: 32, y: 45 }, { x: 32, y: 9 }, { x: 44, y: 20 }, { x: 44, y: 32 }], line);
      pencil.stroke([{ x: 32, y: 13 }, { x: 43, y: 24 }], line);
    }
  });
}

/** A sharp sign, for whoever jumps on its head. */
export function sharpTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'sharp', 46, 46, (pencil) => {
    const line = { width: 3.4, dark: 1.8, wobble: 0.2, taper: false };
    for (const y of [16, 30]) pencil.stroke([{ x: 5, y }, { x: 41, y }], line);
    for (const x of [16, 29]) pencil.stroke([{ x: x + 2, y: 6 }, { x: x - 2, y: 40 }], { ...line, width: 4.2 });
  });
}
