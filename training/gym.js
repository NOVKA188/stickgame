// Runs in the browser: duels with the real code of the game, but without drawing anything, so they are a hundred times faster.
import Phaser from 'phaser';
import { Duel } from '../src/Duel';
import { DUEL } from '../src/config';
import { furious } from '../src/Fencer';
import { Projector } from '../src/film';
import { unpacked } from '../src/films';
import { Head, NO_HABITS, THINKS_EVERY } from '../src/Head';
import { level } from '../src/level';
import { Player } from '../src/Player';
import { words, WordBook } from '../src/words';
import { LEDGES, MadeUpPlayer } from './players';

const CLOSE = ['sword', 'hammer', 'umbrella', 'spear', 'dagger', 'scythe', 'whip', 'shield'];
const FAR = ['boomerang', 'bow', 'bomb', 'slingshot', 'yoyo', 'pencil'];
const STEP = 1000 / 60;

/** What he learns from. A letter counts more when it is his own, so he is careful. */
const GOOD = { hit: 1, hurt: -1.2, parry: 1.2, parried: -0.8, stop: 0.1, win: 2, lose: -2, same: -0.22, fooled: 0.35, place: -0.014, air: -0.012, climb: 1.5 };
/** What is better or worse than that in each mood: pushing forward, waiting for a mistake, and playing tricks. `place` is for being further or nearer than he likes to, `air` for hopping around. */
const MOODS = [
  { hit: 1.25, hurt: 0.9, fooled: 0.6, air: 1 },
  { hurt: 1.3, parry: 1.5, fooled: 0.6, air: 1.3 },
  { fooled: 2.2, crosses: 0.12, air: 0 },
];

const between = (a, b) => a + Math.random() * (b - a);
const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
const nothing = () => {};

/** How fast what they throw flies, to aim where he will be. */
const FLIES = { bow: 780, slingshot: 640, boomerang: 700, bomb: 420, pencil: 1500 };

/** A second network that plays the side of the player, with every noun. It hunts for what the fencer does wrong. */
class Hunter extends Head {
  using = false;

  // The yo-yo stays out for as long as the button is held.
  get holdsNoun() {
    return this.using;
  }

  act(choices, side) {
    super.act(choices, side);
    this.using = choices[3] === 1;
  }

  // The fencer always has a sword, so it is his own noun that matters.
  watched(me) {
    return me.noun;
  }

  sense(me, him, side) {
    return super.sense(me, { ...him, reach: me.reach, letters: me.letters }, side);
  }

  get target() {
    const { rival } = this;
    if (!rival) return { x: 0, y: 0 };
    const { x, y } = rival.middle;
    const far = Math.abs(x - this.me.x);
    const time = far / (FLIES[this.me.look.noun] ?? Infinity);
    return { x: x + rival.look.vx * time, y: y + (rival.look.grounded ? 0 : rival.look.vy * time * 0.4) };
  }

  think(me) {
    this.me = me;
    super.think(me);
  }
}

/** Watches the film of a duel through the eyes of the hunter, and writes down what the player did. */
class Watcher extends Hunter {
  projector;

  use(press) {
    this.projector.tapes[0].use(press);
  }

  get holdsNoun() {
    return this.projector.tapes[0].holdsNoun;
  }

  get target() {
    return this.projector.tapes[0].target;
  }

  isDown(key) {
    return this.projector.tapes[0].isDown(key);
  }

  think(me) {
    this.projector.tapes[0].think(me);
    super.think(me);
  }

  /** What he does until the next decision. */
  choose() {
    const { projector } = this;
    const { at } = projector;
    const [tape] = projector.tapes;
    const seen = { run: [0, 0, 0], jump: 0, aim: [0, 0, 0], noun: 0, parry: 0 };
    let count = 0;
    for (; count < THINKS_EVERY && !projector.over; count++, projector.at++) {
      const way = Number(tape.isDown('right')) - Number(tape.isDown('left'));
      seen.run[way * this.side + 1]++;
      seen.jump += +tape.isDown('jump');
      seen.aim[tape.isDown('up') ? 1 : tape.isDown('down') ? 2 : 0]++;
      seen.noun += +(tape.presses('noun') || (this.me.look.noun === 'yoyo' && tape.holdsNoun));
      seen.parry += +tape.presses('parry');
    }
    projector.at = at;
    const most = (list) => list.indexOf(Math.max(...list));
    return [most(seen.run), +(seen.jump * 2 >= count), most(seen.aim), seen.parry ? 2 : seen.noun ? 1 : 0];
  }

  sense(me, him, side) {
    this.side = side;
    return super.sense(me, him, side);
  }

  act() {}
}

let world;
let scene;
let steps = 0;
let time = performance.now();
let men;
/** Runs after every step. */
let after = nothing;
/** What stays between two duels. Everything else is swept away, nobody else would do it. */
let lasting;
const heads = [new Head(), new Head()];
const hunter = new Hunter();
const watcher = new Watcher();
const player = new MadeUpPlayer(level.room);

/** A stick man whose head can be exchanged. */
class Man extends Player {
  constructor() {
    const controls = {
      use: (press) => (controls.press = press),
      isDown: (key) => controls.head.isDown(key),
      get holdsNoun() {
        return controls.head.holdsNoun;
      },
      get target() {
        return controls.head.target;
      },
    };
    super(scene, 500, level.room.floor, controls, new WordBook(['sword']));
    scene.standOnPlatforms(this);
  }

  showHealth() {}

  step(dt) {
    this.controls.head.think(this);
    super.step(dt);
  }

  sufferFrom(rival, strike) {
    const byHand = strike.swing === rival.strike?.swing;
    const result = super.sufferFrom(rival, strike);
    if (result === 'parried') this[byHand ? 'parries' : 'stops']++;
    return result;
  }

  /** The fencer draws back before he swings, players do not. */
  prepare(noun, head, x, facing, health, fences = heads.includes(head)) {
    this.warns = fences ? furious(DUEL.warns, head.fury) : 0;
    this.rests = fences ? furious(DUEL.rests, head.fury) : 0;
    if (this.words.inSlot('noun').id !== noun) this.words.lend([noun]);
    this.controls.head = head;
    head.use((what) => this.controls.press(what));
    this.placeAt(x, level.room.floor);
    Object.assign(this, { facing, heading: facing, health, sinceSwing: 9, safe: 0, swinging: 0, hitBy: [], parries: 0, stops: 0 });
    this.rest.bomb = this.rest.slingshot = 0;
  }
}

/** Starts the game in a duel, and then takes over its clock. */
export async function open() {
  const { game } = window;
  const until = async (done) => {
    while (!done()) await new Promise((next) => setTimeout(next, 50));
  };
  await until(() => game.scene.isActive('menu'));
  level.duel = true;
  words.lend(['sword']);
  game.scene.getScene('menu').play();
  scene = game.scene.getScene('game');
  await until(() => game.scene.isActive('game') && scene.fencer && !game.scene.isActive('menu'));
  game.loop.stop();
  scene.tweens.add = (config) => {
    config.onComplete?.();
    return { stop: nothing, remove: nothing };
  };
  scene.time.delayedCall = () => ({ remove: nothing });
  scene.freeze = nothing;
  world = scene.physics.world;
  world.removeAllListeners('worldstep');
  for (const collider of [...world.colliders.getActive()]) collider.destroy();
  scene.player.box.body.enable = scene.fencer.box.body.enable = false;
  men = [new Man(), new Man()];
  const duel = new Duel(scene, men);
  lasting = new Set(scene.children.list);
  world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, () => {
    steps++;
    duel.step();
    after();
  });
}

/** How far it is for him to the ruler that his rival stands on: at the height `goal`, and over one of the lower rulers. */
function wayUp({ x, y }, rival, goal) {
  const { low, lowY, top, topY } = LEDGES;
  if (y <= goal + 6) return 0;
  const near = (to) => low.reduce((a, b) => (Math.abs(a - to) < Math.abs(b - to) ? a : b));
  if (y <= lowY + 6) return Math.max(0, Math.abs(top - x) - 90) + y - topY;
  const first = near(goal === topY ? x : rival.x);
  return Math.max(0, Math.abs(first - x) - 60) + y - lowY + (goal === topY ? 130 + lowY - topY : 0);
}

/** Whether he does something that others can read, and whether he fools them. */
function judge(him, rival, drew, good) {
  const { head } = him.controls;
  const [dx, side] = [rival.x - him.x, Math.sign(rival.x - him.x)];
  if (him.drawsBack && !drew) {
    // The same distance, the same pause and the same moment as one of his last attacks: that can be read.
    const now = { far: Math.abs(dx), pause: Math.min(1.5, head.since ?? 1), air: !him.grounded };
    for (const [k, before] of head.last.entries()) {
      const alike = Math.max(0, 1 - Math.abs(before.far - now.far) / 45) * Math.max(0, 1 - Math.abs(before.pause - now.pause) / 0.3) * +(before.air === now.air);
      good('same', GOOD.same * alike * (k ? 0.5 : 1));
    }
    head.last = [now, ...head.last].slice(0, 3);
    head.since = 0;
    head.answered = false;
  }
  // How long he drew back, compared to the last time.
  if (drew && !him.drawsBack && him.swinging > 0) {
    const [, now, , before] = head.attacks;
    if (before) good('same', GOOD.same * Math.max(0, 1 - Math.abs(now - before) / 0.13));
  }
  head.since = (head.since ?? 1) + 1 / 60;
  // A parry against nothing: he has fallen for a feint or a held sword.
  const broken = rival.look.guardRest > 0.8;
  if (broken && !head.wasBroken && head.since < 0.9 && Math.abs(dx) < 260) good('fooled', GOOD.fooled);
  head.wasBroken = broken;
  if (side && head.side && side !== head.side && !him.grounded) good('crosses', 1);
  if (side) head.side = side;
  if (steps % 4) return;
  good('place', GOOD.place * Math.min(1.5, Math.max(0, Math.abs(Math.abs(dx) - head.likes) - 25) / 100));
  // Every bit of the way up to his rival is good, and the same bit down again is bad.
  if (rival.grounded) head.goal = [LEDGES.topY, LEDGES.lowY].find((y) => rival.y <= y + 6);
  const left = head.goal ? wayUp(him, rival, head.goal) : 0;
  if (head.goal && head.goal === head.oldGoal) good('climb', (GOOD.climb * (head.left - left)) / 700);
  Object.assign(head, { left, oldGoal: head.goal });
  // Climbing is not hopping.
  if (!him.grounded && left === 0) good('air', GOOD.air);
}

/** Writes down how the fencer attacks, to see whether he always does the same. Runs after every step, `attacks` are the ones so far. */
function follow(him, rival, attacks) {
  const last = attacks.at(-1);
  if (last && !last.over && him.drawsBack) last.held++;
  else if (last && !last.over) Object.assign(last, { over: steps, feint: him.swinging <= 0 });
  else if (him.drawsBack) attacks.push({ far: Math.abs(rival.x - him.x), pause: (steps - (last?.over ?? steps)) / 60, air: !him.grounded, held: 0 });
}

/** Whether somebody who has seen one attack would take the other one for the same. */
const alike = (a, b) => Math.abs(a.far - b.far) < 35 && Math.abs(a.pause - b.pause) < 0.2 && Math.abs(a.held - b.held) < 6 && a.air === b.air && a.feint === b.feint;

/** The weights of a network, as base64. */
const brainOf = (sizes, text) => ({ sizes, weights: new Float32Array(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer) });

/** One duel. Both sides are `{ brain, loose, fury }`, `{ brain, hunts, noun }` or `{ skill, noun }`. `again` is another round of the same two. Whoever is in `learns` gets notes about what was good and bad. */
function fight(sides, { learns = [], seconds = 30, health = [6, 6], anywhere = true, again = false } = {}) {
  const notes = [[], []];
  const { room } = level;
  const gap = anywhere ? between(60, 600) : 480;
  const middle = anywhere ? between(room.left + 30 + gap / 2, room.right - 30 - gap / 2) : (room.left + room.right) / 2;
  const way = Math.random() < 0.5 ? 1 : -1;
  sides.forEach(({ brain, loose = 1, fury = 0, hunts, skill, noun = 'sword' }, i) => {
    const head = skill ? player : hunts ? hunter : heads[i];
    if (skill) head.start(skill, again);
    else {
      Object.assign(head, { brain, loose, fury, memory: [], steps: Math.floor(Math.random() * 4) });
      head.down.clear();
      if (!again) head.habits = [...NO_HABITS];
      Object.assign(head, { asked: Infinity, drew: false, moodLeft: 0, holds: 0, using: false, last: [], side: 0, goal: undefined, oldGoal: undefined });
      head.attacks.fill(0);
      head.onDecide = learns.includes(i) ? (senses, choices) => notes[i].push({ senses, choices, good: 0 }) : undefined;
    }
    men[i].prepare(noun, head, middle + (i ? way : -way) * (gap / 2), i ? -way : way, health[i]);
    // Sometimes they begin up there, so he also knows what to do on a ruler.
    if (anywhere && Math.random() < 0.2) {
      const [x, y] = Math.random() < 0.5 ? [LEDGES.top, LEDGES.topY] : [oneOf(LEDGES.low), LEDGES.lowY];
      men[i].placeAt(x + between(-60, 60), y);
    }
  });
  const good = (i, amount) => {
    if (notes[i].length) notes[i].at(-1).good += amount;
  };
  // Only the fencer has moods. The hunter wants nothing but to win.
  const moody = (i, what) => (men[i].warns > 0 ? MOODS[men[i].controls.head.mood][what] : undefined) ?? (what === 'crosses' ? 0 : 1);
  const drew = [false, false];
  const left = men.map((man) => man.health);
  const parries = [0, 0];
  const stops = [0, 0];
  const start = steps;
  const attacks = [];
  while (men.every((man) => man.alive) && steps - start < seconds * 60) {
    time += STEP;
    world.update(time, STEP);
    world.postUpdate();
    men.forEach((man, i) => {
      man.turn();
      man.view.setPosition(man.x, man.y);
      const lost = left[i] - man.health;
      if (lost > 0) {
        left[i] = man.health;
        good(i, lost * GOOD.hurt * moody(i, 'hurt'));
        good(1 - i, lost * GOOD.hit * moody(1 - i, 'hit'));
      }
      if (man.parries > parries[i]) {
        good(i, GOOD.parry * moody(i, 'parry'));
        good(1 - i, GOOD.parried);
      }
      if (man.stops > stops[i]) good(i, GOOD.stop);
      parries[i] = man.parries;
      stops[i] = man.stops;
      if (man.warns > 0 && notes[i].length) judge(man, men[1 - i], drew[i], (what, amount) => good(i, amount * moody(i, what)));
      drew[i] = man.drawsBack;
    });
    follow(men[0], men[1], attacks);
    const far = Math.abs(men[0].x - men[1].x);
    // The hunter only does not want to be too far away.
    if ((steps - start) % 4 === 0 && far > 140) for (const i of [0, 1]) if (men[i].warns <= 0) good(i, -0.01 * Math.min(1, (far - 140) / 300));
  }
  const alive = men.map((man) => man.alive);
  for (const man of men) man.placeAt(500, room.floor);
  for (const thing of scene.children.list.filter((one) => !lasting.has(one))) thing.destroy();
  const winner = alive[0] === alive[1] ? -1 : alive[0] ? 0 : 1;
  if (winner >= 0) {
    good(winner, GOOD.win);
    good(1 - winner, GOOD.lose);
  }
  return { winner, time: (steps - start) / 60, left, parries, notes, attacks: attacks.filter(({ over }) => over) };
}

/** What the player saw and did in recorded duels, to make somebody who fights like that. */
export async function watch({ duels }) {
  const seen = [];
  let off = 0;
  let filmed = 0;
  for (const { data, ...info } of duels) {
    const projector = new Projector(await unpacked(data), info);
    const fencer = projector.tapes[1];
    const notes = [];
    Object.assign(watcher, { projector, memory: [], steps: 0, habits: [...NO_HABITS], asked: Infinity, drew: false, mood: 0, moodLeft: Infinity });
    watcher.attacks.fill(0);
    watcher.onDecide = (senses, choices) => notes.push({ senses, choices, good: 0 });
    const [there, opposite] = [0, 1].map((i) => projector.place(i).x);
    fencer.fury = info.fury;
    // The player is the first of the two, as in the game. Otherwise it is not quite the same duel.
    men[0].prepare(info.noun, watcher, there, 1, 6, false);
    men[1].prepare('sword', fencer, opposite, -1, 6, true);
    after = () => projector.step(men);
    while (!projector.over) {
      time += STEP;
      world.update(time, STEP);
      world.postUpdate();
      for (const man of men) {
        man.turn();
        man.view.setPosition(man.x, man.y);
      }
    }
    after = nothing;
    filmed += projector.steps;
    off += projector.moved;
    for (const man of men) man.placeAt(500, level.room.floor);
    for (const thing of scene.children.list.filter((one) => !lasting.has(one))) thing.destroy();
    if (notes.length) seen.push(notes);
  }
  return { rows: written(seen, seen[0][0].senses.length), results: { duels: seen.length, seconds: filmed / 60, moved: off } };
}

/** What somebody has learned from, as text: what he saw, what he chose, how good it was, whether it was the last one. */
function written(lists, seen) {
  const width = seen + 6;
  const rows = new Float32Array(lists.reduce((sum, list) => sum + list.length, 0) * width);
  let at = 0;
  for (const list of lists) {
    list.forEach(({ senses, choices, good }, i) => {
      rows.set(senses, at);
      rows.set([...choices, good, +(i === list.length - 1)], at + seen);
      at += width;
    });
  }
  const bytes = new Uint8Array(rows.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}

/** How often he has lost against each noun lately. */
const lost = Object.fromEntries([...CLOSE, ...FAR].map((noun) => [noun, 0.4]));
/** What he loses against comes more often. */
const anyNoun = () => {
  let dice = Math.random() * Object.values(lost).reduce((sum, share) => sum + share + 0.12, 0);
  return Object.keys(lost).find((noun) => (dice -= lost[noun] + 0.12) < 0) ?? 'sword';
};

/** Somebody to practise on. `shares` says how often it is who. `nouns` are those of the recorded duels. */
function somebody({ brain, others, hunters, ghosts, twins, nouns, shares }) {
  let dice = Math.random();
  const is = (share, there = true) => there && (dice -= share) < 0;
  if (is(shares.self)) return { name: 'himself', brain };
  if (is(shares.old, others.length > 0)) return { name: 'old', brain: oneOf(others) };
  if (is(shares.hunter, hunters.length > 0)) return { name: 'hunter', brain: hunters[0], hunts: true, learns: 'hunted', noun: anyNoun() };
  if (is(shares.oldHunter, hunters.length > 1)) return { name: 'old hunter', brain: oneOf(hunters.slice(1)), hunts: true, noun: anyNoun() };
  // What the player likes to use comes more often, but everything he has used comes.
  const liked = () => oneOf(Math.random() < 0.5 ? nouns : [...new Set(nouns)]);
  if (is(shares.ghost, ghosts.length > 0)) return { name: 'ghost', brain: oneOf(ghosts), hunts: true, noun: liked() };
  if (is(shares.twin, twins.length > 0)) return { name: 'twin', brain: twins[0], hunts: true, learns: 'twinned', noun: liked() };
  const skill = oneOf(['beginner', 'average', 'average', 'good', 'good', 'good', 'expert', 'expert', 'expert', 'expert']);
  const noun = anyNoun();
  return { name: `${skill} ${CLOSE.includes(noun) ? 'close' : 'far'}`, skill, noun };
}

/** Duels until there are `count` decisions of the fencer to learn from. The hunter and the twin learn from the ones they take part in. */
export function practise({ sizes, now, old, hunters = [], ghosts = [], twins = [], nouns = [], count, shares }) {
  const read = (text) => brainOf(sizes, text);
  const brain = read(now);
  const all = { brain, others: old.map(read), hunters: hunters.map(read), ghosts: ghosts.map(read), twins: twins.map(read), nouns, shares };
  const his = [];
  const others = { hunted: [], twinned: [] };
  const results = {};
  let total = 0;
  while (total < count) {
    const rival = somebody(all);
    const learns = rival.brain === brain || rival.learns ? [0, 1] : [0];
    const anyFury = () => between(0, DUEL.fury.most);
    const fury = Math.random() < 0.2 ? 0 : anyFury();
    if (!rival.hunts) rival.fury = anyFury();
    // He meets everyone for some rounds, so knowing their habits is worth something.
    const rounds = 1 + Math.floor(Math.random() * 4);
    for (let round = 0; round < rounds; round++) {
      const health = Math.random() < 0.6 ? [6, 6] : [1, 1].map(() => 1 + Math.floor(Math.random() * 6));
      const { winner, time: seconds, parries, notes } = fight([{ brain, fury }, rival], { learns, health, again: round > 0 });
      if (notes[0].length) his.push(notes[0]);
      if (notes[1].length) (others[rival.learns] ?? his).push(notes[1]);
      total += notes[0].length + (rival.learns ? 0 : notes[1].length);
      if (rival.noun) lost[rival.noun] += (+(winner !== 0) - lost[rival.noun]) * 0.08;
      const result = (results[rival.name] ??= [0, 0, 0, 0, 0]);
      [1, +(winner === 0), +(winner === 1), seconds, parries[0]].forEach((value, i) => (result[i] += value));
    }
  }
  return { rows: written(his, sizes[0]), hunted: written(others.hunted, sizes[0]), twinned: written(others.twinned, sizes[0]), results };
}

/** How much there is, to find out whether something piles up. */
export const piles = () => ({ things: scene.children.list.length, bodies: world.bodies.size + world.staticBodies.size, textures: Object.keys(scene.textures.list).length, colliders: world.colliders.getActive().length, memory: Math.round(performance.memory.usedJSHeapSize / 1e6) });

/** How often he wins, against every noun and skill, and against the hunter if there is one. */
export function measure({ sizes, now, hunters = [], loose, fury, rounds }) {
  const brain = brainOf(sizes, now);
  const hunts = hunters.map((text) => brainOf(sizes, text));
  const table = {};
  for (const skill of ['beginner', 'average', 'good', 'expert', ...hunts.map((_, i) => `hunter ${i + 1}`)])
    for (const noun of [...CLOSE, ...FAR]) {
      const sum = { wins: 0, losses: 0, seconds: 0, parries: 0, parried: 0, letters: 0, attacks: 0, feints: 0, held: 0, same: 0 };
      const rival = skill.startsWith('hunter') ? { brain: hunts[skill.at(-1) - 1], hunts: true, noun } : { skill, noun };
      for (let i = 0; i < rounds; i++) {
        const { winner, time: seconds, parries, left, attacks } = fight([{ brain, loose, fury }, rival], { seconds: 60, anywhere: false, again: i % 5 > 0 });
        sum.wins += +(winner === 0) / rounds;
        sum.losses += +(winner === 1) / rounds;
        sum.seconds += seconds / rounds;
        sum.parries += parries[0] / rounds;
        sum.parried += parries[1] / rounds;
        sum.letters += left[0] / rounds;
        sum.attacks += attacks.length / rounds;
        sum.feints += attacks.filter(({ feint }) => feint).length / rounds;
        sum.held += attacks.filter(({ feint, held }) => !feint && held > 18).length / rounds;
        sum.same += attacks.filter((attack, k) => k && alike(attack, attacks[k - 1])).length / rounds;
      }
      (table[skill] ??= {})[noun] = sum;
    }
  return table;
}
