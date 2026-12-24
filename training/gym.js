// Runs in the browser: duels with the real code of the game, but without drawing anything, so they are a hundred times faster.
import Phaser from 'phaser';
import { Duel } from '../src/Duel';
import { DUEL } from '../src/config';
import { Head } from '../src/Head';
import { level } from '../src/level';
import { Player } from '../src/Player';
import { words, WordBook } from '../src/words';
import { MadeUpPlayer } from './players';

const CLOSE = ['sword', 'hammer', 'umbrella', 'spear', 'dagger', 'scythe', 'whip', 'shield'];
const FAR = ['boomerang', 'bow', 'bomb', 'slingshot', 'yoyo', 'pencil'];
const STEP = 1000 / 60;

/** What he learns from. A letter counts more when it is his own, so he is careful. */
const GOOD = { hit: 1, hurt: -1.2, parry: 1.2, parried: -0.8, stop: 0.1, win: 2, lose: -2, away: -0.01 };

const between = (a, b) => a + Math.random() * (b - a);
const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
const nothing = () => {};

let world;
let scene;
let steps = 0;
let time = performance.now();
let men;
/** What stays between two duels. Everything else is swept away, nobody else would do it. */
let lasting;
const heads = [new Head(), new Head()];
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
  prepare(noun, head, x, facing, health) {
    this.warns = head instanceof Head ? DUEL.warns : 0;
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
  });
}

/** The weights of a network, as base64. */
const brainOf = (sizes, text) => ({ sizes, weights: new Float32Array(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer) });

/** One duel. Both sides are `{ brain, loose }` or `{ skill, noun }`. Whoever is in `learns` gets notes about what was good and bad. */
function fight(sides, { learns = [], seconds = 30, health = [6, 6], anywhere = true } = {}) {
  const notes = [[], []];
  const { room } = level;
  const gap = anywhere ? between(60, 600) : 480;
  const middle = anywhere ? between(room.left + 30 + gap / 2, room.right - 30 - gap / 2) : (room.left + room.right) / 2;
  const way = Math.random() < 0.5 ? 1 : -1;
  sides.forEach(({ brain, loose = 1, skill, noun = 'sword' }, i) => {
    const head = skill ? player : heads[i];
    if (skill) head.start(skill);
    else {
      Object.assign(head, { brain, loose, memory: [], steps: Math.floor(Math.random() * 4) });
      head.down.clear();
      head.onDecide = learns.includes(i) ? (senses, choices) => notes[i].push({ senses, choices, good: 0 }) : undefined;
    }
    men[i].prepare(noun, head, middle + (i ? way : -way) * (gap / 2), i ? -way : way, health[i]);
  });
  const good = (i, amount) => {
    if (notes[i].length) notes[i].at(-1).good += amount;
  };
  const left = men.map((man) => man.health);
  const parries = [0, 0];
  const stops = [0, 0];
  const start = steps;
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
        good(i, lost * GOOD.hurt);
        good(1 - i, lost * GOOD.hit);
      }
      if (man.parries > parries[i]) {
        good(i, GOOD.parry);
        good(1 - i, GOOD.parried);
      }
      if (man.stops > stops[i]) good(i, GOOD.stop);
      parries[i] = man.parries;
      stops[i] = man.stops;
    });
    const far = Math.abs(men[0].x - men[1].x);
    if ((steps - start) % 4 === 0 && far > 140) for (const i of [0, 1]) good(i, GOOD.away * Math.min(1, (far - 140) / 300));
  }
  const alive = men.map((man) => man.alive);
  for (const man of men) man.placeAt(500, room.floor);
  for (const thing of scene.children.list.filter((one) => !lasting.has(one))) thing.destroy();
  const winner = alive[0] === alive[1] ? -1 : alive[0] ? 0 : 1;
  if (winner >= 0) {
    good(winner, GOOD.win);
    good(1 - winner, GOOD.lose);
  }
  return { winner, time: (steps - start) / 60, left, parries, notes };
}

/** Duels until there are `count` decisions to learn from. Every row: what he saw, what he chose, how good it was, whether it was the last one. */
export function practise({ sizes, now, old, count, shares }) {
  const brain = brainOf(sizes, now);
  const others = old.map((text) => brainOf(sizes, text));
  const all = [];
  const results = {};
  let total = 0;
  while (total < count) {
    const health = Math.random() < 0.5 ? [6, 6] : [1, 1].map(() => 1 + Math.floor(Math.random() * 6));
    const dice = Math.random();
    let rival = { skill: oneOf(['beginner', 'average', 'average', 'good', 'good', 'good']) };
    rival.noun = oneOf(Math.random() < 0.45 ? CLOSE : FAR);
    if (dice < shares.self) rival = { brain };
    else if (dice < shares.self + shares.old) rival = { brain: oneOf(others) };
    const self = rival.brain === brain;
    const { winner, time: seconds, parries, notes } = fight([{ brain }, rival], { learns: self ? [0, 1] : [0], health });
    for (const list of notes) {
      if (list.length) all.push(list);
      total += list.length;
    }
    const result = (results[self ? 'himself' : rival.skill ? `${rival.skill} ${CLOSE.includes(rival.noun) ? 'close' : 'far'}` : 'old'] ??= [0, 0, 0, 0, 0]);
    [1, +(winner === 0), +(winner === 1), seconds, parries[0]].forEach((value, i) => (result[i] += value));
  }
  const width = sizes[0] + 6;
  const rows = new Float32Array(total * width);
  let at = 0;
  for (const list of all) {
    list.forEach(({ senses, choices, good }, i) => {
      rows.set(senses, at);
      rows.set([...choices, good, +(i === list.length - 1)], at + sizes[0]);
      at += width;
    });
  }
  const bytes = new Uint8Array(rows.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { rows: btoa(text), results };
}

/** How much there is, to find out whether something piles up. */
export const piles = () => ({ things: scene.children.list.length, bodies: world.bodies.size + world.staticBodies.size, textures: Object.keys(scene.textures.list).length, colliders: world.colliders.getActive().length, memory: Math.round(performance.memory.usedJSHeapSize / 1e6) });

/** How often he wins, against every noun and skill. */
export function measure({ sizes, now, loose, rounds }) {
  const brain = brainOf(sizes, now);
  const table = {};
  for (const skill of ['beginner', 'average', 'good'])
    for (const noun of [...CLOSE, ...FAR]) {
      const sum = { wins: 0, losses: 0, seconds: 0, parries: 0, parried: 0, letters: 0 };
      for (let i = 0; i < rounds; i++) {
        const { winner, time: seconds, parries, left } = fight([{ brain, loose }, { skill, noun }], { seconds: 60, anywhere: false });
        sum.wins += +(winner === 0) / rounds;
        sum.losses += +(winner === 1) / rounds;
        sum.seconds += seconds / rounds;
        sum.parries += parries[0] / rounds;
        sum.parried += parries[1] / rounds;
        sum.letters += left[0] / rounds;
      }
      (table[skill] ??= {})[noun] = sum;
    }
  return table;
}
