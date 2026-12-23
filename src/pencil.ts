import { COLORS } from './config';

export interface Pt {
  x: number;
  y: number;
}

export interface StrokeOptions {
  width?: number;
  /** 0 = barely touching the paper, 1 = pressing normally, above 1 = solid black lines. */
  dark?: number;
  /** How far the hand drifts off the ideal line, in pixels. */
  wobble?: number;
  /** Ease the pressure in and out at both ends. */
  taper?: boolean;
  /** Extra pressure multiplier by position. */
  fade?: (x: number, y: number) => number;
}

/** Small seeded random generator, so the same seed always draws the same line. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paper tooth: the same spot on the paper always takes the same amount of graphite. */
function tooth(x: number, y: number): number {
  let h = Math.imul(Math.floor(x * 1.1), 374761393) + Math.imul(Math.floor(y * 1.1), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Draws on a 2D canvas with something that looks like a graphite pencil. */
export class Pencil {
  constructor(
    private ctx: CanvasRenderingContext2D,
    private rnd: () => number,
  ) {}

  /** One stroke along a list of points. */
  stroke(points: Pt[], options: StrokeOptions = {}): void {
    const { width = 2, dark = 0.8, wobble = 1, taper = true, fade } = options;
    const { ctx, rnd } = this;

    let total = 0;
    for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
    if (total < 0.5) return;

    // Two slow waves with random phase make the line drift like a hand does.
    const waveA = 45 + rnd() * 50;
    const waveB = 17 + rnd() * 14;
    const phaseA = rnd() * 6.28;
    const phaseB = rnd() * 6.28;
    const specks = Math.max(2, Math.round(width * 1.5));
    const taperLength = Math.min(9, total * 0.3);

    ctx.fillStyle = `rgb(${COLORS.pencil})`;
    let travelled = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const length = dist(a, b);
      if (length === 0) continue;
      const ux = (b.x - a.x) / length;
      const uy = (b.y - a.y) / length;

      for (let s = 0; s < length; s += 0.6) {
        const d = travelled + s;
        const drift =
          wobble * (Math.sin((d / waveA) * 6.28 + phaseA) * 0.7 + Math.sin((d / waveB) * 6.28 + phaseB) * 0.3);
        const cx = a.x + ux * s - uy * drift;
        const cy = a.y + uy * s + ux * drift;

        let pressure = dark * (0.88 + 0.12 * Math.sin(d / 13 + phaseA));
        if (taper) pressure *= 0.35 + 0.65 * Math.min(1, d / taperLength, (total - d) / taperLength);
        if (fade) pressure *= fade(cx, cy);

        for (let k = 0; k < specks; k++) {
          const across = (rnd() + rnd() - 1) * width * 0.62;
          const x = cx - uy * across + (rnd() - 0.5) * 0.7;
          const y = cy + ux * across + (rnd() - 0.5) * 0.7;
          const alpha = pressure * (0.75 - 0.6 * tooth(x, y));
          if (alpha <= 0.02) continue;
          const size = 0.6 + rnd() * 0.6;
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
      travelled += length;
    }
    ctx.globalAlpha = 1;
  }

  /** A straight line gone over twice, with ends that overshoot a little. */
  sketchLine(a: Pt, b: Pt, options: StrokeOptions = {}): void {
    const length = dist(a, b) || 1;
    const ux = (b.x - a.x) / length;
    const uy = (b.y - a.y) / length;
    for (let pass = 0; pass < 2; pass++) {
      const before = 1 + this.rnd() * 4;
      const after = 1 + this.rnd() * 4;
      const shift = (this.rnd() - 0.5) * 1.8;
      this.stroke(
        [
          { x: a.x - ux * before - uy * shift, y: a.y - uy * before + ux * shift },
          { x: b.x + ux * after - uy * shift, y: b.y + uy * after + ux * shift },
        ],
        { ...options, dark: (options.dark ?? 0.8) * (pass === 0 ? 1 : 0.65) },
      );
    }
  }

  /** A circle drawn the way people draw them: a bit more than one turn, not quite closing. */
  loop(cx: number, cy: number, radius: number, options: StrokeOptions = {}): void {
    const start = -2 + this.rnd() * 0.8;
    const turns = 1.15 + this.rnd() * 0.25;
    const squash = 0.95 + this.rnd() * 0.1;
    const points: Pt[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const angle = start + t * turns * Math.PI * 2;
      const r = radius + (t - 0.5) * 1.6;
      points.push({ x: cx + Math.cos(angle) * r * squash, y: cy + (Math.sin(angle) * r) / squash });
    }
    this.stroke(points, { wobble: 0.6, ...options });
  }

  /** Covers the ruled lines, so a drawn object looks like it sits on top of them. */
  fillPaper(x: number, y: number, width: number, height: number): void {
    this.ctx.fillStyle = COLORS.paper;
    this.ctx.fillRect(x, y, width, height);
  }

  /** Handwriting, rubbed by the paper tooth so it matches the drawn lines. */
  write(text: string, x: number, y: number, size: number, dark = 0.8, tilt = 0): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.font = `600 ${size}px Caveat`;
    const width = ctx.measureText(text).width;
    ctx.fillStyle = `rgba(${COLORS.pencil},${dark})`;
    ctx.fillText(text, 0, 0);
    // Flecks of bare paper inside the letters.
    ctx.fillStyle = COLORS.paper;
    const flecks = width * size * 0.09;
    for (let i = 0; i < flecks; i++) {
      ctx.globalAlpha = 0.25 + this.rnd() * 0.4;
      ctx.fillRect(this.rnd() * width, -size * 0.75 + this.rnd() * size, 0.9, 0.9);
    }
    ctx.restore();
  }
}

/** Smooth curve through all the given points. */
export function curve(points: Pt[], perSegment = 8): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < perSegment; k++) {
      const t = k / perSegment;
      out.push({ x: catmull(p0.x, p1.x, p2.x, p3.x, t), y: catmull(p0.y, p1.y, p2.y, p3.y, t) });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}
