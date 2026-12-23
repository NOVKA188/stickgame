import type Phaser from 'phaser';
import { oval, type Mood } from './face';
import { curve, type Pencil, type Pt } from './pencil';
import { drawnTexture } from './ui';

const EDGE = { width: 2.8, dark: 1.45, wobble: 0.4, taper: false };

/** How high the screw is above the points of its blades, when they are closed. */
export const SCREW = 68;

/** One blade, its handle and one eye. The screw is at 0,0 and the blade points down. `side` is where the eye is. */
function drawHalf(pencil: Pencil, side: 1 | -1, mood: Mood): void {
  const blade = [{ x: -6 * side, y: -10 }, { x: 7 * side, y: -9 }, { x: 8 * side, y: 6 }, { x: 2.5 * side, y: SCREW }, { x: -7 * side, y: 8 }];
  pencil.fillShape([...blade, blade[0]]);
  // The dull side is shaded, the sharp one shines.
  for (let y = 4; y < SCREW - 14; y += 6) pencil.stroke([{ x: -5 * side + y * 0.09 * side, y: y + 5 }, { x: 1 * side, y }], { width: 1.8, dark: 0.75, wobble: 0.2 });
  blade.forEach((point, i) => pencil.stroke([point, blade[(i + 1) % blade.length]], EDGE));
  pencil.stroke([{ x: 4.5 * side, y: 4 }, { x: 2.5 * side, y: SCREW - 12 }], { width: 1.4, dark: 0.8, wobble: 0.1 });

  const eye = { x: 17 * side, y: -36 };
  const neck = [{ x: -4 * side, y: -8 }, { x: 5 * side, y: -20 }, { x: 14 * side, y: -20 }, { x: 8 * side, y: -6 }];
  pencil.fillShape([...neck, neck[0]]);
  pencil.stroke(curve([neck[0], { x: 0, y: -18 }, { x: 6 * side, y: -26 }], 4), EDGE);
  pencil.stroke(curve([neck[3], { x: 11 * side, y: -14 }, { x: 16 * side, y: -20 }], 4), EDGE);
  pencil.fillShape(oval(eye.x, eye.y, 15, 17));
  for (const [rx, ry] of [[15, 17], [13.6, 15.4], [11, 12.6]]) pencil.stroke(oval(eye.x, eye.y, rx, ry, 1.1), { width: rx === 11 ? 1.8 : 2.6, dark: 1.4, wobble: 0.3 });
  const line = { width: 2.8, dark: 1.9, wobble: 0.1, taper: false };
  if (mood === 'dizzy') {
    pencil.stroke([{ x: eye.x - 4.5, y: eye.y - 4.5 }, { x: eye.x + 4.5, y: eye.y + 4.5 }], line);
    pencil.stroke([{ x: eye.x + 4.5, y: eye.y - 4.5 }, { x: eye.x - 4.5, y: eye.y + 4.5 }], line);
  } else {
    for (let r = 0.8; r < 4; r += 1) pencil.loop(eye.x + 2, eye.y + 2, r, { width: 2, dark: 1.8 });
    // The angry brow.
    pencil.stroke([{ x: eye.x - side * 10, y: eye.y - 3.5 }, { x: eye.x + side * 8, y: eye.y - 11 }], { ...line, width: 3.4 });
  }
}

/** The screw of the whole thing, in the picture of a half. */
export const HALF_ORIGIN = { x: 45 / 90, y: 64 / 142 };

export function scissorsHalf(scene: Phaser.Scene, side: 1 | -1, mood: Mood): string {
  return drawnTexture(scene, `scissors:${side}:${mood}`, 90, 142, (pencil, ctx) => {
    ctx.translate(45, 64);
    drawHalf(pencil, side, mood);
    if (side > 0) return;
    pencil.fillShape(oval(0, 0, 5, 5));
    pencil.stroke(oval(0, 0, 5, 5, 1.2), { ...EDGE, width: 2.2 });
    pencil.stroke([{ x: -3, y: 2 }, { x: 3, y: -2 }], { width: 2, dark: 1.4, wobble: 0 });
  });
}

/** The whole thing, small enough for the Mobs page. */
export function drawScissors(pencil: Pencil, ctx: CanvasRenderingContext2D): void {
  ctx.scale(0.66, 0.66);
  ctx.translate(0, -SCREW + 2);
  for (const side of [1, -1] as const) {
    ctx.save();
    ctx.rotate(side * 0.2);
    drawHalf(pencil, side, 'angry');
    ctx.restore();
  }
}

/** A curl of paper that it cut off. */
export function cuttingTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'cutting', 52, 52, (pencil) => {
    const at = (angle: number, far: number, x = 24): Pt => ({ x: x + Math.cos(angle) * far, y: 26 + Math.sin(angle) * far });
    const outer = Array.from({ length: 15 }, (_, i) => at(-1.75 + (i / 14) * 3.5, 21));
    const inner = Array.from({ length: 15 }, (_, i) => at(1.45 - (i / 14) * 2.9, 18, 15));
    pencil.fillShape([...outer, ...inner]);
    pencil.stroke([...outer, ...inner, outer[0]], { width: 2.8, dark: 1.6, wobble: 0.3, taper: false });
    for (let i = 3; i < 12; i += 2) pencil.stroke([outer[i], { x: outer[i].x - 6, y: outer[i].y + 1 }], { width: 1.6, dark: 0.9, wobble: 0.2 });
  });
}

/** A scrap with sharp corners. It points where it flies. */
export function splinterTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'splinter', 50, 40, (pencil) => {
    const points = [{ x: 44, y: 20 }, { x: 14, y: 8 }, { x: 20, y: 20 }, { x: 12, y: 31 }];
    pencil.fillShape([...points, points[0]]);
    points.forEach((point, i) => pencil.stroke([point, points[(i + 1) % points.length]], { width: 2.8, dark: 1.6, wobble: 0.2, taper: false }));
    pencil.stroke([{ x: 20, y: 20 }, { x: 38, y: 20 }], { width: 1.7, dark: 0.9, wobble: 0.2 });
  });
}
