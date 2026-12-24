/**
 * Every sound is made by code out of noise and simple tones: pencils that scratch, paper that rips, things that knock.
 * There are no sound files.
 */
const SAVE_KEY = 'stickgame.sound';
/** How loud everything is, from 0 to 1. */
const VOLUME = 0.5;

/** `at` and `time` are seconds, `from` and `to` are how high it sounds at the start and at the end. */
interface Sound {
  at?: number;
  time: number;
  from: number;
  to?: number;
  loud: number;
}
interface Noise extends Sound {
  /** How narrow the noise is: 0.5 is a rush, 8 is almost a whistle. */
  narrow?: number;
}
interface Tone extends Sound {
  wave?: OscillatorType;
}

/** Plays the parts of one sound. `pitch` makes it a bit different every time. */
export class Kit {
  private start: number;

  constructor(
    private ctx: BaseAudioContext,
    private out: AudioNode,
    private pitch: number,
  ) {
    this.start = ctx.currentTime + 0.005;
  }

  noise({ at = 0, time, from, to = from, loud, narrow = 1 }: Noise): void {
    const { ctx, pitch } = this;
    const begin = this.start + at;
    const source = ctx.createBufferSource();
    source.buffer = hiss(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = narrow;
    filter.frequency.setValueAtTime(from * pitch, begin);
    filter.frequency.exponentialRampToValueAtTime(to * pitch, begin + time);
    source.connect(filter).connect(this.fade(begin, time, loud * (2 + narrow)));
    source.start(begin, Math.random() * 0.5, time + 0.05);
  }

  tone({ at = 0, time, from, to = from, loud, wave = 'sine' }: Tone): void {
    const { ctx, pitch } = this;
    const begin = this.start + at;
    const source = ctx.createOscillator();
    source.type = wave;
    source.frequency.setValueAtTime(from * pitch, begin);
    source.frequency.exponentialRampToValueAtTime(to * pitch, begin + time);
    source.connect(this.fade(begin, time, loud));
    source.start(begin);
    source.stop(begin + time + 0.05);
  }

  /** Starts at once and dies away. */
  private fade(begin: number, time: number, loud: number): GainNode {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, begin);
    gain.gain.exponentialRampToValueAtTime(loud, begin + Math.min(0.006, time / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, begin + time);
    gain.connect(this.out);
    return gain;
  }
}

/** A second of noise, made once. */
const hisses = new WeakMap<BaseAudioContext, AudioBuffer>();
function hiss(ctx: BaseAudioContext): AudioBuffer {
  let buffer = hisses.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hisses.set(ctx, buffer);
  }
  return buffer;
}

export const SOUNDS = {
  /** A pencil line drawn fast through the air. */
  swing: (k) => k.noise({ time: 0.13, from: 1300, to: 3400, loud: 0.3, narrow: 0.9 }),
  heavySwing: (k) => k.noise({ time: 0.24, from: 420, to: 1500, loud: 0.42, narrow: 0.9 }),
  hit: (k) => {
    k.tone({ time: 0.09, from: 240, to: 90, loud: 0.5, wave: 'triangle' });
    k.noise({ time: 0.07, from: 2600, to: 900, loud: 0.5, narrow: 0.7 });
  },
  heavyHit: (k) => {
    k.tone({ time: 0.17, from: 170, to: 48, loud: 0.85, wave: 'triangle' });
    k.noise({ time: 0.12, from: 1700, to: 500, loud: 0.6, narrow: 0.6 });
  },
  /** It does not hurt: like knocking on a table. */
  knock: (k) => k.tone({ time: 0.06, from: 620, to: 420, loud: 0.3, wave: 'triangle' }),
  /** Crossed out with two strokes, then the paper rips. */
  kill: (k) => {
    k.tone({ time: 0.2, from: 200, to: 45, loud: 0.8, wave: 'triangle' });
    k.noise({ time: 0.07, from: 2200, to: 3600, loud: 0.5, narrow: 1.4 });
    k.noise({ at: 0.08, time: 0.07, from: 2600, to: 1700, loud: 0.5, narrow: 1.4 });
    for (let i = 0; i < 7; i++) k.noise({ at: 0.15 + i * 0.022, time: 0.05, from: 1500 + i * 420, to: 2500 + i * 420, loud: 0.42 - i * 0.03, narrow: 0.8 });
  },
  hurt: (k) => {
    k.tone({ time: 0.26, from: 330, to: 82, loud: 0.5, wave: 'sawtooth' });
    k.tone({ time: 0.16, from: 120, to: 50, loud: 0.8 });
    k.noise({ time: 0.16, from: 900, to: 300, loud: 0.5, narrow: 0.6 });
  },
  lose: (k) => {
    [392, 330, 262, 175].forEach((from, i) => k.tone({ at: i * 0.17, time: 0.3, from, to: from * 0.94, loud: 0.4, wave: 'triangle' }));
  },
  /** Bright, so it stands out from everything else. */
  parry: (k) => {
    k.tone({ time: 0.34, from: 1760, to: 1740, loud: 0.34, wave: 'triangle' });
    k.tone({ time: 0.26, from: 2637, to: 2600, loud: 0.22 });
    k.noise({ time: 0.05, from: 5200, to: 3000, loud: 0.5, narrow: 0.7 });
  },
  guard: (k) => k.noise({ time: 0.08, from: 1900, to: 2500, loud: 0.16, narrow: 2 }),
  /** A parry that blocked nothing. */
  miss: (k) => k.tone({ time: 0.14, from: 260, to: 130, loud: 0.26, wave: 'triangle' }),
  jump: (k) => k.noise({ time: 0.09, from: 700, to: 1700, loud: 0.3, narrow: 1.6 }),
  land: (k) => k.tone({ time: 0.07, from: 130, to: 60, loud: 0.4 }),
  bounce: (k) => k.tone({ time: 0.13, from: 330, to: 700, loud: 0.34, wave: 'triangle' }),
  slide: (k) => k.noise({ time: 0.3, from: 1500, to: 600, loud: 0.26, narrow: 0.8 }),
  slam: (k) => {
    k.tone({ time: 0.3, from: 120, to: 34, loud: 1 });
    k.noise({ time: 0.2, from: 700, to: 200, loud: 0.6, narrow: 0.6 });
  },
  /** An enemy is about to attack. */
  warn: (k) => {
    k.tone({ time: 0.05, from: 880, loud: 0.16, wave: 'square' });
    k.tone({ at: 0.07, time: 0.06, from: 1180, loud: 0.16, wave: 'square' });
  },
  shoot: (k) => k.tone({ time: 0.1, from: 520, to: 190, loud: 0.3, wave: 'triangle' }),
  splash: (k) => k.noise({ time: 0.09, from: 900, to: 350, loud: 0.3, narrow: 0.8 }),
  word: (k) => {
    [523, 659, 784, 1047].forEach((from, i) => k.tone({ at: i * 0.055, time: 0.17, from, loud: 0.26, wave: 'triangle' }));
  },
  /** An enemy lost a word. */
  drop: (k) => {
    k.tone({ time: 0.1, from: 988, loud: 0.24, wave: 'triangle' });
    k.tone({ at: 0.08, time: 0.2, from: 1319, loud: 0.24, wave: 'triangle' });
  },
  /** No room for another word. */
  full: (k) => {
    k.tone({ time: 0.09, from: 200, to: 180, loud: 0.3, wave: 'square' });
    k.tone({ at: 0.11, time: 0.12, from: 160, to: 140, loud: 0.3, wave: 'square' });
  },
  /** A verb or a block breaks. */
  snap: (k) => {
    k.noise({ time: 0.04, from: 3600, to: 1800, loud: 0.7, narrow: 0.8 });
    k.tone({ at: 0.02, time: 0.09, from: 420, to: 140, loud: 0.4, wave: 'triangle' });
  },
  /** An eraser takes a letter. */
  rub: (k) => {
    for (let i = 0; i < 4; i++) k.noise({ at: i * 0.075, time: 0.07, from: i % 2 ? 1000 : 1350, loud: 0.2, narrow: 1.4 });
  },
  door: (k) => {
    k.noise({ time: 0.22, from: 500, to: 900, loud: 0.3, narrow: 1.2 });
    k.tone({ at: 0.2, time: 0.16, from: 110, to: 50, loud: 0.9 });
  },
  /** A boss wakes up, or gets angry. */
  roar: (k) => {
    k.tone({ time: 0.6, from: 92, to: 58, loud: 0.6, wave: 'sawtooth' });
    k.tone({ time: 0.6, from: 97, to: 55, loud: 0.5, wave: 'sawtooth' });
    k.noise({ time: 0.5, from: 340, to: 180, loud: 0.5, narrow: 0.7 });
  },
  win: (k) => {
    [523, 659, 784, 1047, 1319].forEach((from, i) => k.tone({ at: 0.35 + i * 0.1, time: 0.36, from, loud: 0.3, wave: 'triangle' }));
  },
  arrow: (k) => {
    k.tone({ time: 0.12, from: 190, to: 120, loud: 0.4, wave: 'triangle' });
    k.noise({ time: 0.16, from: 1500, to: 4200, loud: 0.26, narrow: 1.2 });
  },
  boom: (k) => {
    k.tone({ time: 0.5, from: 110, to: 28, loud: 1 });
    k.noise({ time: 0.4, from: 900, to: 120, loud: 0.8, narrow: 0.5 });
    k.noise({ time: 0.06, from: 3200, to: 1500, loud: 0.5, narrow: 0.6 });
  },
  /** A hungry noun has eaten enough. */
  eat: (k) => {
    k.noise({ time: 0.05, from: 1200, to: 700, loud: 0.4, narrow: 1.2 });
    k.noise({ at: 0.09, time: 0.05, from: 1300, to: 700, loud: 0.4, narrow: 1.2 });
    k.tone({ at: 0.14, time: 0.18, from: 659, to: 784, loud: 0.26, wave: 'triangle' });
  },
  /** An enemy burns. */
  burn: (k) => k.noise({ time: 0.2, from: 2200, to: 900, loud: 0.26, narrow: 0.7 }),
  whirl: (k) => {
    for (let i = 0; i < 3; i++) k.noise({ at: i * 0.12, time: 0.13, from: 700, to: 2300, loud: 0.28, narrow: 1 });
  },
  /** He is rubbed out, and drawn again. */
  erase: (k) => {
    k.noise({ time: 0.06, from: 1400, to: 900, loud: 0.3, narrow: 1.4 });
    k.noise({ at: 0.06, time: 0.06, from: 1100, to: 1700, loud: 0.3, narrow: 1.4 });
  },
  draw: (k) => k.noise({ time: 0.12, from: 1800, to: 4200, loud: 0.32, narrow: 1.6 }),
  /** He folds himself, and unfolds again. */
  fold: (k) => {
    for (let i = 0; i < 4; i++) k.noise({ at: i * 0.045, time: 0.045, from: 2300 + i * 420, to: 3300 + i * 420, loud: 0.34, narrow: 1.2 });
    k.noise({ at: 0.18, time: 0.26, from: 700, to: 1800, loud: 0.24, narrow: 0.8 });
  },
  unfold: (k) => {
    for (let i = 0; i < 3; i++) k.noise({ at: i * 0.04, time: 0.04, from: 3300 - i * 500, to: 2300 - i * 400, loud: 0.3, narrow: 1.2 });
  },
  thread: (k) => k.noise({ time: 0.14, from: 2200, to: 5200, loud: 0.26, narrow: 2.4 }),
  /** The clip at its end bites. */
  clip: (k) => {
    k.tone({ time: 0.05, from: 1900, to: 1500, loud: 0.28, wave: 'triangle' });
    k.tone({ at: 0.03, time: 0.16, from: 220, to: 520, loud: 0.3, wave: 'triangle' });
  },
  /** Everything runs backwards. */
  rewind: (k) => {
    for (let i = 0; i < 6; i++) k.tone({ at: i * 0.05, time: 0.055, from: 1050 - i * 120, to: 1250 - i * 120, loud: 0.2, wave: 'triangle' });
    k.noise({ time: 0.34, from: 3400, to: 900, loud: 0.26, narrow: 1.6 });
  },
  zap: (k) => {
    for (let i = 0; i < 3; i++) k.tone({ at: i * 0.028, time: 0.03, from: 1500 - i * 260, to: 620, loud: 0.2, wave: 'square' });
    k.noise({ time: 0.09, from: 5200, to: 2600, loud: 0.34, narrow: 0.8 });
  },
  lucky: (k) => {
    [1319, 1661, 1976].forEach((from, i) => k.tone({ at: i * 0.045, time: 0.14, from, loud: 0.26, wave: 'triangle' }));
  },
  /** Into the ink or out of it, and one stroke in it. */
  dip: (k) => {
    k.noise({ time: 0.2, from: 1400, to: 380, loud: 0.4, narrow: 0.7 });
    k.tone({ at: 0.04, time: 0.12, from: 240, to: 460, loud: 0.22 });
  },
  stroke: (k) => k.tone({ time: 0.13, from: 210, to: 420, loud: 0.3 }),
  /** A sticky note comes off. */
  peel: (k) => k.noise({ time: 0.2, from: 2600, to: 1200, loud: 0.26, narrow: 1.1 }),
  /** A box rattles, and its lid flies off. */
  rattle: (k) => {
    for (let i = 0; i < 4; i++) k.tone({ at: i * 0.075, time: 0.05, from: i % 2 ? 300 : 240, to: 180, loud: 0.3, wave: 'triangle' });
  },
  open: (k) => {
    k.noise({ time: 0.08, from: 1500, to: 3200, loud: 0.5, narrow: 0.7 });
    [392, 523, 659, 784, 1047].forEach((from, i) => k.tone({ at: 0.05 + i * 0.06, time: 0.2, from, loud: 0.26, wave: 'triangle' }));
  },
  /** The bubble around an enemy with "safely". */
  pop: (k) => k.tone({ time: 0.08, from: 900, to: 1600, loud: 0.34, wave: 'triangle' }),
  tick: (k) => k.tone({ time: 0.05, from: 1500, to: 1300, loud: 0.4, wave: 'square' }),
  tock: (k) => k.tone({ time: 0.06, from: 900, to: 780, loud: 0.45, wave: 'square' }),
  /** Two blades close. */
  snip: (k) => {
    k.noise({ time: 0.07, from: 2400, to: 5200, loud: 0.5, narrow: 1.8 });
    k.tone({ at: 0.05, time: 0.05, from: 2100, to: 1900, loud: 0.24, wave: 'triangle' });
  },
  page: (k) => k.noise({ time: 0.3, from: 900, to: 3200, loud: 0.3, narrow: 0.6 }),
  click: (k) => k.noise({ time: 0.05, from: 2400, to: 3000, loud: 0.2, narrow: 1.5 }),
} satisfies Record<string, (kit: Kit) => void>;

export type SoundId = keyof typeof SOUNDS;

class SoundBox {
  on = true;
  private ctx?: AudioContext;
  private out?: AudioNode;
  private last = new Map<SoundId, number>();

  constructor() {
    try {
      this.on = localStorage.getItem(SAVE_KEY) !== 'off';
    } catch {
      // Storage is blocked: it starts with sound.
    }
    // Browsers only let a page make sounds after the first click or key.
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => this.wake(), true);
  }

  toggle(): void {
    this.on = !this.on;
    try {
      localStorage.setItem(SAVE_KEY, this.on ? 'on' : 'off');
    } catch {
      // Storage is blocked: remembered until the page is closed.
    }
  }

  play(id: SoundId): void {
    const { ctx, out } = this;
    if (!this.on || !ctx || !out || ctx.state !== 'running') return;
    // Many at once would only be louder, not better.
    if (ctx.currentTime - (this.last.get(id) ?? -1) < 0.045) return;
    this.last.set(id, ctx.currentTime);
    SOUNDS[id](new Kit(ctx, out, 0.93 + Math.random() * 0.14));
  }

  private wake(): void {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
      const limit = this.ctx.createDynamicsCompressor();
      const volume = this.ctx.createGain();
      volume.gain.value = VOLUME;
      volume.connect(limit).connect(this.ctx.destination);
      this.out = volume;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
  }
}

export const sound = new SoundBox();
