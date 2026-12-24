import type Phaser from 'phaser';
import { bladeAt, type Attack } from './attacks';
import { COLORS, RES } from './config';
import type { Blade } from './nounArt';
import type { Pencil, Pt } from './pencil';
import { drawnTexture } from './ui';

/** How much of an attack a smear is long, and how long it takes to fall apart. */
const TRAIL = 0.26;
const FADE = 0.24;
/** Room around the lines for the pencil and what an adjective adds. */
const PAD = 26;

export interface Smear {
  texture: string;
  /** Its middle, measured from his feet. */
  x: number;
  y: number;
}

/** What the noun leaves in the air at this moment of the attack: a white sickle first, that falls apart into lines. */
export function smearAt(scene: Phaser.Scene, name: string, attack: Attack, blade: Blade, at: number, air: boolean, adjective?: string): Smear | undefined {
  const [from, to] = attack.cut;
  const age = Math.max(0, (at - to) / FADE);
  if (at <= from + 0.02 || age >= 1) return undefined;
  const shape = attack.stab ? stabShape(attack, blade, at, air) : swingShape(attack, blade, at, age, air);
  const all = [...shape.outer, ...shape.inner];
  const [left, right] = [Math.min(...all.map(({ x }) => x)) - PAD, Math.max(...all.map(({ x }) => x)) + PAD];
  const [top, bottom] = [Math.min(...all.map(({ y }) => y)) - PAD, Math.max(...all.map(({ y }) => y)) + PAD];
  const texture = drawnTexture(scene, `smear:${name}:${blade.length}:${adjective}:${at.toFixed(3)}`, right - left, bottom - top, (pencil, ctx, rnd) => {
    ctx.translate(-left, -top);
    if (!air) {
      // Not into the ground he stands on.
      ctx.beginPath();
      ctx.rect(left, top, right - left, 2 - top);
      ctx.clip();
    }
    if (age === 0) {
      ctx.fillStyle = COLORS.paper;
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      for (const { x, y } of [...shape.outer, ...[...shape.inner].reverse()]) ctx.lineTo(x, y);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawLines(pencil, shape, age, rnd);
    if (age < 0.6) drawEdge(pencil, shape.outer, adjective);
  });
  return { texture, x: (left + right) / 2, y: (top + bottom) / 2 };
}

interface Shape {
  /** From the tail to where the noun is now. */
  outer: Pt[];
  inner: Pt[];
}

/** The way the tip came, and a second line that comes closer to the hand the nearer it is to the noun. */
function swingShape(attack: Attack, blade: Blade, at: number, age: number, air: boolean): Shape {
  const [from, to] = attack.cut;
  const head = Math.min(at, to);
  // After the cut its tail catches up.
  const tail = Math.max(from, at - TRAIL) * (1 - age) + head * age * 0.8 + from * age * 0.2;
  const outer: Pt[] = [];
  const inner: Pt[] = [];
  for (let i = 0; i <= 24; i++) {
    const s = i / 24;
    const { hand, angle } = bladeAt(attack, tail + (head - tail) * s, air);
    const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const far = blade.length + 8;
    const near = far * (1 - 0.72 * s ** 0.7 * (1 - age * 0.5));
    outer.push({ x: hand.x + cos * far, y: hand.y + sin * far });
    inner.push({ x: hand.x + cos * near, y: hand.y + sin * near });
  }
  return { outer, inner };
}

/** A long point ahead of the noun, with him at its wide end. */
function stabShape(attack: Attack, blade: Blade, at: number, air: boolean): Shape {
  const { hand, angle } = bladeAt(attack, Math.min(at, attack.cut[1]), air);
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const far = blade.length + 14;
  const wide = Math.max(11, Math.min(blade.width * 0.62 + 7, 34));
  const line = (side: number): Pt[] =>
    Array.from({ length: 25 }, (_, i) => {
      const s = i / 24;
      const [x, y] = [-14 + (far + 14) * s, side * wide * Math.sqrt(Math.max(0, 1 - s))];
      return { x: hand.x + cos * x - sin * y, y: hand.y + sin * x + cos * y };
    });
  return { outer: line(-1), inner: line(1) };
}

function drawLines(pencil: Pencil, { outer, inner }: Shape, age: number, rnd: () => number): void {
  const last = outer.length - 1;
  // A line that runs along between the two edges: 0 = the outer one.
  const lane = (share: number, from: number, to: number): Pt[] => {
    const points: Pt[] = [];
    for (let i = Math.round(from * last); i <= Math.round(to * last); i++) points.push({ x: outer[i].x + (inner[i].x - outer[i].x) * share, y: outer[i].y + (inner[i].y - outer[i].y) * share });
    return points;
  };
  if (age === 0) {
    pencil.stroke(outer, { width: 3.2, dark: 1.8, wobble: 0.5 });
    pencil.stroke(lane(0.09, 0.3, 1), { width: 2.2, dark: 1.4, wobble: 0.5 });
    pencil.stroke(inner, { width: 1.8, dark: 1.1, wobble: 0.5 });
    for (const share of [0.28, 0.46, 0.62, 0.8]) pencil.stroke(lane(share, 0.25 + rnd() * 0.4, 0.86 + rnd() * 0.14), { width: 1.7, dark: 0.9, wobble: 0.4 });
    return;
  }
  // Only pieces of it are left, fewer and fewer.
  const pieces = Math.round(9 * (1 - age)) + 2;
  for (let i = 0; i < pieces; i++) {
    const from = rnd() * 0.7;
    pencil.stroke(lane(i < 3 ? 0 : rnd() * 0.75, from, Math.min(1, from + 0.16 + rnd() * 0.24 * (1 - age))), { width: 2.4 - age * 0.9, dark: 1.5 - age * 0.7, wobble: 0.3 });
  }
}

/** What the adjective does to the edge of the smear. */
function drawEdge(pencil: Pencil, outer: Pt[], adjective?: string): void {
  if (!adjective) return;
  const out = (i: number, far: number, back = 0): Pt => {
    const [a, b] = [outer[Math.max(0, i - 1)], outer[Math.min(outer.length - 1, i + 1)]];
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [ux, uy] = [(b.x - a.x) / long, (b.y - a.y) / long];
    return { x: outer[i].x + uy * far - ux * back, y: outer[i].y - ux * far - uy * back };
  };
  const line = { width: 2, dark: 1.5, wobble: 0.2 };
  if (adjective === 'burning') for (let i = 4; i < 23; i += 3) pencil.stroke([out(i, 1), out(i, 9 + (i % 2) * 6, 6), out(i, 13 + (i % 2) * 8, 14)], line);
  if (adjective === 'hungry') pencil.stroke(Array.from({ length: 17 }, (_, i) => out(6 + i, i % 2 ? 8 : 1)), { ...line, taper: false });
  if (adjective === 'double') pencil.stroke(Array.from({ length: 19 }, (_, i) => out(5 + i, 9)), { ...line, width: 2.4 });
  if (adjective === 'bouncy') pencil.stroke(Array.from({ length: 20 }, (_, i) => out(4 + i, 7 + Math.sin(i * 1.5) * 5)), { ...line, width: 1.7, taper: false });
  if (adjective === 'light') for (const [far, from] of [[6, 10], [11, 14], [16, 18]]) pencil.stroke(Array.from({ length: 24 - from }, (_, i) => out(from + i, far)), { ...line, width: 1.6, dark: 1 });
  if (adjective === 'electric') {
    pencil.stroke(Array.from({ length: 10 }, (_, i) => out(4 + i * 2, i % 2 ? 13 : 3)), { ...line, dark: 1.8, wobble: 0.1, taper: false });
    for (const i of [9, 15, 21]) pencil.stroke([out(i, 13), out(i + 1, 19, 3), out(i, 21), out(i + 1, 28, 2)], { ...line, width: 1.6, wobble: 0.1 });
  }
  // Short lines that point at it, all around.
  if (adjective === 'magnetic') for (let i = 5; i < 24; i += 2) pencil.stroke([out(i, 19 + (i % 4) * 3), out(i, 6)], { ...line, width: 1.7, dark: 1.3 });
  if (adjective === 'angry') pencil.stroke(Array.from({ length: 18 }, (_, i) => out(5 + i, i % 2 ? 4 : 13 + (i % 4) * 2)), { ...line, width: 2.4, dark: 1.8, wobble: 0.1, taper: false });
  if (adjective === 'lucky') {
    for (const [i, far, size] of [[8, 10, 4], [13, 16, 5.5], [18, 9, 4.5], [22, 15, 3.5]]) {
      const { x, y } = out(i, far);
      for (const angle of [0.2, 1.25, 2.3]) pencil.stroke([{ x: x - Math.cos(angle) * size, y: y - Math.sin(angle) * size }, { x: x + Math.cos(angle) * size, y: y + Math.sin(angle) * size }], { ...line, width: 1.7, wobble: 0, taper: false });
    }
  }
  if (adjective === 'sticky') {
    for (const i of [8, 13, 18, 22]) {
      const drop = out(i, 0);
      pencil.stroke([drop, { x: drop.x, y: drop.y + 7 + (i % 3) * 3 }], { width: 3, dark: 1.3, wobble: 0.1 });
      pencil.loop(drop.x, drop.y + 9 + (i % 3) * 3, 2, { width: 2.2, dark: 1.4 });
    }
  }
}

/** Shows a smear in its place, or nothing. */
export function showSmear(image: Phaser.GameObjects.Image, smear: Smear | undefined): void {
  image.setVisible(smear !== undefined);
  if (smear) image.setTexture(smear.texture).setPosition(smear.x, smear.y).setScale(1 / RES);
}
