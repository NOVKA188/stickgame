import { COLORS, PAGE_COLS, TILE } from './config';
import { Pencil } from './pencil';
import { WORLD_H } from './level';
import { colorOf, type WordType } from './words';

export const PAGE_W = PAGE_COLS * TILE;

export interface PaperOptions {
  width: number;
  height: number;
  lineGap: number;
  firstLine: number;
  marginX: number;
  holes: { x: number; ys: number[]; radius: number };
}

const LEVEL_PAPER: PaperOptions = {
  width: PAGE_W,
  height: WORLD_H,
  lineGap: TILE,
  firstLine: 3 * TILE,
  marginX: 3 * TILE,
  holes: { x: 66, ys: [4.5 * TILE, WORLD_H / 2, WORLD_H - 4.5 * TILE], radius: 13 },
};

/** Blank notebook page: ruled lines, red margin, punched holes and the fold. */
export function drawPaper(ctx: CanvasRenderingContext2D, rnd: () => number, options = LEVEL_PAPER): void {
  const { width, height, holes } = options;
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

  for (const y of holes.ys) {
    ctx.fillStyle = COLORS.desk;
    ctx.beginPath();
    ctx.arc(holes.x, y, holes.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,75,50,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(holes.x, y, holes.radius - 0.5, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
  }
}

/** The class notes on each page of the level. They sit on the ruled lines, near what they are about. */
export function drawNotes(pencil: Pencil, page: number): void {
  const line = (row: number) => row * TILE - 7;
  const term = (type: WordType, rest: string, x: number, row: number) => {
    const end = pencil.mark(type, x, line(row), 30, colorOf(type));
    pencil.write(rest, end + 8, line(row), 30);
  };

  if (page === 0) {
    pencil.write('Lesson 1: nouns & adjectives', 144, line(14), 36);
    term('noun', '= a thing you can hold', 144, 15);
    pencil.write('run  A D     jump  Space (hold = higher)', 144, line(16), 28);
    pencil.write('press B to use the words you find', 144, line(17), 28);
    term('adjective', 'changes the noun', 966, 15);
  } else if (page === 1) {
    pencil.write('Lesson 2: verbs', 144, line(12), 40);
    term('verb', '= something you do', 144, 14);
  } else if (page === 2) {
    pencil.write('Lesson 3: adverbs', 144, line(10), 40);
    term('adverb', 'changes the verb', 144, 12);
  }
}
