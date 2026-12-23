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
  if (adjective === 'sticky') {
    // Glue runs down.
    for (const [t, far] of [[0.3, 9], [0.55, 14], [0.82, 7]]) {
      const x = at(t);
      pencil.stroke([{ x, y: half * 0.6 }, { x, y: half + far }], { width: 3.4, dark: 1.3, wobble: 0.2 });
      pencil.loop(x, half + far, 2, { width: 2.4, dark: 1.5 });
    }
  }
}

/** Where the drawing ends behind the hand, above it, and in front. */
export const nounBox = ({ length, width }: Blade) => ({ back: 28, up: Math.max(34, width + 26), front: length + 12 });

/** A noun held at 0,0 and pointing right. */
export function drawNoun(pencil: Pencil, ctx: CanvasRenderingContext2D, noun: NounId, blade: Blade, adjective?: string): void {
  const { length, width } = blade;
  if (noun === 'sword') drawSword(pencil, blade);
  if (noun === 'hammer') drawHammer(pencil, blade);
  if (noun === 'umbrella') drawUmbrella(pencil, blade);
  if (noun === 'boomerang') {
    ctx.translate(length * 0.42, 0);
    drawFlyingBoomerang(pencil, blade, adjective);
    return;
  }
  const half = { sword: width / 2, hammer: 2, umbrella: width * 0.6 }[noun];
  drawAdjective(pencil, adjective, 5, noun === 'hammer' ? length - width : length - 6, half);
}

/** Around 0,0, the middle it spins around. */
export function drawFlyingBoomerang(pencil: Pencil, blade: Blade, adjective?: string): void {
  drawBoomerang(pencil, blade);
  drawAdjective(pencil, adjective, -blade.length * 0.32, blade.length * 0.4, blade.width * 0.7);
}

/** The swoosh of a swing, around 0,0. */
export function drawSwoosh(pencil: Pencil, blade: Blade): void {
  const reach = blade.length + 16;
  for (let i = 0; i < 6; i++) {
    const radius = reach - i * (3 + blade.width * 0.45);
    const from = -1.7 + i * 0.12;
    const to = 0.55 - i * 0.05;
    const points: Pt[] = [];
    for (let k = 0; k <= 16; k++) {
      const angle = from + ((to - from) * k) / 16;
      points.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
    }
    pencil.stroke(points, { width: 1.8, dark: 0.9 - i * 0.1, wobble: 1.2 });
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
