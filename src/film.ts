import type { Controls, Key, Press } from './controls';
import type { NounId } from './nounArt';
import type { Pt } from './pencil';
import type { Player } from './Player';

/** Changes when films are written down in another way. */
export const FILM_KIND = 1;

/** What the list of films shows. */
export interface FilmInfo {
  /** When the round began, in milliseconds. No two films have the same. */
  id: number;
  kind: number;
  noun: NounId;
  fury: number;
  /** `quit`: he went away before it was decided. */
  result: 'won' | 'lost' | 'quit';
  steps: number;
  /** The letters both have in the end, his own first. */
  letters: [number, number];
}

const KEYS: Key[] = ['left', 'right', 'up', 'down', 'jump', 'verb'];
const HOLDS = 1 << KEYS.length;
const PRESSES: Press[] = ['jump', 'verb', 'noun', 'parry', 'feint'];
/** What one step of 1/60 second takes: where he aims, the letters of both, and for each of them a place, the keys and the presses. */
const STEP = { bytes: 17, letters: 4, man: 6, first: 5 };
/** Places are kept this much finer than a pixel. The page is 800 pixels wide, so they fit into 16 bits. */
const FINE = 16;
/** If the replay is further away than this from where he really was, he is moved there. */
const OFF = 0.2;

/** Hands him on what somebody does, and writes it down. */
class Listener implements Controls {
  pressed = 0;

  constructor(private inner: Controls) {}

  use(press: (what: Press) => void, pick: (number: number) => void): void {
    this.inner.use((what) => {
      this.pressed |= 1 << PRESSES.indexOf(what);
      press(what);
    }, pick);
  }

  isDown(key: Key): boolean {
    return this.inner.isDown(key);
  }

  get holdsNoun(): boolean {
    return this.inner.holdsNoun;
  }

  /** As fine as it is written down, so what flies there flies the same way in the film. */
  get target(): Pt {
    const { x, y } = this.inner.target;
    return { x: Math.round(x * FINE) / FINE, y: Math.round(y * FINE) / FINE };
  }

  think(me: Player): void {
    this.inner.think?.(me);
  }

  get held(): number {
    return KEYS.reduce((bits, key, i) => bits | (+this.isDown(key) << i), this.holdsNoun ? HOLDS : 0);
  }
}

/** Films a duel: everything both of them do, in every step. */
export class Recorder {
  readonly listeners: [Listener, Listener];
  private view = new DataView(new ArrayBuffer(STEP.bytes * 60 * 30));
  steps = 0;

  constructor(his: Controls, others: Controls) {
    this.listeners = [new Listener(his), new Listener(others)];
  }

  /** Runs after both have moved. */
  step(men: readonly Player[]): void {
    let at = this.steps++ * STEP.bytes;
    if (at + STEP.bytes > this.view.byteLength) {
      const bigger = new Uint8Array(this.view.byteLength * 2);
      bigger.set(new Uint8Array(this.view.buffer));
      this.view = new DataView(bigger.buffer);
    }
    const { view } = this;
    const { x, y } = this.listeners[0].target;
    view.setInt16(at, x * FINE);
    view.setInt16(at + 2, y * FINE);
    view.setUint8(at + STEP.letters, Math.max(0, men[0].health) * 16 + Math.max(0, men[1].health));
    at += STEP.first;
    men.forEach((man, i) => {
      const listener = this.listeners[i];
      view.setInt16(at, Math.round(man.x * FINE));
      view.setInt16(at + 2, Math.round(man.y * FINE));
      view.setUint8(at + 4, listener.held);
      view.setUint8(at + 5, listener.pressed);
      listener.pressed = 0;
      at += STEP.man;
    });
  }

  get data(): Uint8Array<ArrayBuffer> {
    return new Uint8Array(this.view.buffer.slice(0, this.steps * STEP.bytes) as ArrayBuffer);
  }
}

/** Plays one of the two again. */
class Tape implements Controls {
  private press: (what: Press) => void = () => {};

  constructor(
    private film: Projector,
    private index: number,
  ) {}

  use(press: (what: Press) => void): void {
    this.press = press;
  }

  private get held(): number {
    return this.film.byte(this.index, 4);
  }

  isDown(key: Key): boolean {
    return (this.held & (1 << KEYS.indexOf(key))) > 0;
  }

  get holdsNoun(): boolean {
    return (this.held & HOLDS) > 0;
  }

  get target(): Pt {
    return this.film.target;
  }

  think(me: Player): void {
    if (this.film.over) return;
    const { x, y } = this.film.place(this.index);
    if (Math.abs(x - me.x) > OFF || Math.abs(y - me.y) > OFF) {
      this.film.moved++;
      me.nudgeTo(x, y);
    }
    for (const what of PRESSES) if (this.presses(what)) this.press(what);
  }

  presses(what: Press): boolean {
    return (this.film.byte(this.index, 5) & (1 << PRESSES.indexOf(what))) > 0;
  }
}

/** A film from the list. */
export interface Film {
  info: FilmInfo;
  data: Uint8Array;
}

/** Shows a film again: both fight with the same keys as then. If the rules have changed since, they still are where they were. */
export class Projector {
  readonly tapes: [Tape, Tape];
  readonly steps: number;
  at = 0;
  /** How often one of them was not where he had been. With the rules of that day it never happens. */
  moved = 0;
  private view: DataView;

  constructor(
    readonly data: Uint8Array,
    readonly info: FilmInfo,
  ) {
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    this.steps = Math.floor(data.byteLength / STEP.bytes);
    this.tapes = [new Tape(this, 0), new Tape(this, 1)];
  }

  get over(): boolean {
    return this.at >= this.steps;
  }

  private get start(): number {
    return Math.min(this.at, this.steps - 1) * STEP.bytes;
  }

  byte(man: number, which: number): number {
    return this.over ? 0 : this.view.getUint8(this.start + STEP.first + man * STEP.man + which);
  }

  place(man: number): Pt {
    const at = this.start + STEP.first + man * STEP.man;
    return { x: this.view.getInt16(at) / FINE, y: this.view.getInt16(at + 2) / FINE };
  }

  get target(): Pt {
    return { x: this.view.getInt16(this.start) / FINE, y: this.view.getInt16(this.start + 2) / FINE };
  }

  /** Runs after both have moved: they have as many letters as they had. */
  step(men: readonly Player[]): void {
    if (this.over) return;
    const letters = this.view.getUint8(this.start + STEP.letters);
    [letters >> 4, letters & 15].forEach((left, i) => men[i].setLetters(left));
    this.at++;
  }
}
