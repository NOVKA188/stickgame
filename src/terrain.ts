import { PAGE_COLS, TILE } from './config';
import { cellAt, letterAt, level, ROWS } from './level';
import type { Pencil, Pt } from './pencil';

const HATCH_GAP = 13;

/** Cracked blocks are not part of the page, they are drawn on top of it (see Crack.ts). */
const solid = (col: number, row: number) => letterAt(col, row) === '#';
const outside = (col: number, row: number) => col < 0 || col >= level.cols || row < 0 || row >= ROWS;
/** Blocks run on past the edge of the page, so there is no open side (and no outline) there. */
const open = (col: number, row: number) => !solid(col, row) && !outside(col, row);

/** Draws every platform that touches the given page, in page coordinates. */
export function drawTerrain(pencil: Pencil, page: number): void {
  const first = page * PAGE_COLS;
  const shift = (p: Pt): Pt => ({ x: p.x - first * TILE, y: p.y });
  // Neighbouring pages draw the same tiles again, so start one column early and end one late.
  const from = first - 1;
  const to = first + PAGE_COLS + 1;

  hatch(pencil, from, to, shift);
  for (const [a, b] of outlines(from, to)) pencil.sketchLine(shift(a), shift(b), { width: 2.6, dark: 0.95 });
  for (const [a, b] of rulers(from, to)) drawRuler(pencil, shift(a), shift(b));
}

/** Edges between solid tiles and empty paper, joined into long lines. */
function outlines(from: number, to: number): [Pt, Pt][] {
  const lines: [Pt, Pt][] = [];
  const scan = (outer: number, start: number, end: number, isEdge: (i: number) => boolean, vertical: boolean) => {
    let begin = -1;
    for (let i = start; i <= end; i++) {
      const edge = i < end && isEdge(i);
      if (edge && begin < 0) begin = i;
      if (!edge && begin >= 0) {
        lines.push(
          vertical
            ? [{ x: outer * TILE, y: begin * TILE }, { x: outer * TILE, y: i * TILE }]
            : [{ x: begin * TILE, y: outer * TILE }, { x: i * TILE, y: outer * TILE }],
        );
        begin = -1;
      }
    }
  };
  // Top and bottom sides are separate scans, so two blocks touching at a corner do not merge.
  for (let row = 0; row <= ROWS; row++) {
    scan(row, from, to, (c) => solid(c, row) && open(c, row - 1), false);
    scan(row, from, to, (c) => open(c, row) && solid(c, row - 1), false);
  }
  for (let col = from; col <= to; col++) {
    scan(col, 0, ROWS, (r) => solid(col, r) && open(col - 1, r), true);
    scan(col, 0, ROWS, (r) => open(col, r) && solid(col - 1, r), true);
  }
  return lines;
}

/** Diagonal shading inside solid blocks, dark at the surface and fading deeper in. */
function hatch(pencil: Pencil, from: number, to: number, shift: (p: Pt) => Pt): void {
  const left = from * TILE;
  const right = to * TILE;
  const bottom = ROWS * TILE;
  const inside = (x: number, y: number) => solid(Math.floor(x / TILE), Math.floor(y / TILE));
  const offset = left - shift({ x: left, y: 0 }).x;
  const fade = (x: number, y: number) => depthFade(x + offset, y);

  // Lines run down-left: x + y stays constant along each of them.
  const firstLine = Math.ceil(left / HATCH_GAP) * HATCH_GAP;
  for (let sum = firstLine; sum < right + bottom; sum += HATCH_GAP) {
    let begin: Pt | null = null;
    for (let y = 0; y <= bottom; y += 2) {
      const x = sum - y;
      const here = y < bottom && x >= left && x < right && inside(x, y);
      if (here && !begin) begin = { x, y };
      if (!here && begin) {
        pencil.stroke([shift(begin), shift({ x: x + 2, y: y - 2 })], { width: 1.5, dark: 0.5, wobble: 1.6, fade });
        begin = null;
      }
    }
  }
}

/** 1 next to an open edge, falling to a faint tone a couple of tiles in. */
function depthFade(x: number, y: number): number {
  const col = Math.floor(x / TILE);
  const row = Math.floor(y / TILE);
  let nearest = 2 * TILE;
  for (let r = row - 2; r <= row + 2; r++) {
    for (let c = col - 2; c <= col + 2; c++) {
      if (!open(c, r)) continue;
      const dx = Math.max(c * TILE - x, 0, x - (c + 1) * TILE);
      const dy = Math.max(r * TILE - y, 0, y - (r + 1) * TILE);
      nearest = Math.min(nearest, Math.hypot(dx, dy));
    }
  }
  return 1 - 0.72 * (nearest / (2 * TILE));
}

function rulers(from: number, to: number): [Pt, Pt][] {
  const out: [Pt, Pt][] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < level.cols; col++) {
      if (cellAt(col, row) !== '-' || cellAt(col - 1, row) === '-') continue;
      let end = col;
      while (cellAt(end, row) === '-') end++;
      if (end > from && col < to) out.push([{ x: col * TILE, y: row * TILE }, { x: end * TILE, y: row * TILE }]);
    }
  }
  return out;
}

/** A thin platform, drawn as a school ruler with its tick marks. */
function drawRuler(pencil: Pencil, a: Pt, b: Pt): void {
  const height = 17;
  pencil.fillPaper(a.x, a.y, b.x - a.x, height);
  pencil.sketchLine(a, b, { width: 2.6, dark: 0.95 });
  pencil.sketchLine({ x: a.x, y: a.y + height }, { x: b.x, y: b.y + height }, { width: 1.8, dark: 0.7 });
  pencil.sketchLine(a, { x: a.x, y: a.y + height }, { width: 2, dark: 0.8 });
  pencil.sketchLine(b, { x: b.x, y: b.y + height }, { width: 2, dark: 0.8 });
  for (let x = a.x + 8, i = 1; x < b.x - 4; x += 8, i++) {
    const length = i % 5 === 0 ? 10 : 5;
    pencil.stroke([{ x, y: a.y + 1 }, { x, y: a.y + 1 + length }], { width: 1.2, dark: 0.7, wobble: 0.4, taper: false });
  }
}
