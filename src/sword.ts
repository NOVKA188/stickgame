import type { Pencil, Pt } from './pencil';

export interface Blade {
  length: number;
  width: number;
}

/** How far the handle sticks out behind the hand. */
export const handleLength = (blade: Blade) => 5 + blade.width * 0.9;

/** A sword held at 0,0 and pointing right. */
export function drawSword(pencil: Pencil, blade: Blade): void {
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
