import { COLORS, PENCIL_DARKNESS, RES } from './config';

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
    const { width = 2, wobble = 1, taper = true, fade } = options;
    const dark = (options.dark ?? 0.8) * PENCIL_DARKNESS;
    const { ctx, rnd } = this;

    let total = 0;
    for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
    if (total < 0.5) return;

    // Two slow waves with random phase make the line drift like a hand does.
    const waveA = 45 + rnd() * 50;
    const waveB = 17 + rnd() * 14;
    const phaseA = rnd() * 6.28;
    const phaseB = rnd() * 6.28;
    const specks = Math.max(2, Math.round(width * 1.7));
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
          const alpha = pressure * (0.8 - 0.55 * tooth(x, y));
          if (alpha <= 0.02) continue;
          const size = 0.55 + rnd() * 0.55;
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

  fillShape(points: Pt[]): void {
    this.ctx.fillStyle = COLORS.paper;
    this.ctx.beginPath();
    points.forEach((p) => this.ctx.lineTo(p.x, p.y));
    this.ctx.fill();
  }

  /** Covers the ruled lines, so a drawn object looks like it sits on top of them. */
  fillPaper(x: number, y: number, width: number, height: number): void {
    this.ctx.fillStyle = COLORS.paper;
    this.ctx.fillRect(x, y, width, height);
  }

  /** An uneven oval around something, the way you circle an answer. */
  circleAround(x: number, y: number, width: number, height: number, options: StrokeOptions = {}): void {
    const start = -2.6;
    const points: Pt[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const angle = start + t * Math.PI * 2.25;
      const grow = 0.96 + t * 0.07;
      points.push({
        x: x + width / 2 + (Math.cos(angle) * width * grow) / 2,
        y: y + height / 2 + (Math.sin(angle) * height * grow) / 2,
      });
    }
    this.stroke(points, { width: 2, dark: 0.8, wobble: 1.2, ...options });
  }

  /** A box with corners that do not quite meet. */
  box(x: number, y: number, width: number, height: number, options: StrokeOptions = {}): void {
    const right = x + width;
    const bottom = y + height;
    this.sketchLine({ x, y }, { x: right, y }, options);
    this.sketchLine({ x: right, y }, { x: right, y: bottom }, options);
    this.sketchLine({ x: right, y: bottom }, { x, y: bottom }, options);
    this.sketchLine({ x, y: bottom }, { x, y }, options);
  }

  arrow(points: Pt[], options: StrokeOptions = {}): void {
    this.stroke(points, options);
    const tip = points[points.length - 1];
    const from = points[points.length - 2];
    const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
    for (const side of [2.6, -2.6]) {
      this.stroke([tip, { x: tip.x + Math.cos(angle + side) * 9, y: tip.y + Math.sin(angle + side) * 9 }], options);
    }
  }

  /** One swipe of a highlighter pen. */
  highlight(x: number, y: number, width: number, height: number, color: string): void {
    const { ctx, rnd } = this;
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + rnd() * 4, y + rnd() * 3);
    ctx.lineTo(x + width - rnd() * 3, y - rnd() * 2);
    ctx.lineTo(x + width + rnd() * 3, y + height - rnd() * 3);
    ctx.lineTo(x - rnd() * 3, y + height + rnd() * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Handwriting. `y` is the line the letters stand on. */
  write(text: string, x: number, y: number, size: number, options: { dark?: number; tilt?: number; align?: 'left' | 'center' } = {}): void {
    const { ctx, rnd } = this;
    const { dark = 0.95, tilt = 0, align = 'left' } = options;
    const width = textWidth(text, size);

    // Written on a scrap first, so the bare flecks of paper only end up inside the letters.
    const pad = size * 0.4;
    const scrap = document.createElement('canvas');
    scrap.width = Math.ceil((width + pad * 2) * RES);
    scrap.height = Math.ceil(size * 1.7 * RES);
    const s = scrap.getContext('2d')!;
    s.scale(RES, RES);
    s.font = font(size);
    s.fillStyle = `rgba(${COLORS.pencil},${dark})`;
    s.fillText(text, pad, size * 1.1);
    s.globalCompositeOperation = 'destination-out';
    const flecks = width * size * 0.1;
    for (let i = 0; i < flecks; i++) {
      s.globalAlpha = 0.15 + rnd() * 0.35;
      s.fillRect(pad + rnd() * width, size * 0.2 + rnd() * size * 1.2, 0.8, 0.8);
    }

    ctx.save();
    ctx.translate(align === 'center' ? x - width / 2 : x, y);
    ctx.rotate(tilt);
    ctx.drawImage(scrap, -pad, -size * 1.1, scrap.width / RES, scrap.height / RES);
    ctx.restore();
  }

  /** Handwriting with a highlighter swipe behind it. Returns where the swipe ends. */
  mark(text: string, x: number, y: number, size: number, color: string): number {
    const width = textWidth(text, size);
    this.highlight(x - size * 0.2, y - size * 0.74, width + size * 0.4, size * 0.98, color);
    this.write(text, x, y, size);
    return x + width + size * 0.2;
  }

  /** Big letters gone over many times until they are bold. Knows the letters in LETTERS only. */
  lettering(text: string, x: number, y: number, height: number, gap: number): void {
    for (const letter of text) {
      const { width: ratio, paths, round } = LETTERS[letter];
      const width = ratio * height;
      for (const path of paths) {
        const points = path.map(([px, py]) => ({ x: x + px * width, y: y + py * height }));
        const smooth = round ? curve(points, 10) : points;
        for (let pass = 0; pass < 8; pass++) {
          const dx = (this.rnd() - 0.5) * height * 0.13;
          const dy = (this.rnd() - 0.5) * height * 0.1;
          this.stroke(smooth.map((p) => ({ x: p.x + dx, y: p.y + dy })), { width: 2.6, dark: 0.85, wobble: 1.4 });
        }
      }
      x += width + gap;
    }
  }
}

export function letteringWidth(text: string, height: number, gap: number): number {
  return [...text].reduce((sum, letter) => sum + LETTERS[letter].width * height + gap, -gap);
}

interface Letter {
  width: number;
  round?: boolean;
  paths: [number, number][][];
}

/** The strokes of each big letter, in a box from 0 to 1. */
const LETTERS: Record<string, Letter> = {
  S: { width: 0.58, round: true, paths: [[[0.92, 0.14], [0.5, 0], [0.1, 0.22], [0.5, 0.5], [0.9, 0.77], [0.5, 1], [0.06, 0.86]]] },
  T: { width: 0.62, paths: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]] },
  I: { width: 0.16, paths: [[[0.5, 0], [0.5, 1]]] },
  C: { width: 0.62, round: true, paths: [[[0.94, 0.15], [0.52, 0], [0.05, 0.5], [0.52, 1], [0.94, 0.85]]] },
  K: { width: 0.6, paths: [[[0.08, 0], [0.08, 1]], [[0.9, 0], [0.08, 0.58]], [[0.36, 0.4], [0.94, 1]]] },
  G: { width: 0.66, round: true, paths: [[[0.92, 0.15], [0.52, 0], [0.05, 0.5], [0.52, 1], [0.93, 0.82]], [[0.93, 0.84], [0.93, 0.54], [0.56, 0.54]]] },
  A: { width: 0.68, paths: [[[0, 1], [0.5, 0], [1, 1]], [[0.2, 0.66], [0.8, 0.66]]] },
  M: { width: 0.78, paths: [[[0, 1], [0.08, 0], [0.5, 0.66], [0.92, 0], [1, 1]]] },
  E: { width: 0.52, paths: [[[0.95, 0], [0.06, 0], [0.06, 1], [0.95, 1]], [[0.06, 0.5], [0.78, 0.5]]] },
};

const font = (size: number) => `600 ${size}px Caveat`;
const ruler = document.createElement('canvas').getContext('2d')!;

export function textWidth(text: string, size: number): number {
  ruler.font = font(size);
  return ruler.measureText(text).width;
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
