import { COLORS, PAGE_COLS, TILE } from './config';
import { Pencil, type Pt } from './pencil';
import { WORLD_H } from './level';

export const PAGE_W = PAGE_COLS * TILE;
const MARGIN_X = 3 * TILE;
const FIRST_LINE = 3 * TILE;

/** Blank notebook page: ruled lines, red margin, punched holes and the fold. */
export function drawPaper(ctx: CanvasRenderingContext2D, rnd: () => number): void {
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, PAGE_W, WORLD_H);

  // Paper fibres.
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(120,100,70,0.05)' : 'rgba(255,255,255,0.35)';
    ctx.fillRect(rnd() * PAGE_W, rnd() * WORLD_H, 1 + rnd() * 3, 1);
  }

  ctx.fillStyle = COLORS.ruledLine;
  for (let y = FIRST_LINE; y < WORLD_H; y += TILE) ctx.fillRect(0, y - 0.6, PAGE_W, 1.2);
  ctx.fillStyle = COLORS.marginLine;
  ctx.fillRect(MARGIN_X - 0.8, 0, 1.6, WORLD_H);

  // Shadow where the page bends into the binding, on both sides.
  for (const [from, to] of [[0, 46], [PAGE_W, PAGE_W - 30]]) {
    const shade = ctx.createLinearGradient(from, 0, to, 0);
    shade.addColorStop(0, 'rgba(90,75,50,0.26)');
    shade.addColorStop(0.35, 'rgba(90,75,50,0.09)');
    shade.addColorStop(1, 'rgba(90,75,50,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(Math.min(from, to), 0, Math.abs(to - from), WORLD_H);
  }

  for (const y of [4.5 * TILE, WORLD_H / 2, WORLD_H - 4.5 * TILE]) {
    ctx.fillStyle = '#cfc6b4';
    ctx.beginPath();
    ctx.arc(66, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,75,50,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(66, y, 12.5, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
  }
}

/** The class notes on each page. */
export function drawNotes(pencil: Pencil, page: number): void {
  const left = MARGIN_X + 24;
  if (page === 0) {
    pencil.write('Physics, ch. 1: Gravity', left, 104, 46, 0.85, -0.01);
    pencil.write('run:  A / D  or  arrow keys', left, 274, 34, 0.7);
    pencil.write('jump:  Space  (hold it to go higher)', left, 314, 34, 0.7);
    pencil.write('drop through a ruler:  S  or  down', left, 354, 34, 0.7);
  } else if (page === 1) {
    pencil.write('ch. 2: Projectile motion', left, 104, 46, 0.85, -0.01);
    drawThrow(pencil, left + 20, 360);
  } else if (page === 2) {
    pencil.write('ch. 3: Free fall', left, 104, 46, 0.85, -0.01);
    pencil.write('v = g t', left + 480, 234, 40, 0.6);
    pencil.write('h = ½ g t²', left + 480, 274, 40, 0.6);
  }
}

/** Textbook sketch of a ball flying in an arc. */
function drawThrow(pencil: Pencil, x: number, y: number): void {
  const light = { width: 1.6, dark: 0.55 };
  arrow(pencil, { x, y }, { x: x + 330, y }, light);
  arrow(pencil, { x, y }, { x, y: y - 170 }, light);
  for (let i = 0; i < 14; i++) {
    const at = (t: number): Pt => ({ x: x + 290 * t, y: y - 4 * 140 * t * (1 - t) });
    pencil.stroke([at(i / 14), at((i + 0.6) / 14)], light);
  }
  arrow(pencil, { x: x + 145, y: y - 140 }, { x: x + 145, y: y - 80 }, light);
  pencil.write('g', x + 156, y - 92, 32, 0.6);
  pencil.write('x', x + 336, y + 10, 30, 0.6);
  pencil.write('y', x - 6, y - 182, 30, 0.6);
}

function arrow(pencil: Pencil, a: Pt, b: Pt, options: { width: number; dark: number }): void {
  pencil.stroke([a, b], options);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  for (const side of [2.6, -2.6]) {
    pencil.stroke([b, { x: b.x + Math.cos(angle + side) * 11, y: b.y + Math.sin(angle + side) * 11 }], options);
  }
}
