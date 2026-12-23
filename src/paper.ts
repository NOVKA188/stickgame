import { COLORS, PAGE_COLS, TILE } from './config';
import { WORLD_H } from './level';
import type { PaperKind } from './levels';
import type { Pencil } from './pencil';

export const PAGE_W = PAGE_COLS * TILE;

export interface PaperOptions {
  width: number;
  height: number;
  lineGap: number;
  firstLine: number;
  marginX: number;
  kind?: PaperKind;
}

export const LEVEL_PAPER: PaperOptions = {
  width: PAGE_W,
  height: WORLD_H,
  lineGap: TILE,
  firstLine: 3 * TILE,
  marginX: 3 * TILE,
};

/** The lines that are printed on this kind of paper. `gap` is how far apart two lines are, `first` is the first one. */
function drawLines(ctx: CanvasRenderingContext2D, kind: PaperKind, left: number, width: number, height: number, gap: number, first: number): void {
  ctx.fillStyle = COLORS.ruledLine;
  if (kind === 'ruled') for (let y = first; y < height; y += gap) ctx.fillRect(left, y - 0.6, width, 1.2);
  if (kind === 'squared') {
    ctx.globalAlpha = 0.55;
    for (let y = gap / 2; y < height; y += gap / 2) ctx.fillRect(left, y - 0.5, width, 1);
    for (let x = gap / 2; x < width; x += gap / 2) ctx.fillRect(left + x - 0.5, 0, 1, height);
    ctx.globalAlpha = 1;
  }
  // Five lines close together, for music.
  if (kind === 'music') {
    ctx.fillStyle = COLORS.stave;
    for (let y = gap; y < height; y += gap * 3) for (let i = 0; i < 5; i++) ctx.fillRect(left, y + (i * gap) / 4 - 0.5, width, 1);
  }
}

/** Blank notebook page: its lines, the red margin and the fold. */
export function drawPaper(ctx: CanvasRenderingContext2D, rnd: () => number, options = LEVEL_PAPER): void {
  const { width, height } = options;
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, width, height);

  // Paper fibres.
  for (let i = 0; i < (width * height) / 250; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(120,100,70,0.05)' : 'rgba(255,255,255,0.35)';
    ctx.fillRect(rnd() * width, rnd() * height, 1 + rnd() * 3, 1);
  }

  const { kind = 'ruled' } = options;
  drawLines(ctx, kind, 0, width, height, options.lineGap, options.firstLine);
  if (kind === 'sketch') {
    // Thick drawing paper: rough, and smudged by a hand that lay on it.
    for (let i = 0; i < (width * height) / 90; i++) {
      ctx.fillStyle = rnd() < 0.6 ? 'rgba(110,95,70,0.07)' : 'rgba(255,255,255,0.5)';
      ctx.fillRect(rnd() * width, rnd() * height, 1.5, 1.5);
    }
    for (let i = 0; i < (width * height) / 90000; i++) {
      const [x, y, r] = [rnd() * width, rnd() * height, 50 + rnd() * 70];
      const smudge = ctx.createRadialGradient(x, y, 0, x, y, r);
      smudge.addColorStop(0, 'rgba(60,60,70,0.055)');
      smudge.addColorStop(1, 'rgba(60,60,70,0)');
      ctx.fillStyle = smudge;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (kind !== 'music') {
    ctx.fillStyle = COLORS.marginLine;
    ctx.fillRect(options.marginX - 0.8, 0, 1.6, height);
  }

  // Shadow where the page bends into the binding, on both sides.
  for (const [from, to] of [[0, 46], [width, width - 30]]) {
    const shade = ctx.createLinearGradient(from, 0, to, 0);
    shade.addColorStop(0, 'rgba(90,75,50,0.26)');
    shade.addColorStop(0.35, 'rgba(90,75,50,0.09)');
    shade.addColorStop(1, 'rgba(90,75,50,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(Math.min(from, to), 0, Math.abs(to - from), height);
  }
}

/** The top right corner is folded over and shows the next page: walking on turns it. */
export function drawCurl(pencil: Pencil, ctx: CanvasRenderingContext2D, next: PaperKind): void {
  const size = 140;
  const left = PAGE_W - size;
  const triangle = (x: number, y: number) => {
    ctx.beginPath();
    ctx.moveTo(left, 0);
    ctx.lineTo(PAGE_W, size);
    ctx.lineTo(x, y);
    ctx.closePath();
  };
  // Under the fold.
  ctx.save();
  triangle(PAGE_W, 0);
  ctx.clip();
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(left, 0, size, size);
  drawLines(ctx, next, left, size, size, TILE, TILE);
  ctx.restore();
  // The fold itself, a bit darker, with a soft shadow.
  const tip = { x: left + 16, y: size - 20 };
  ctx.save();
  ctx.shadowColor = 'rgba(40,30,15,0.4)';
  ctx.shadowBlur = 12;
  triangle(tip.x, tip.y);
  ctx.fillStyle = '#efe7d3';
  ctx.fill();
  ctx.restore();
  const line = { width: 2.2, dark: 0.95 };
  pencil.sketchLine({ x: left, y: 0 }, { x: PAGE_W, y: size }, line);
  pencil.sketchLine({ x: left, y: 0 }, tip, line);
  pencil.sketchLine(tip, { x: PAGE_W, y: size }, line);
}
