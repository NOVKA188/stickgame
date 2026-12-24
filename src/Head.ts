import { LEARNED } from './brain';
import { NOUNS } from './config';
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
export const SENSES = 46 + KINDS.length;
/** What it can choose: where to run, whether to jump, where to aim, and which button to press. */
export const CHOICES = [3, 2, 3, 3];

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

/** What somebody looked like, and the nearest thing he has thrown. */
interface Memory extends Look {
  thing?: Pt & { vx: number; vy: number };
}

export class Head implements Controls {
  private down = new Set<Key>();
  private press: (what: Press) => void = () => {};
  private memory: Memory[] = [];
  private steps = 0;
  private rival?: Player;
  /** Where the things he throws were one step before. */
  private places = new WeakMap<object, Pt>();
  /** Runs with every decision. The training listens here. */
  onDecide?: (senses: Float32Array, choices: number[]) => void;

  /** `calm` = 1 plays like it has learned. Lower numbers do more often what seems best. */
  constructor(
    public brain: Brain = BRAIN,
    public calm = 1,
  ) {}

  use(press: (what: Press) => void): void {
    this.press = press;
  }

  isDown(key: Key): boolean {
    return this.down.has(key);
  }

  readonly holdsNoun = false;

  get target(): Pt {
    return this.rival?.middle ?? { x: 0, y: 0 };
  }

  think(me: Player): void {
    const { rival } = me;
    if (!rival) return;
    this.rival = rival;
    this.remember(me, rival);
    if (this.steps++ % THINKS_EVERY !== 0) return;
    if (!me.alive || !rival.alive) {
      this.down.clear();
      return;
    }
    const seen = this.memory[0];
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

  private sense(me: Look, him: Memory, side: number): Float32Array {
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
      ...KINDS.map((kind) => +(kind === him.noun)),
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
      const shares = Array.from(options, (value) => Math.exp((value - most) / this.calm));
      let dice = Math.random() * shares.reduce((sum, share) => sum + share, 0);
      const pick = shares.findIndex((share) => (dice -= share) < 0);
      return pick < 0 ? count - 1 : pick;
    });
  }

  private act([run, jump, aim, button]: number[], side: number): void {
    const jumped = this.isDown('jump');
    this.down.clear();
    if (run !== 1) this.down.add((run - 1) * side > 0 ? 'right' : 'left');
    if (jump) this.down.add('jump');
    if (aim) this.down.add(aim === 1 ? 'up' : 'down');
    if (jump && !jumped) this.press('jump');
    if (button) this.press(button === 1 ? 'noun' : 'parry');
  }
}
