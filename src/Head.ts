import { LEARNED } from './brain';
import { DUEL, NOUNS } from './config';
import type { Controls, Key, Press } from './controls';
import type { NounId } from './nounArt';
import type { Pt } from './pencil';
import type { Look, Player } from './Player';
import { level } from './level';

/**
 * The head of the fencer. It sees what a player sees, but late, like a person does, and a small neural network
 * turns that into the keys he presses. Nobody told it how to fight: it has learned that in many thousands of duels,
 * against itself and against others with every noun (see training/README.md).
 */

/** He decides once in so many steps of 1/60 second. */
export const THINKS_EVERY = 4;
/** He sees his rival as he was this many steps ago. Together with the pause between decisions that is about 0.23 seconds. */
export const SEES_LATE = 12;

const KINDS = Object.keys(NOUNS) as NounId[];
/** How many numbers the network gets. */
export const SENSES = 64 + KINDS.length;
/** What it can choose: where to run, whether to jump, where to aim, and which button to press. */
export const CHOICES = [3, 2, 3, 4];
const BUTTONS: Press[] = ['noun', 'parry', 'feint'];

/** The weights of the network, layer after layer. */
export interface Brain {
  sizes: number[];
  weights: Float32Array;
}

/** The weights are kept as whole numbers, in a text. */
function unpack({ sizes, scale, weights }: typeof LEARNED): Brain {
  const bytes = Uint8Array.from(atob(weights), (letter) => letter.charCodeAt(0));
  return { sizes, weights: Float32Array.from(new Int16Array(bytes.buffer), (whole) => whole * scale) };
}

const BRAIN = unpack(LEARNED);

/**
 * What he has noticed about his rival, and does not forget from one round to the next. All of these go from 0 to 1.
 * First what his rival did when he drew back to swing: parry, swing too, jump, run away. Then how often he has seen that.
 * And how much of the time his rival is in the air, swings, and is far away.
 */
export type Habits = [number, number, number, number, number, number, number, number];
export const NO_HABITS: Readonly<Habits> = [0, 0, 0, 0, 0, 0, 0, 0];
/** How much the last answer counts, and how much every step of 1/60 second. */
const NOTICES = { answer: 0.25, step: 0.004 };
/** He waits this many steps for an answer. */
const ANSWER_TIME = 30;

const between = (from: number, to: number) => from + Math.random() * (to - from);

/**
 * Nobody fights the same way all the time. Every few seconds he feels like something else: to push forward, to wait
 * for a mistake, or to play tricks. Then he also likes to be this far away from his rival, somewhere from here to there.
 * What else each of them means he has learned (see `MOODS` in training/gym.js).
 */
const MOODS: readonly [number, number][] = [[60, 130], [200, 330], [110, 240]];
/** So many steps he stays in a mood. */
const MOOD_TIME = [50, 190] as const;
/** So many steps longer than he has to he holds his sword drawn back. Every third time he does not, and nobody can know it before. */
const holdSteps = () => (Math.random() < 0.34 ? 0 : Math.round(between(2, DUEL.holds * 60)));

/** What somebody looked like, and the nearest thing he has thrown. */
interface Memory extends Look {
  thing?: Pt & { vx: number; vy: number };
}

export class Head implements Controls {
  private down = new Set<Key>();
  private press: (what: Press) => void = () => {};
  private memory: Memory[] = [];
  private steps = 0;
  protected rival?: Player;
  habits: Habits = [...NO_HABITS];
  /** Steps since he drew back to swing, while he waits for an answer. */
  private asked = Infinity;
  private drew = false;
  mood = 0;
  /** How far away he likes to be right now. */
  likes = 0;
  private moodLeft = 0;
  /** So many steps he still holds his sword drawn back. */
  private holds = 0;
  /** His last two attacks: from how far away, and for how long he drew back. He avoids doing the same again. */
  readonly attacks = [0, 0, 0, 0];
  /** Where the things he throws were one step before. */
  private places = new WeakMap<object, Pt>();
  /** Runs with every decision. The training listens here. */
  onDecide?: (senses: Float32Array, choices: number[]) => void;

  /**
   * `fury`: see `DUEL` in config.ts. `loose` is how often he does something else than what he learned: 1 is his best.
   */
  constructor(
    public fury = 0,
    public loose = 1,
    public brain: Brain = BRAIN,
  ) {}

  use(press: (what: Press) => void): void {
    this.press = press;
  }

  isDown(key: Key): boolean {
    return this.down.has(key);
  }

  get holdsNoun(): boolean {
    return this.holds > 0;
  }

  get target(): Pt {
    return this.rival?.middle ?? { x: 0, y: 0 };
  }

  think(me: Player): void {
    const { rival } = me;
    if (!rival) return;
    this.rival = rival;
    this.remember(me, rival);
    this.notice(me);
    if (--this.moodLeft <= 0) {
      this.mood = Math.floor(Math.random() * MOODS.length);
      this.likes = between(...MOODS[this.mood]);
      this.moodLeft = between(...MOOD_TIME);
    }
    if (this.steps++ % THINKS_EVERY !== 0) return;
    if (!me.alive || !rival.alive) {
      this.down.clear();
      return;
    }
    const [seen] = this.memory;
    // He sees everything as if his rival was on the right side.
    const side = seen.x < me.x ? -1 : 1;
    const senses = this.sense(me.look, seen, side);
    const choices = this.choose(senses);
    this.onDecide?.(senses, choices);
    this.act(choices, side);
  }

  private remember(me: Player, rival: Player): void {
    let thing: Memory['thing'];
    let nearest = Infinity;
    for (const flying of rival.thrownThings) {
      const { x, y } = flying;
      const before = this.places.get(flying) ?? { x, y };
      this.places.set(flying, { x, y });
      const far = Math.hypot(x - me.x, y - me.middle.y);
      if (far >= nearest) continue;
      nearest = far;
      thing = { x, y, vx: (x - before.x) * 60, vy: (y - before.y) * 60 };
    }
    this.memory.push({ ...rival.look, thing });
    if (this.memory.length > SEES_LATE + 1) this.memory.shift();
  }

  /** The noun that changes from duel to duel. */
  protected watched(_me: Look, him: Look): NounId | undefined {
    return him.noun;
  }

  protected sense(me: Look, him: Memory, side: number): Float32Array {
    const { left, right, floor } = level.room;
    const [dx, dy] = [(him.x - me.x) * side, him.y - me.y];
    const wall = side > 0 ? [me.x - left, right - me.x] : [right - me.x, me.x - left];
    const { thing } = him;
    const small = (value: number) => Math.max(-1, Math.min(1, value));
    return Float32Array.from([
      // himself, as he is now
      small(wall[0] / 300), small(wall[1] / 300), (floor - me.y) / 200, (me.vx * side) / 300, me.vy / 600,
      +me.grounded, me.facing * side, me.swing, small(me.toCut * 3.5), +(me.aim === 'up'), +(me.aim === 'down'), small(me.sinceSwing * 2.5),
      +me.guarding, small(me.guardRest), small(me.helpless * 3), small(me.safe), me.health / 6, +this.isDown('jump'), me.wall * side,
      // his rival, as he was a moment ago
      dx / 300, small(dx / 80), dy / 200, small(dy / 60), (him.vx * side) / 300, him.vy / 600,
      +him.grounded, him.facing * side, him.swing, small(him.toCut * 3.5), +(him.aim === 'up'), +(him.aim === 'down'), small(him.sinceSwing * 2.5),
      +him.guarding, small(him.guardRest), small(him.helpless * 3), small(him.safe), him.health / 6, (floor - him.y) / 200,
      // his noun, and what he has thrown
      him.reach / 100, him.letters - 1,
      thing ? 1 : 0, thing ? small(((thing.x - me.x) * side) / 250) : 0, thing ? small((thing.y - me.y + 38) / 150) : 0, thing ? (thing.vx * side) / 700 : 0, thing ? thing.vy / 700 : 0,
      small((me.x + him.x - left - right) * side / 600),
      ...KINDS.map((kind) => +(kind === this.watched(me, him))),
      ...this.habits,
      ...MOODS.map((_, i) => +(i === this.mood)),
      ...this.attacks,
      this.fury,
      this.likes / 300,
      this.holds / 20,
    ]);
  }

  /** Runs the network, and picks every choice as often as it seems good. */
  private choose(senses: Float32Array): number[] {
    const { sizes, weights } = this.brain;
    let values = senses;
    let at = 0;
    for (let layer = 1; layer < sizes.length; layer++) {
      const [from, to] = [sizes[layer - 1], sizes[layer]];
      const next = new Float32Array(to);
      for (let i = 0; i < to; i++) {
        let sum = weights[at + from * to + i];
        const row = at + i * from;
        for (let j = 0; j < from; j++) sum += weights[row + j] * values[j];
        next[i] = layer < sizes.length - 1 ? Math.tanh(sum) : sum;
      }
      at += from * to + to;
      values = next;
    }
    let first = 0;
    return CHOICES.map((count) => {
      const options = values.subarray(first, (first += count));
      const most = Math.max(...options);
      const shares = Array.from(options, (value) => Math.exp((value - most) / this.loose));
      let dice = Math.random() * shares.reduce((sum, share) => sum + share, 0);
      const pick = shares.findIndex((share) => (dice -= share) < 0);
      return pick < 0 ? count - 1 : pick;
    });
  }

  /** Remembers how his rival fights. */
  private notice(me: Player): void {
    const { habits, memory } = this;
    const [seen, next] = memory;
    if (!next) return;
    const learn = (i: number, value: number, share: number) => (habits[i] += (value - habits[i]) * share);
    const far = Math.abs(seen.x - me.x);
    learn(5, +!seen.grounded, NOTICES.step);
    learn(6, +(seen.swing > 0), NOTICES.step);
    learn(7, Math.min(1, far / 400), NOTICES.step);

    const draws = me.swingsNow;
    if (draws && !this.drew) {
      if (far < 260) this.asked = -SEES_LATE;
      this.attacks.unshift(Math.min(1, far / 300), 0);
      this.attacks.length = 4;
      this.holds = me.drawsBack ? holdSteps() : 0;
    }
    if (me.drawsBack) {
      this.attacks[1] += 1 / 30;
      if (me.waits) this.holds--;
    }
    this.drew = draws;
    if (this.asked >= ANSWER_TIME) return;
    if (this.asked++ < 0) return;
    const runs = Math.abs(next.vx) > 170 && Math.sign(next.vx) !== Math.sign(me.x - next.x);
    const answers = [next.guarding && !seen.guarding, next.swing > 0 && seen.swing <= 0, !next.grounded && seen.grounded, this.asked >= ANSWER_TIME && runs];
    const answer = answers.indexOf(true);
    if (answer < 0 && this.asked < ANSWER_TIME) return;
    this.asked = Infinity;
    for (let i = 0; i < answers.length; i++) learn(i, +(i === answer), NOTICES.answer);
    learn(4, 1, NOTICES.answer);
  }

  private act([run, jump, aim, button]: number[], side: number): void {
    const jumped = this.isDown('jump');
    this.down.clear();
    if (run !== 1) this.down.add((run - 1) * side > 0 ? 'right' : 'left');
    if (jump) this.down.add('jump');
    if (aim) this.down.add(aim === 1 ? 'up' : 'down');
    if (jump && !jumped) this.press('jump');
    if (button) this.press(BUTTONS[button - 1]);
  }
}
