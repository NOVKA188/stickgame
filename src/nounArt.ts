import type { NOUNS } from './config';
import { curve, type Pencil, type Pt } from './pencil';

export type NounId = keyof typeof NOUNS;

export interface Blade {
  length: number;
  width: number;
}

/** How far the handle sticks out behind the hand. */
const handleLength = (blade: Blade) => 5 + blade.width * 0.9;

/** A sword held at 0,0 and pointing right. */
function drawSword(pencil: Pencil, blade: Blade): void {
  const { length, width } = blade;
  const half = width / 2;
  const start = 4;
  const neck = length - width * 1.3;
  const line = { width: 1.8 + width * 0.06, dark: 1.5, wobble: 0.5 };

  pencil.fillShape([
    { x: start, y: -half },
    { x: neck, y: -half },
    { x: length, y: 0 },
    { x: neck, y: half },
    { x: start, y: half },
  ]);
  const edge = (side: 1 | -1): Pt[] => [
    { x: start, y: half * side },
    { x: neck, y: half * side },
    { x: length, y: 0 },
  ];
  pencil.stroke(edge(-1), { ...line, taper: false });
  pencil.stroke(edge(1), { ...line, taper: false });
  // The groove along the middle, and shading on the lower half.
  pencil.stroke([{ x: start + 3, y: 0 }, { x: neck - 2, y: 0 }], { width: 1.1, dark: 0.7, wobble: 0.3 });
  if (width > 9) {
    for (let x = start + 5; x < neck; x += 6) {
      pencil.stroke([{ x: x + half * 0.7, y: 1 }, { x, y: half - 1 }], { width: 1, dark: 0.6, wobble: 0 });
    }
  }
  // Guard and handle.
  const guard = half + 4 + width * 0.25;
  pencil.sketchLine({ x: start, y: -guard }, { x: start, y: guard }, { width: 2.4 + width * 0.08, dark: 1.8, wobble: 0.3 });
  pencil.sketchLine({ x: start, y: 0 }, { x: -handleLength(blade), y: 0 }, { width: 2.6 + width * 0.12, dark: 1.8, wobble: 0.3 });
}

/** A mallet: a wooden handle and a heavy head across its end. */
function drawHammer(pencil: Pencil, { length, width }: Blade): void {
  const line = { width: 2.4, dark: 1.5, wobble: 0.5 };
  for (const y of [-1.6, 1.6]) pencil.stroke([{ x: -11, y }, { x: length - width, y }], { width: 2.2, dark: 1.4, wobble: 0.4 });
  const tall = width * 0.98;
  const [left, right] = [length - width, length];
  const head = [{ x: left, y: -tall }, { x: right, y: -tall }, { x: right, y: tall }, { x: left, y: tall }];
  pencil.fillShape(head);
  for (let y = -tall + 5; y < tall; y += 5) pencil.stroke([{ x: right - 2, y: y - 3 }, { x: left + width * 0.45, y: y + 3 }], { width: 1.6, dark: 0.8, wobble: 0.3 });
  head.forEach((corner, i) => pencil.sketchLine(corner, head[(i + 1) % 4], line));
  for (const y of [-tall * 0.62, tall * 0.62]) pencil.stroke([{ x: left, y }, { x: right, y }], { width: 1.6, dark: 1, wobble: 0.3 });
}

/** Two curved arms. Its middle is at 0,0. */
function drawBoomerang(pencil: Pencil, { length, width }: Blade): void {
  const spine = curve([{ x: -length * 0.5, y: length * 0.36 }, { x: -length * 0.3, y: -length * 0.12 }, { x: 0, y: -length * 0.32 }, { x: length * 0.3, y: -length * 0.12 }, { x: length * 0.5, y: length * 0.36 }], 6);
  const side = (way: number): Pt[] =>
    spine.map(({ x, y }, i) => {
      const t = i / (spine.length - 1);
      const half = (width / 2) * way * Math.min(1, 0.35 + Math.sin(t * Math.PI) * 1.1);
      const angle = Math.PI * (t - 0.5);
      return { x: x + Math.sin(angle) * half, y: y - Math.cos(angle) * half };
    });
  const [outer, inner] = [side(1), side(-1).reverse()];
  pencil.fillShape([...outer, ...inner]);
  pencil.stroke([...outer, ...inner, outer[0]], { width: 2.2, dark: 1.5, wobble: 0.4, taper: false });
  for (const t of [0.2, 0.28, 0.72, 0.8]) {
    const [a, b] = [outer[Math.round(t * (outer.length - 1))], side(-1)[Math.round(t * (outer.length - 1))]];
    pencil.stroke([a, b], { width: 1.8, dark: 1.1, wobble: 0.2 });
  }
}

/** Folded up, with its hook behind the hand. */
function drawUmbrella(pencil: Pencil, { length, width }: Blade): void {
  const line = { width: 2.2, dark: 1.5, wobble: 0.4 };
  pencil.stroke(curve([{ x: 4, y: 0 }, { x: -9, y: 0 }, { x: -14, y: 4 }, { x: -9, y: 8 }], 5), { width: 2.8, dark: 1.6, wobble: 0.3 });
  const tip = length - 6;
  const cloth = [{ x: 7, y: -width * 0.62 }, { x: tip, y: -1.4 }, { x: tip, y: 1.4 }, { x: 7, y: width * 0.62 }];
  pencil.fillShape(cloth);
  pencil.stroke([...cloth, cloth[0]], line);
  for (const y of [-0.28, 0.2]) pencil.stroke([{ x: 8, y: width * y }, { x: tip - 6, y: 0 }], { width: 1.5, dark: 1, wobble: 0.3 });
  pencil.stroke([{ x: 13, y: -width * 0.56 }, { x: 15, y: width * 0.56 }], { width: 2, dark: 1.3, wobble: 0.2 });
  pencil.stroke([{ x: tip, y: 0 }, { x: length, y: 0 }], { width: 2.4, dark: 1.7, wobble: 0.1 });
}

/** A long shaft with a point like a leaf. */
function drawSpear(pencil: Pencil, { length, width }: Blade): void {
  const line = { width: 2.2, dark: 1.6, wobble: 0.3, taper: false };
  const neck = length - width * 3.2;
  for (const y of [-1.4, 1.4]) pencil.stroke([{ x: -24, y }, { x: neck, y }], { width: 1.9, dark: 1.4, wobble: 0.4 });
  const half = width * 0.95;
  const point = [{ x: neck, y: 0 }, { x: neck + width * 0.9, y: -half }, { x: length, y: 0 }, { x: neck + width * 0.9, y: half }];
  pencil.fillShape(point);
  pencil.stroke([...point, point[0]], line);
  pencil.stroke([{ x: neck + 2, y: 0 }, { x: length - 5, y: 0 }], { width: 1.4, dark: 0.9, wobble: 0.1 });
  // Wound with a thread below the point.
  for (let i = 0; i < 3; i++) pencil.stroke([{ x: neck - 3 - i * 4, y: -3.6 }, { x: neck - 5 - i * 4, y: 3.6 }], { width: 1.9, dark: 1.3, wobble: 0.1 });
}

/** Held in the middle. The string is behind his hand, and an arrow lies on it. Drawn, its arms bend. */
function drawBow(pencil: Pencil, { length, width }: Blade, pull: Pull): void {
  const half = (width / 2) * (pull === 'drawn' ? 0.9 : 1);
  const tip = -length * (pull === 'drawn' ? 0.62 : 0.42);
  const string = pull === 'drawn' ? -26 : pull === 'shot' ? tip + 3 : -length * 0.62;
  for (const shift of [0, 2.4]) {
    pencil.stroke(curve([{ x: tip + shift, y: -half }, { x: length * 0.18 + shift, y: -half * 0.62 }, { x: length * 0.42 + shift, y: 0 }, { x: length * 0.18 + shift, y: half * 0.62 }, { x: tip + shift, y: half }], 6), { width: 2.6, dark: 1.6, wobble: 0.3 });
  }
  if (pull === 'shot') {
    // The string still trembles.
    for (const side of [-1, 1]) pencil.stroke(curve([{ x: tip, y: -half }, { x: string + side * 4, y: -half * 0.3 }, { x: string - side * 3, y: half * 0.3 }, { x: tip, y: half }], 6), { width: 1.3, dark: 0.9, wobble: 0.1, taper: false });
    return;
  }
  pencil.stroke([{ x: tip, y: -half }, { x: string, y: 0 }, { x: tip, y: half }], { width: 1.4, dark: 1.1, wobble: 0.1, taper: false });
  const front = pull === 'drawn' ? length * 0.62 : length * 0.95;
  pencil.stroke([{ x: string, y: 0 }, { x: front, y: 0 }], { width: 2, dark: 1.3, wobble: 0.2 });
  pencil.stroke([{ x: front - 5, y: -4 }, { x: front + 1, y: 0 }, { x: front - 5, y: 4 }], { width: 2, dark: 1.5, wobble: 0.1 });
}

/** Round and black, with a fuse. Its middle is at 0,0. */
function drawBomb(pencil: Pencil, { width }: Blade): void {
  const r = width / 2;
  const round = Array.from({ length: 25 }, (_, i) => ({ x: Math.cos((i / 24) * Math.PI * 2) * r, y: Math.sin((i / 24) * Math.PI * 2) * r }));
  pencil.fillShape(round);
  for (let k = r - 1; k > 0; k -= 2.2) pencil.loop(0, 0, k, { width: 2.4, dark: 1.2 });
  pencil.stroke(round, { width: 2.6, dark: 1.7, wobble: 0.3, taper: false });
  // A spot of light, the neck, the fuse, and its spark.
  pencil.fillShape([{ x: -r * 0.5, y: -r * 0.5 }, { x: -r * 0.2, y: -r * 0.62 }, { x: -r * 0.3, y: -r * 0.3 }]);
  pencil.stroke([{ x: -3.5, y: -r - 2 }, { x: 3.5, y: -r - 2 }], { width: 3.4, dark: 1.7, wobble: 0.1, taper: false });
  const end = { x: 9, y: -r - 9 };
  pencil.stroke(curve([{ x: 0, y: -r - 3 }, { x: 2, y: -r - 9 }, end], 4), { width: 1.9, dark: 1.4, wobble: 0.2 });
  for (let i = 0; i < 5; i++) pencil.stroke([end, { x: end.x + Math.cos(i * 1.26 - 1.2) * 5.5, y: end.y + Math.sin(i * 1.26 - 1.2) * 5.5 }], { width: 1.5, dark: 1.5, wobble: 0 });
}

/** Short, with a wide guard. */
function drawDagger(pencil: Pencil, { length, width }: Blade): void {
  const line = { width: 2 + width * 0.05, dark: 1.6, wobble: 0.3, taper: false };
  const half = width * 0.72;
  const blade = [{ x: 3, y: -half }, { x: length * 0.62, y: -half * 0.9 }, { x: length, y: 0 }, { x: length * 0.62, y: half * 0.9 }, { x: 3, y: half }];
  pencil.fillShape(blade);
  pencil.stroke([...blade, blade[0]], line);
  pencil.stroke([{ x: 6, y: 0 }, { x: length - 5, y: 0 }], { width: 1.2, dark: 0.9, wobble: 0.1 });
  pencil.stroke(curve([{ x: 6, y: -half - 5 }, { x: 2, y: -half }, { x: 2, y: half }, { x: 6, y: half + 5 }], 4), { width: 2.8, dark: 1.8, wobble: 0.1 });
  pencil.stroke([{ x: 2, y: 0 }, { x: -8 - width * 0.4, y: 0 }], { width: 3.4 + width * 0.1, dark: 1.8, wobble: 0.1 });
  pencil.loop(-10 - width * 0.4, 0, 1.6 + width * 0.12, { width: 2, dark: 1.7 });
}

/** A long handle, and a blade like a moon that bends down in front. */
function drawScythe(pencil: Pencil, { length, width }: Blade): void {
  for (const y of [-1.5, 1.5]) pencil.stroke([{ x: -27, y }, { x: length, y: y * 0.9 }], { width: 2.2, dark: 1.5, wobble: 0.5 });
  pencil.stroke([{ x: 9, y: 0 }, { x: 10, y: 8 }], { width: 3, dark: 1.6, wobble: 0.1 });
  const long = length * 0.62;
  const back = curve([{ x: length + 3, y: -5 }, { x: length + width * 0.8, y: long * 0.36 }, { x: length - width * 0.2, y: long * 0.74 }, { x: length - width * 2.4, y: long * 1.04 }], 8);
  const edge = curve([{ x: length - width * 2.4, y: long * 1.04 }, { x: length - width * 1.1, y: long * 0.62 }, { x: length - width * 0.75, y: long * 0.3 }, { x: length - 3, y: 3 }], 8);
  pencil.fillShape([...back, ...edge]);
  pencil.stroke(back, { width: 2.8, dark: 1.8, wobble: 0.2, taper: false });
  pencil.stroke(edge, { width: 2, dark: 1.5, wobble: 0.2, taper: false });
  for (let i = 1; i < 6; i++) pencil.stroke([back[i * 3], { x: (back[i * 3].x + edge[24 - i * 3].x) / 2, y: (back[i * 3].y + edge[24 - i * 3].y) / 2 + 3 }], { width: 1.5, dark: 0.9, wobble: 0.1 });
  pencil.stroke([{ x: length - 4, y: -4 }, { x: length - 4, y: 4 }], { width: 3.4, dark: 1.7, wobble: 0.1 });
}

/** Rolled up in his hand. */
function drawWhip(pencil: Pencil, { width }: Blade): void {
  const line = { width: 1.8 + width * 0.12, dark: 1.6, wobble: 0.4, taper: false };
  pencil.stroke([{ x: -8, y: 0 }, { x: 6, y: 0 }], { width: 3.4 + width * 0.12, dark: 1.8, wobble: 0.1 });
  for (const [r, dx] of [[8, 0], [10, 1], [12, 3]]) {
    const ring = Array.from({ length: 21 }, (_, i) => ({ x: 9 + dx + Math.cos((i / 20) * Math.PI * 2) * r * 0.62, y: 11 + Math.sin((i / 20) * Math.PI * 2) * r }));
    pencil.stroke(ring, line);
  }
  pencil.stroke(curve([{ x: 12, y: 22 }, { x: 17, y: 28 }, { x: 14, y: 34 }], 5), { ...line, width: line.width * 0.8 });
}

/** The way the whip bends at this moment of an attack: behind him, rolling out, straight, and falling down. */
function whipShape(length: number, at: number): Pt[] {
  const mix = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
  if (at < 0.3) {
    // Thrown back over his shoulder.
    const far = mix(0.35, 0.72, at / 0.26) * length;
    return curve([{ x: 0, y: 0 }, { x: -far * 0.25, y: -12 }, { x: -far * 0.55, y: -4 }, { x: -far * 0.8, y: 12 }, { x: -far, y: 5 }], 8);
  }
  if (at < 0.45) {
    // A bend runs along it to the tip.
    const front = mix(0.3, 0.92, (at - 0.3) / 0.13) * length;
    const rest = length - front;
    return curve([{ x: 0, y: 0 }, { x: front * 0.5, y: -15 - rest * 0.1 }, { x: front, y: -14 - rest * 0.06 }, { x: front + 8, y: -4 }, { x: front - rest * 0.4, y: 5 }, { x: front - rest * 0.9, y: 11 }], 8);
  }
  if (at < 0.64) return curve([{ x: 0, y: 0 }, { x: length * 0.3, y: -4 }, { x: length * 0.62, y: 3 }, { x: length, y: -1 }], 10);
  const fallen = mix(0, 1, (at - 0.64) / 0.3);
  const far = length * mix(0.95, 0.34, fallen);
  return curve([{ x: 0, y: 0 }, { x: far * 0.35, y: 10 * fallen - 5 }, { x: far * 0.7, y: 30 * fallen }, { x: far * 0.9, y: 14 + 24 * fallen }, { x: far, y: 6 + 26 * fallen }], 8);
}

/** The whip during an attack, held at 0,0 and pointing right. */
export function drawWhipping(pencil: Pencil, blade: Blade, at: number, adjective?: string): void {
  const shape = whipShape(blade.length, at);
  const thick = 1.9 + blade.width * 0.22;
  pencil.stroke([{ x: -8, y: 0 }, { x: 7, y: shape[4].y * 0.4 }], { width: thick + 2, dark: 1.8, wobble: 0.1 });
  for (const shift of adjective === 'double' ? [0, 7] : [0]) {
    // It gets thinner towards its tip.
    const third = Math.floor(shape.length / 3);
    const line = shape.map(({ x, y }) => ({ x, y: y + (shift * Math.abs(x)) / blade.length }));
    pencil.stroke(line.slice(0, third + 1), { width: thick, dark: 1.7, wobble: 0.3, taper: false });
    pencil.stroke(line.slice(third, third * 2 + 1), { width: thick * 0.84, dark: 1.6, wobble: 0.3, taper: false });
    pencil.stroke(line.slice(third * 2), { width: thick * 0.66, dark: 1.5, wobble: 0.3, taper: false });
  }
  if (at >= 0.45 && at < 0.64) {
    // Crack!
    const tip = shape[shape.length - 1];
    for (let i = 0; i < 9; i++) {
      const [cos, sin] = [Math.cos(i * 0.7), Math.sin(i * 0.7)];
      const far = (i % 2 ? 12 : 20) + blade.width;
      pencil.stroke([{ x: tip.x + cos * 6, y: tip.y + sin * 6 }, { x: tip.x + cos * far, y: tip.y + sin * far }], { width: 2.4, dark: 1.7, wobble: 0.2 });
    }
    drawAdjective(pencil, adjective, blade.length * 0.25, blade.length * 0.9, 3);
  }
}

/** Round, seen from the side, with a knob in the middle. Its front is on the right. */
function drawShield(pencil: Pencil, { length, width }: Blade): void {
  const half = width / 2;
  const front = length * 0.62;
  const rim = curve([{ x: 4, y: -half }, { x: front * 0.75, y: -half * 0.66 }, { x: front, y: 0 }, { x: front * 0.75, y: half * 0.66 }, { x: 4, y: half }], 8);
  const back = curve([{ x: 4, y: half }, { x: front * 0.28, y: half * 0.55 }, { x: front * 0.4, y: 0 }, { x: front * 0.28, y: -half * 0.55 }, { x: 4, y: -half }], 8);
  pencil.fillShape([...rim, ...back]);
  pencil.stroke(rim, { width: 3.2, dark: 1.8, wobble: 0.4, taper: false });
  pencil.stroke(back, { width: 2, dark: 1.4, wobble: 0.4, taper: false });
  for (const y of [-0.62, -0.34, 0.34, 0.62]) pencil.stroke([{ x: front * 0.34, y: half * y }, { x: front * (1 - y * y * 0.6), y: half * y }], { width: 1.7, dark: 1, wobble: 0.3 });
  const knob = curve([{ x: front - 1, y: -half * 0.2 }, { x: length * 0.92, y: 0 }, { x: front - 1, y: half * 0.2 }], 6);
  pencil.fillShape(knob);
  pencil.stroke(knob, { width: 2.6, dark: 1.7, wobble: 0.1, taper: false });
}

/** How far a bow or a slingshot is drawn. */
export type Pull = 'rest' | 'drawn' | 'shot';

/** A fork of wood with a rubber band. Its handle is below his hand. */
function drawSlingshot(pencil: Pencil, { length, width }: Blade, pull: Pull): void {
  const half = width / 2;
  const back = { rest: -12, drawn: -26, shot: 7 }[pull];
  const band = { width: 1.9, dark: 1.3, wobble: 0.1, taper: false };
  pencil.stroke([{ x: 3, y: -half - 5 }, { x: back, y: -4 }], band);
  for (const shift of [-1.2, 1.2]) {
    pencil.stroke([{ x: shift, y: half + 7 }, { x: shift, y: 1 }], { width: 2.6, dark: 1.6, wobble: 0.3 });
    pencil.stroke(curve([{ x: shift, y: 2 }, { x: 5 + shift, y: -half * 0.45 }, { x: 4 + shift, y: -half - 6 }], 6), { width: 2.5, dark: 1.7, wobble: 0.2 });
    pencil.stroke(curve([{ x: shift, y: 2 }, { x: -4 + shift, y: -half * 0.4 }, { x: -3 + shift, y: -half - 3 }], 6), { width: 2.1, dark: 1.3, wobble: 0.2 });
  }
  pencil.stroke([{ x: -3, y: -half - 2 }, { x: back, y: -4 }], band);
  if (pull !== 'shot') drawBall(pencil, back, -4, length * 0.3);
}

/** A crumpled piece of paper. */
export function drawBall(pencil: Pencil, x: number, y: number, radius: number): void {
  const round = Array.from({ length: 9 }, (_, i) => {
    const far = radius * (i % 2 ? 0.86 : 1.1);
    return { x: x + Math.cos((i / 8) * Math.PI * 2) * far, y: y + Math.sin((i / 8) * Math.PI * 2) * far };
  });
  pencil.fillShape(round);
  pencil.stroke(round, { width: 2, dark: 1.6, wobble: 0.1, taper: false });
  pencil.stroke([round[1], { x: x - radius * 0.1, y }, round[4]], { width: 1.4, dark: 1.1, wobble: 0.1 });
  pencil.stroke([{ x: x - radius * 0.1, y }, round[6]], { width: 1.4, dark: 1.1, wobble: 0.1 });
}

/** Around 0,0, its middle. */
export function drawFlyingYoYo(pencil: Pencil, { width }: Blade, adjective?: string): void {
  const r = width / 2;
  const round = (far: number) => Array.from({ length: 25 }, (_, i) => ({ x: Math.cos((i / 24) * Math.PI * 2) * far, y: Math.sin((i / 24) * Math.PI * 2) * far }));
  if (adjective === 'double') pencil.loop(r * 0.7, -r * 0.7, r * 0.8, { width: 2.2, dark: 1.3 });
  pencil.fillShape(round(r));
  pencil.stroke(round(r), { width: 2.8, dark: 1.8, wobble: 0.2, taper: false });
  pencil.stroke(round(r * 0.5), { width: 2, dark: 1.4, wobble: 0.2, taper: false });
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    pencil.stroke([{ x: Math.cos(angle) * r * 0.55, y: Math.sin(angle) * r * 0.55 }, { x: Math.cos(angle + 0.7) * r * 0.95, y: Math.sin(angle + 0.7) * r * 0.95 }], { width: 2, dark: 1.3, wobble: 0.1 });
  }
  drawAdjective(pencil, adjective, -r * 0.8, r * 0.9, r);
}

/** A pencil as long as he is, with an eraser at its other end. */
function drawPencil(pencil: Pencil, { length, width }: Blade): void {
  const half = width / 2;
  const line = { width: 2.1, dark: 1.6, wobble: 0.3, taper: false };
  const neck = length - width * 1.5;
  const wood = [{ x: -17, y: -half }, { x: neck, y: -half }, { x: length, y: 0 }, { x: neck, y: half }, { x: -17, y: half }];
  pencil.fillShape(wood);
  pencil.stroke([...wood, wood[0]], line);
  pencil.stroke([{ x: -10, y: -half * 0.3 }, { x: neck, y: -half * 0.3 }], { width: 1.3, dark: 0.9, wobble: 0.2 });
  for (let x = -8; x < neck; x += 5) pencil.stroke([{ x: x + 3, y: half * 0.1 }, { x, y: half * 0.8 }], { width: 1.3, dark: 0.8, wobble: 0 });
  // Where the wood is cut, the lead, and the eraser in its ring.
  pencil.stroke(curve([{ x: neck, y: -half }, { x: neck + 3, y: -half * 0.4 }, { x: neck - 1, y: 0 }, { x: neck + 3, y: half * 0.4 }, { x: neck, y: half }], 4), { ...line, width: 1.6 });
  for (const y of [-0.2, 0.2]) pencil.stroke([{ x: length - width * 0.55, y: half * y }, { x: length, y: 0 }], { width: 2.8, dark: 1.9, wobble: 0 });
  const rubber = curve([{ x: -17, y: -half }, { x: -24, y: -half * 0.9 }, { x: -26, y: 0 }, { x: -24, y: half * 0.9 }, { x: -17, y: half }], 5);
  pencil.fillShape(rubber);
  pencil.stroke(rubber, line);
  for (const x of [-17, -13]) pencil.stroke([{ x, y: -half }, { x, y: half }], { width: 1.9, dark: 1.4, wobble: 0.1 });
}

/** Size of the picture of an open umbrella, and where his hand is in it. */
export const OPEN = { width: 130, height: 100, handX: 65, handY: 84 };

/** Open, with his hand at 0,0 and the cloth over his head. */
export function drawOpenUmbrella(pencil: Pencil, big: boolean): void {
  const line = { width: 2.4, dark: 1.4, wobble: 0.5 };
  const [half, tall] = big ? [56, 34] : [41, 27];
  const rim = -40;
  pencil.stroke([{ x: 0, y: rim - tall }, { x: 0, y: 6 }], { width: 2.6, dark: 1.5, wobble: 0.3 });
  pencil.stroke(curve([{ x: 0, y: 5 }, { x: 1, y: 11 }, { x: 6, y: 11 }, { x: 7, y: 6 }], 4), { width: 2.6, dark: 1.5, wobble: 0.2 });
  const dome = Array.from({ length: 21 }, (_, i) => {
    const angle = Math.PI * (1 - i / 20);
    return { x: Math.cos(angle) * half, y: rim - Math.sin(angle) * tall };
  });
  // The edge hangs down in four bows.
  const bows = Array.from({ length: 25 }, (_, i) => ({ x: half - (i / 24) * half * 2, y: rim - Math.abs(Math.sin((i / 24) * Math.PI * 4)) * 7 }));
  pencil.fillShape([...dome, ...bows]);
  for (const x of [-0.5, 0, 0.5]) pencil.stroke(curve([{ x: 0, y: rim - tall }, { x: x * half * 0.8, y: rim - tall * 0.65 }, { x: x * half, y: rim }], 5), { width: 1.7, dark: 1, wobble: 0.4 });
  for (let i = 0; i < 6; i++) pencil.stroke([{ x: half * (0.55 + i * 0.06), y: rim - tall * (0.7 - i * 0.11) }, { x: half * (0.5 + i * 0.07), y: rim - 5 }], { width: 1.4, dark: 0.7, wobble: 0.3 });
  pencil.stroke(dome, line);
  pencil.stroke(bows, { ...line, width: 2 });
  pencil.stroke([{ x: 0, y: rim - tall }, { x: 0, y: rim - tall - 6 }], { width: 2.6, dark: 1.6, wobble: 0.1 });
}

/** Shows which adjective it has. BIG needs nothing, it is big. */
function drawAdjective(pencil: Pencil, adjective: string | undefined, from: number, to: number, half: number): void {
  const at = (t: number) => from + (to - from) * t;
  if (adjective === 'light') {
    // A small wing.
    for (const [i, far] of [15, 12, 8].entries()) {
      const x = at(0.12) + i * 3;
      pencil.stroke(curve([{ x, y: -half }, { x: x - 6, y: -half - far * 0.7 }, { x: x - 15 + i * 2, y: -half - far }], 5), { width: 2.2, dark: 1.4, wobble: 0.3 });
    }
  }
  if (adjective === 'bouncy') {
    // A spring around it.
    const coil = Array.from({ length: 10 }, (_, i) => ({ x: at(0.08 + i * 0.085), y: (i % 2 ? 1 : -1) * (half + 5) }));
    pencil.stroke(coil, { width: 1.9, dark: 1.6, wobble: 0.2, taper: false });
  }
  if (adjective === 'burning') {
    for (let i = 0; i < 5; i++) {
      const x = at(0.18 + i * 0.18);
      const tall = [11, 16, 12, 18, 13][i];
      pencil.stroke(curve([{ x: x + 3, y: -half }, { x: x + 1, y: -half - tall * 0.5 }, { x: x - 5, y: -half - tall }, { x: x - 5, y: -half - tall * 0.4 }, { x: x - 3, y: -half }], 4), { width: 2, dark: 1.5, wobble: 0.3 });
    }
  }
  if (adjective === 'hungry') {
    // Teeth all along it.
    const bites = Math.max(5, Math.round((to - from) / 6) | 1);
    pencil.stroke(Array.from({ length: bites }, (_, i) => ({ x: at(i / (bites - 1)), y: half + (i % 2 ? 7 : 1) })), { width: 1.9, dark: 1.6, wobble: 0.1, taper: false });
    const eye = at(0.75);
    pencil.loop(eye, -half - 4, 3.2, { width: 1.8, dark: 1.6 });
    pencil.loop(eye + 1, -half - 4, 0.9, { width: 2, dark: 1.8 });
  }
  if (adjective === 'electric') {
    // Lightning jumps along it, on both sides.
    for (const side of [-1, 1]) {
      const points = Array.from({ length: 9 }, (_, i) => ({ x: at(0.05 + i * 0.12) + (i % 2 ? 3 : 0), y: side * (half + (i % 2 ? 9 : 2)) }));
      pencil.stroke(points, { width: side < 0 ? 2.1 : 1.6, dark: side < 0 ? 1.7 : 1.2, wobble: 0.1, taper: false });
    }
  }
  if (adjective === 'magnetic') drawMagnet(pencil, at(0.62), 0, Math.min(1.15, 0.72 + half * 0.05));
  if (adjective === 'angry') drawAngryEyes(pencil, at(0.6), -half - 5);
  if (adjective === 'lucky') {
    drawClover(pencil, at(0.35), -half - 6, 0.9);
    for (const [t, y] of [[0.68, -half - 5], [0.9, half + 6]]) for (const angle of [0, 1.05, 2.1]) pencil.stroke([{ x: at(t) - Math.cos(angle) * 3.6, y: y - Math.sin(angle) * 3.6 }, { x: at(t) + Math.cos(angle) * 3.6, y: y + Math.sin(angle) * 3.6 }], { width: 1.6, dark: 1.5, wobble: 0, taper: false });
  }
  if (adjective === 'sticky') {
    // Glue runs down.
    for (const [t, far] of [[0.3, 9], [0.55, 14], [0.82, 7]]) {
      const x = at(t);
      pencil.stroke([{ x, y: half * 0.6 }, { x, y: half + far }], { width: 3.4, dark: 1.3, wobble: 0.2 });
      pencil.loop(x, half + far, 2, { width: 2.4, dark: 1.5 });
    }
  }
}

/** Two eyes under slanted brows, looking right. The middle between them is at x, y. */
function drawAngryEyes(pencil: Pencil, x: number, y: number, size = 1): void {
  for (const side of [-1, 1]) {
    pencil.loop(x + side * 4.6 * size, y, 2.9 * size, { width: 1.7, dark: 1.6 });
    pencil.loop(x + side * 4.6 * size + 0.8, y + 0.5, 0.8 * size, { width: 2, dark: 1.9 });
    pencil.stroke([{ x: x + side * 9 * size, y: y - 7.5 * size }, { x: x + side * 1.4 * size, y: y - 3 * size }], { width: 2.5, dark: 1.8, wobble: 0.1, taper: false });
  }
}

/** Four leaves on a stalk. */
export function drawClover(pencil: Pencil, x: number, y: number, size = 1): void {
  for (let i = 0; i < 4; i++) {
    const turn = (i + 0.5) * (Math.PI / 2);
    const at = (far: number, aside: number): Pt => ({ x: x + (Math.cos(turn) * far - Math.sin(turn) * aside) * size, y: y + (Math.sin(turn) * far + Math.cos(turn) * aside) * size });
    const leaf = curve([at(0.5, 0), at(4.5, -4), at(8, -2.6), at(6.6, 0), at(8, 2.6), at(4.5, 4), at(0.5, 0)], 4);
    pencil.fillShape(leaf);
    pencil.stroke(leaf, { width: 1.7, dark: 1.6, wobble: 0.1, taper: false });
  }
  pencil.stroke(curve([{ x, y }, { x: x - 1 * size, y: y + 7 * size }, { x: x - 4.5 * size, y: y + 12 * size }], 5), { width: 1.9, dark: 1.5, wobble: 0.2 });
}

/** A horseshoe magnet, open to the right, with the lines it pulls with. */
function drawMagnet(pencil: Pencil, x: number, y: number, size = 1): void {
  const bow = (r: number): Pt[] => [
    { x: x + 7 * size, y: y - r * size },
    ...Array.from({ length: 13 }, (_, i) => ({ x: x - Math.sin((i / 12) * Math.PI) * r * size, y: y - Math.cos((i / 12) * Math.PI) * r * size })),
    { x: x + 7 * size, y: y + r * size },
  ];
  pencil.fillShape([...bow(8), ...bow(3.6).reverse()]);
  const line = { width: 1.9, dark: 1.7, wobble: 0.1, taper: false };
  pencil.stroke(bow(8), line);
  pencil.stroke(bow(3.6), line);
  // Its two ends are dark.
  for (const side of [-1, 1]) for (const far of [4, 5.6, 7.2]) pencil.stroke([{ x: x + far * size, y: y + side * 3.6 * size }, { x: x + far * size, y: y + side * 8 * size }], { width: 2, dark: 1.9, wobble: 0, taper: false });
  for (const far of [12, 16.5]) pencil.stroke(curve([{ x: x + (far - 2) * size, y: y - 7 * size }, { x: x + far * size, y }, { x: x + (far - 2) * size, y: y + 7 * size }], 5), { width: 1.6, dark: 1.2, wobble: 0.2 });
}

/** A paper plane, pointing right. Its middle is at 0,0. */
export function drawPlane(pencil: Pencil, spiky: boolean): void {
  const line = { width: 2.4, dark: 1.7, wobble: 0.3, taper: false };
  const [tip, tail, wing, fold] = [{ x: 27, y: 2 }, { x: -22, y: -11 }, { x: -27, y: 3 }, { x: -15, y: 13 }];
  const crease = { x: -17, y: 1 };
  for (const part of [[tip, fold, crease], [tip, wing, crease], [tip, tail, crease]]) pencil.fillShape(part);
  // The far wing, the keel below, and the near wing.
  pencil.stroke([tip, tail, crease], { ...line, width: 2 });
  pencil.stroke([crease, fold, tip], line);
  for (let i = 0; i < 5; i++) pencil.stroke([{ x: -12 + i * 6, y: 2.5 }, { x: -12 + i * 6 - 2, y: 10 - i * 1.7 }], { width: 1.4, dark: 0.9, wobble: 0.1 });
  pencil.stroke([tip, wing, crease, tip], line);
  // The head of the stick man looks out of the fold.
  pencil.loop(-3, -9, 6, { width: 2.4, dark: 1.8 });
  if (!spiky) return;
  const spikes = [{ x: 22, y: -5 }, { x: 47, y: 2 }, { x: 22, y: 8 }];
  pencil.fillShape(spikes);
  pencil.stroke(spikes, { ...line, width: 2.8, dark: 1.9 });
  for (const x of [-20, -9, 3]) pencil.stroke([{ x: x + 4, y: -10 }, { x: x - 5, y: -21 }, { x: x - 4, y: -9 }], { ...line, width: 2 });
}

/** The paper clip at the end of his thread. It hangs at 0,0 and points right. */
export function drawClip(pencil: Pencil): void {
  const wire = curve([{ x: 0, y: 0 }, { x: 13, y: -3.5 }, { x: 17, y: 0 }, { x: 13, y: 3.6 }, { x: 3, y: 3.6 }, { x: 1.5, y: 1 }, { x: 4, y: -0.8 }, { x: 11, y: -0.6 }], 6);
  pencil.stroke(wire, { width: 2, dark: 1.8, wobble: 0.1, taper: false });
}

/** Where the drawing ends behind the hand, above it, and in front. */
export const nounBox = (noun: NounId, { length, width }: Blade) => {
  if (noun === 'whip') return { back: 34, up: 46, front: 40 };
  return { back: 34, up: Math.max(34, noun === 'scythe' ? length * 0.62 + 22 : width + 26), front: length + 26 };
};
/** The same for a whip in the middle of an attack. */
export const whipBox = ({ length }: Blade) => ({ back: length * 0.8 + 12, up: 56, front: length + 34 });

const NOUN_ART: Partial<Record<NounId, (pencil: Pencil, blade: Blade, pull: Pull) => void>> = {
  sword: drawSword,
  hammer: drawHammer,
  umbrella: drawUmbrella,
  spear: drawSpear,
  bow: drawBow,
  dagger: drawDagger,
  scythe: drawScythe,
  whip: drawWhip,
  shield: drawShield,
  slingshot: drawSlingshot,
  pencil: drawPencil,
};

/** A noun held at 0,0 and pointing right. */
export function drawNoun(pencil: Pencil, ctx: CanvasRenderingContext2D, noun: NounId, blade: Blade, adjective?: string, pull: Pull = 'rest'): void {
  const { length, width } = blade;
  // These three are drawn around their middle, like when they fly.
  if (noun === 'bomb') {
    ctx.translate(length * 0.55, -width * 0.2);
    return drawFlyingBomb(pencil, blade, adjective);
  }
  if (noun === 'yoyo') {
    ctx.translate(width * 0.55, 0);
    return drawFlyingYoYo(pencil, blade, adjective);
  }
  if (noun === 'boomerang') {
    ctx.translate(length * 0.42, 0);
    return drawFlyingBoomerang(pencil, blade, adjective);
  }
  const draw = NOUN_ART[noun];
  // "double": there are two of it, one behind the other.
  if (adjective === 'double') {
    const beside = noun === 'bow' || noun === 'shield';
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.translate(beside ? 7 : 5, beside ? 0 : -8);
    draw?.(pencil, blade, pull);
    ctx.restore();
  }
  draw?.(pencil, blade, pull);
  // From where to where along it the adjective can be seen, and how far from its middle.
  const [from, to, half] = {
    sword: [5, length - 6, width / 2],
    hammer: [5, length - width, 2],
    umbrella: [5, length - 6, width * 0.6],
    spear: [5, length - 20, 2.5],
    bow: [-length * 0.3, length * 0.8, 5],
    dagger: [3, length - 3, width * 0.7],
    scythe: [4, length - 6, 2.5],
    whip: [0, 22, 8],
    shield: [length * 0.1, length * 0.9, width * 0.4],
    slingshot: [-8, 10, width / 2 + 4],
    pencil: [2, length - width, width / 2],
  }[noun];
  drawAdjective(pencil, adjective, from, to, half);
}

/** Around 0,0, its middle. */
export function drawFlyingBomb(pencil: Pencil, blade: Blade, adjective?: string): void {
  const r = blade.width / 2;
  drawBomb(pencil, blade);
  // The second one is smaller and clings to it.
  if (adjective === 'double') for (let k = r * 0.55; k > 0; k -= 2) pencil.loop(-r, r * 0.35, k, { width: 2.2, dark: 1.4 });
  drawAdjective(pencil, adjective, -r * 0.9, r * 0.9, r);
}

/** Around 0,0, the middle it spins around. */
export function drawFlyingBoomerang(pencil: Pencil, blade: Blade, adjective?: string): void {
  drawBoomerang(pencil, blade);
  if (adjective === 'double') drawBoomerang(pencil, { length: blade.length * 0.62, width: blade.width * 0.8 });
  drawAdjective(pencil, adjective, -blade.length * 0.32, blade.length * 0.4, blade.width * 0.7);
}

/** Lines that go around him while he spins. His middle is at 0,0. */
export function drawWhirl(pencil: Pencil, reach: number, spiky: boolean): void {
  for (const [y, share, from] of [[-22, 0.72, 0.3], [-4, 1, 2.2], [9, 0.94, 4.4], [24, 0.62, 1.1]]) {
    const ring = Array.from({ length: 27 }, (_, i) => {
      const angle = from + (i / 26) * Math.PI * 1.55;
      return { x: Math.cos(angle) * reach * share, y: y + Math.sin(angle) * 8 * share };
    });
    pencil.stroke(ring, { width: 2.3, dark: 1.05, wobble: 0.8 });
  }
  if (!spiky) return;
  for (const side of [-1, 1]) {
    for (const y of [-13, 0, 13]) pencil.stroke([{ x: side * (reach - 6), y: y - 5 }, { x: side * (reach + 9), y }, { x: side * (reach - 6), y: y + 5 }], { width: 2.2, dark: 1.6, wobble: 0.2, taper: false });
  }
}

/** Spikes in front of him while he slides dangerously. His feet are at 0,0. */
export function drawSpikes(pencil: Pencil): void {
  const points: Pt[] = [];
  for (let i = 0; i <= 12; i++) {
    const angle = -1.75 + (i / 12) * 1.75;
    const far = i % 2 ? 46 : 33;
    points.push({ x: Math.cos(angle) * far, y: -4 + Math.sin(angle) * far * 0.95 });
  }
  pencil.stroke(points, { width: 2.4, dark: 1.6, wobble: 0.4, taper: false });
}

/** Glue under an enemy that is stuck. The ground is at 0. */
export function drawGlue(pencil: Pencil, half: number): void {
  const top = curve([{ x: -half - 10, y: 0 }, { x: -half, y: -7 }, { x: -half * 0.3, y: -4 }, { x: half * 0.3, y: -9 }, { x: half, y: -5 }, { x: half + 10, y: 0 }], 5);
  pencil.fillShape(top);
  pencil.stroke([...top, top[0]], { width: 2.2, dark: 1.3, wobble: 0.4 });
  for (const x of [-half * 0.8, half * 0.1, half * 0.75]) pencil.stroke([{ x, y: -5 }, { x: x * 0.85, y: -17 }], { width: 2.6, dark: 1.2, wobble: 0.5 });
}
