import type { Pencil, Pt } from './pencil';

export type Mood = 'angry' | 'dizzy';

export function oval(cx: number, cy: number, rx: number, ry: number, turns = 1): Pt[] {
  const count = Math.round(28 * turns);
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = -2 + (i / count) * turns * Math.PI * 2;
    return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
  });
}

export function face(pencil: Pencil, x: number, y: number, mood: Mood, apart = 6): void {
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
export function warning(pencil: Pencil, x: number, y: number): void {
  for (const lean of [-0.6, 0, 0.6]) {
    pencil.stroke(
      [{ x: x + lean * 9, y }, { x: x + lean * 20, y: y - 11 + Math.abs(lean) * 5 }],
      { width: 2.6, dark: 1.8, wobble: 0.2 },
    );
  }
}
