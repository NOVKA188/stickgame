import { COLORS, PAGE_COLS, TILE } from './config';
import { WORLD_H } from './level';

export const PAGE_W = PAGE_COLS * TILE;

export interface PaperOptions {
  width: number;
  height: number;
  lineGap: number;
  firstLine: number;
  marginX: number;
}

const LEVEL_PAPER: PaperOptions = {
  width: PAGE_W,
  height: WORLD_H,
  lineGap: TILE,
  firstLine: 3 * TILE,
  marginX: 3 * TILE,
};

/** Blank notebook page: ruled lines, red margin and the fold. */
export function drawPaper(ctx: CanvasRenderingContext2D, rnd: () => number, options = LEVEL_PAPER): void {
  const { width, height } = options;
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, width, height);

  // Paper fibres.
  for (let i = 0; i < (width * height) / 250; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(120,100,70,0.05)' : 'rgba(255,255,255,0.35)';
    ctx.fillRect(rnd() * width, rnd() * height, 1 + rnd() * 3, 1);
  }

  ctx.fillStyle = COLORS.ruledLine;
  for (let y = options.firstLine; y < height; y += options.lineGap) ctx.fillRect(0, y - 0.6, width, 1.2);
  ctx.fillStyle = COLORS.marginLine;
  ctx.fillRect(options.marginX - 0.8, 0, 1.6, height);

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
