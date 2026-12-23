import { PAGE_COLS, TILE } from './config';
import { airAt, isBlock, isSurface, letterAt, level, ROWS } from './level';
import { curve, type Pencil, type Pt } from './pencil';

const HATCH_GAP = 13;

/** Cracked blocks are not part of the page, they are drawn on top of it (see Crack.ts). */
const solid = (col: number, row: number) => isBlock(letterAt(col, row));
const outside = (col: number, row: number) => col < 0 || col >= level.cols || row < 0 || row >= ROWS;
/** Blocks run on past the edge of the page, so there is no open side (and no outline) there. */
const open = (col: number, row: number) => !solid(col, row) && !outside(col, row);

/** Draws every platform that touches the given page, in page coordinates. */
export function drawTerrain(pencil: Pencil, ctx: CanvasRenderingContext2D, page: number): void {
  const first = page * PAGE_COLS;
  const shift = (p: Pt): Pt => ({ x: p.x - first * TILE, y: p.y });
  // Neighbouring pages draw the same tiles again, so start one column early and end one late.
  const from = first - 1;
  const to = first + PAGE_COLS + 1;

  const ink = runsOf('i', from, to).map((run) => ({ ...shift({ x: run.from, y: run.top }), length: run.to - run.from, surface: isSurface(run.from / TILE, run.top / TILE) }));
  drawInk(pencil, ctx, ink, first * TILE);
  hatch(pencil, from, to, shift);
  for (const [a, b] of outlines(from, to)) pencil.sketchLine(shift(a), shift(b), { width: 2.6, dark: 0.95 });
  for (const [a, b] of rulers(from, to)) drawRuler(pencil, shift(a), shift(b));
  for (const letter of ['w', 'e', 'g'] as const) {
    for (const run of runsOf(letter, from, to, true)) {
      const start = shift({ x: run.from, y: run.top });
      ({ w: drawWhiteOut, e: drawRubber, g: drawGoo })[letter](pencil, ctx, start, run.to - run.from);
    }
  }
  for (const run of runsOf('^', from, to)) {
    for (let x = run.from; x < run.to; x += TILE / 2) drawTip(pencil, shift({ x: x + TILE / 4, y: run.top + TILE }));
  }
  for (const run of runsOf('u', from, to)) {
    for (let x = run.from; x < run.to; x += TILE) if ((x / TILE + run.top / TILE) % 3 === 0) drawBreeze(pencil, shift({ x: x + TILE / 2, y: run.top + TILE }));
  }
}

interface Run {
  from: number;
  to: number;
  top: number;
}

/** Neighbouring tiles of one kind, row by row, in world pixels. `tops` leaves out what lies under another block. */
function runsOf(letter: string, from: number, to: number, tops = false): Run[] {
  const runs: Run[] = [];
  const at = letter === 'i' || letter === 'u' ? airAt : letterAt;
  const here = (col: number, row: number) => at(col, row) === letter && !(tops && solid(col, row - 1));
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < level.cols; col++) {
      if (!here(col, row) || here(col - 1, row)) continue;
      let end = col;
      while (here(end, row)) end++;
      if (end > from && col < to) runs.push({ from: col * TILE, to: end * TILE, top: row * TILE });
    }
  }
  return runs;
}

/** A thick layer on top of a block, that runs down its front here and there. */
function drawLayer(pencil: Pencil, ctx: CanvasRenderingContext2D, { x, y }: Pt, length: number, color: string, thick: number, drips: number[]): Pt[] {
  const edge: Pt[] = [{ x: x + length + 1, y: y + 1 }, { x: x + length + 1, y: y + thick * 0.8 }];
  for (let at = length - 14, i = 0; at > 8; at -= 20, i++) edge.push({ x: x + at, y: y + thick + drips[(i + Math.round(length / TILE)) % drips.length] });
  edge.push({ x: x - 1, y: y + thick * 0.8 }, { x: x - 1, y: y + 1 });
  // The curve swings out a little at the ends, but the layer never sticks out over its block.
  const lower = curve(edge, 5).map((p) => ({ x: Math.min(x + length + 1.5, Math.max(x - 1.5, p.x)), y: p.y }));
  const top = [{ x: x - 1, y: y + 1 }, { x: x + 5, y: y - 3 }, { x: x + length / 2, y: y - 3.5 }, { x: x + length - 5, y: y - 3 }, { x: x + length + 1, y: y + 1 }];
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const point of [...top, ...lower]) ctx.lineTo(point.x, point.y);
  ctx.closePath();
  ctx.fill();
  pencil.stroke(lower, { width: 2, dark: 0.85, wobble: 0.3 });
  pencil.stroke(top, { width: 2.6, dark: 1, wobble: 0.3, taper: false });
  return lower;
}

/** White-out: smooth, white and slippery. */
function drawWhiteOut(pencil: Pencil, ctx: CanvasRenderingContext2D, start: Pt, length: number): void {
  drawLayer(pencil, ctx, start, length, '#ffffff', 11, [0, 3, 14, 4, 1, 9, 2]);
  // It shines.
  for (let x = 22; x < length - 14; x += 66) {
    for (const [dx, long] of [[0, 15], [8, 9]]) pencil.stroke([{ x: start.x + x + dx + long * 0.5, y: start.y + 1 }, { x: start.x + x + dx, y: start.y + 1 + long * 0.6 }], { width: 1.5, dark: 0.6, wobble: 0.1 });
  }
}

/** Glue: bubbles in it, and threads that hang down. */
function drawGoo(pencil: Pencil, ctx: CanvasRenderingContext2D, start: Pt, length: number): void {
  drawLayer(pencil, ctx, start, length, '#efe6cc', 9, [2, 20, 5, 0, 12, 27, 4, 1]);
  for (let x = 14; x < length - 8; x += 31) {
    pencil.loop(start.x + x, start.y + 6 + (x % 3), 2.5 + (x % 2), { width: 1.5, dark: 0.9 });
    pencil.stroke(curve([{ x: start.x + x + 12, y: start.y - 3 }, { x: start.x + x + 15, y: start.y - 9 }, { x: start.x + x + 19, y: start.y - 3 }], 4), { width: 1.8, dark: 0.9, wobble: 0.2 });
  }
}

/** Rubber: soft, round and springy. */
function drawRubber(pencil: Pencil, ctx: CanvasRenderingContext2D, { x, y }: Pt, length: number): void {
  const deep = 30;
  const outline = curve([{ x: x + 1, y: y + deep }, { x: x + 1, y: y + 6 }, { x: x + 9, y: y - 3 }, { x: x + length / 2, y: y - 6 }, { x: x + length - 9, y: y - 3 }, { x: x + length - 1, y: y + 6 }, { x: x + length - 1, y: y + deep }], 7);
  ctx.fillStyle = '#e9e2d6';
  ctx.beginPath();
  for (const point of outline) ctx.lineTo(point.x, point.y);
  ctx.closePath();
  ctx.fill();
  pencil.stroke(outline, { width: 3, dark: 1.1, wobble: 0.3, taper: false });
  pencil.stroke([{ x: x + 1, y: y + deep }, { x: x + length - 1, y: y + deep }], { width: 2.2, dark: 0.9, wobble: 0.5 });
  // A spring inside.
  const coil: Pt[] = [];
  for (let at = 9; at <= length - 9; at += 8) coil.push({ x: x + at, y: y + (coil.length % 2 ? 7 : 23) });
  pencil.stroke(coil, { width: 1.9, dark: 0.95, wobble: 0.3, taper: false });
}

/** A sharp pencil that sticks out of the ground. */
function drawTip(pencil: Pencil, { x, y }: Pt): void {
  const line = { width: 2, dark: 1.2, wobble: 0.2, taper: false };
  const cone = [{ x: x - 8.5, y: y - 7 }, { x, y: y - 33 }, { x: x + 8.5, y: y - 7 }];
  pencil.fillShape([{ x: x - 8.5, y }, ...cone, { x: x + 8.5, y }]);
  pencil.stroke([{ x: x - 8.5, y }, ...cone, { x: x + 8.5, y }], line);
  // The paint ends in little bows, and the lead is dark.
  pencil.stroke(curve([{ x: x - 8.5, y: y - 7 }, { x: x - 5, y: y - 11 }, { x: x - 2.5, y: y - 6 }, { x, y: y - 11 }, { x: x + 2.5, y: y - 6 }, { x: x + 5, y: y - 11 }, { x: x + 8.5, y: y - 7 }], 4), { ...line, width: 1.5 });
  for (let k = 0; k < 5; k++) pencil.stroke([{ x: x - k * 0.75, y: y - 33 + k * 2.3 }, { x: x + k * 0.75, y: y - 33 + k * 2.3 }], { width: 2.4, dark: 1.8, wobble: 0, taper: false });
}

/** Pools of ink. They are drawn in one go, so there are no seams between the rows. */
function drawInk(pencil: Pencil, ctx: CanvasRenderingContext2D, runs: { x: number; y: number; length: number; surface: boolean }[], shiftX: number): void {
  if (runs.length === 0) return;
  ctx.save();
  ctx.beginPath();
  for (const { x, y, length, surface } of runs) ctx.rect(x, y + (surface ? 9 : 0), length, TILE - (surface ? 9 : 0));
  ctx.clip();
  const [left, right] = [Math.min(...runs.map(({ x }) => x)), Math.max(...runs.map(({ x, length }) => x + length))];
  ctx.fillStyle = 'rgba(40,46,78,0.3)';
  ctx.fillRect(left, 0, right - left, ROWS * TILE);
  // Soft clouds, at the same places on both sides of a fold.
  for (let i = Math.floor((left + shiftX) / 70) - 2; i * 70 < right + shiftX + 140; i++) {
    for (let j = 0; j < 14; j++) {
      const [x, y, r] = [i * 70 + ((i * 31 + j * 47) % 60) - shiftX, j * 75 + ((i * 53 + j * 29) % 70), 60 + ((i * 17 + j * 23) % 50)];
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
      cloud.addColorStop(0, 'rgba(30,34,64,0.13)');
      cloud.addColorStop(1, 'rgba(30,34,64,0)');
      ctx.fillStyle = cloud;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  ctx.restore();
  for (const { x, y, length, surface } of runs) {
    if (surface) continue;
    for (let at = (y * 7) % 130; at < length - 46; at += 150) {
      pencil.stroke(Array.from({ length: 6 }, (_, i) => ({ x: x + at + i * 8, y: y + 20 + Math.sin(i * 1.05) * 2.4 })), { width: 1.6, dark: 0.35, wobble: 0.4 });
    }
  }
}

/** Air that goes up. */
function drawBreeze(pencil: Pencil, { x, y }: Pt): void {
  pencil.stroke(curve([{ x: x - 4, y: y + 6 }, { x: x + 5, y: y - 12 }, { x: x - 3, y: y - 30 }, { x: x + 4, y: y - 48 }, { x: x + 12, y: y - 52 }, { x: x + 14, y: y - 44 }, { x: x + 8, y: y - 42 }], 6), { width: 1.7, dark: 0.5, wobble: 0.5 });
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
      if (letterAt(col, row) !== '-' || letterAt(col - 1, row) === '-') continue;
      let end = col;
      while (letterAt(end, row) === '-') end++;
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
