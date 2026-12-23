import type Phaser from 'phaser';
import { ATTACKS, poseAt, type Attack } from './attacks';
import { NOUNS } from './config';
import type { NounId } from './nounArt';
import type { Pt } from './pencil';
import { ANIMS, drawSheet, type Anim, type Pose, type StickAnim } from './stickman';

/** Where his near hand is, measured from his shoulders, and which way the noun in it points, in degrees. */
interface Hold {
  hand: Pt;
  grip: number;
  /** His free hand. Without this it moves as it does with nothing in his hands. */
  other?: Pt;
}

/** How he carries a noun. The rest, like a slide or a fall on his back, looks the same with all of them. */
interface Stance {
  stand: Hold;
  run: Hold;
  air: Hold;
  /** Both hands are on it: the far one is this far along it from the near one. */
  both?: number;
  /** Stands with his legs apart, ready to fight. */
  wide?: boolean;
  /** Parries like this. Others are held upright in front of him. */
  guard?: Hold;
}

const STANCES: Record<NounId, Stance> = {
  // On guard with the free arm back. Running, it trails behind him.
  sword: {
    stand: { hand: { x: 15, y: 9 }, grip: -50, other: { x: -14, y: 13 } },
    run: { hand: { x: -13, y: 9 }, grip: 164 },
    air: { hand: { x: 19, y: -5 }, grip: -32, other: { x: -19, y: 1 } },
    wide: true,
  },
  // Too heavy for one hand, so it lies on his shoulder.
  hammer: {
    stand: { hand: { x: 11, y: 9 }, grip: -148 },
    run: { hand: { x: 11, y: 8 }, grip: -152 },
    air: { hand: { x: 11, y: 3 }, grip: -138 },
    both: -8,
  },
  // Drawn back behind his head, the free hand aims.
  boomerang: {
    stand: { hand: { x: -14, y: -7 }, grip: -105, other: { x: 18, y: 3 } },
    run: { hand: { x: -14, y: -4 }, grip: -115, other: { x: 15, y: 7 } },
    air: { hand: { x: -13, y: -10 }, grip: -100, other: { x: 20, y: -3 } },
    wide: true,
  },
  // A walking stick. Running, it is under his arm, and in the air he is ready to open it.
  umbrella: {
    stand: { hand: { x: 15, y: 5 }, grip: 88 },
    run: { hand: { x: 7, y: 11 }, grip: 164 },
    air: { hand: { x: 14, y: -9 }, grip: -74 },
  },
  // Low, in both hands, with the point ahead.
  spear: {
    stand: { hand: { x: 3, y: 13 }, grip: -13 },
    run: { hand: { x: 2, y: 13 }, grip: -4 },
    air: { hand: { x: 4, y: 8 }, grip: 13 },
    both: 15,
    wide: true,
  },
  // Lowered, with a hand on the string. While he stands or jumps he aims with it, see `aiming`.
  bow: {
    stand: { hand: { x: 15, y: 12 }, grip: 32, other: { x: 5, y: 8 } },
    run: { hand: { x: 18, y: 4 }, grip: -14, other: { x: 7, y: 7 } },
    air: { hand: { x: 18, y: 2 }, grip: -14, other: { x: 7, y: 5 } },
  },
  // In both arms in front of him.
  bomb: {
    stand: { hand: { x: 4, y: 13 }, grip: 0, other: { x: 14, y: 18 } },
    run: { hand: { x: 4, y: 11 }, grip: 0, other: { x: 14, y: 16 } },
    air: { hand: { x: 4, y: 4 }, grip: -8, other: { x: 15, y: 9 } },
  },
  // Crouched like a thief. Running, both arms are stretched out behind him.
  dagger: {
    stand: { hand: { x: 16, y: 5 }, grip: -14, other: { x: 11, y: 14 } },
    run: { hand: { x: -19, y: 5 }, grip: 188, other: { x: -17, y: 10 } },
    air: { hand: { x: 17, y: -9 }, grip: 34, other: { x: -20, y: -5 } },
    wide: true,
  },
  // He leans on it like the reaper, and drags it behind him.
  scythe: {
    stand: { hand: { x: 14, y: 3 }, grip: -99 },
    run: { hand: { x: -4, y: 13 }, grip: 196 },
    air: { hand: { x: -5, y: -6 }, grip: -158 },
    both: -13,
  },
  // Rolled up at his side.
  whip: {
    stand: { hand: { x: 13, y: 12 }, grip: 0, other: { x: -14, y: 12 } },
    run: { hand: { x: 12, y: 6 }, grip: 0 },
    air: { hand: { x: 14, y: -14 }, grip: 0, other: { x: -19, y: 2 } },
    wide: true,
  },
  // Always between him and them.
  shield: {
    stand: { hand: { x: 14, y: 5 }, grip: 0, other: { x: -12, y: 14 } },
    run: { hand: { x: 14, y: 6 }, grip: 6 },
    air: { hand: { x: 15, y: 3 }, grip: 12, other: { x: -19, y: 0 } },
    wide: true,
    guard: { hand: { x: 19, y: 0 }, grip: 0, other: { x: 9, y: 2 } },
  },
  // Like the bow, but upright.
  slingshot: {
    stand: { hand: { x: 15, y: 12 }, grip: 20, other: { x: 11, y: 9 } },
    run: { hand: { x: 18, y: 5 }, grip: 0, other: { x: 11, y: 3 } },
    air: { hand: { x: 18, y: 2 }, grip: 0, other: { x: 11, y: 0 } },
  },
  // It runs up and down its string below his hand.
  yoyo: {
    stand: { hand: { x: 17, y: 5 }, grip: 0, other: { x: -11, y: 15 } },
    run: { hand: { x: 13, y: 8 }, grip: 0 },
    air: { hand: { x: 19, y: -8 }, grip: 0, other: { x: -19, y: -2 } },
  },
  // Like someone who writes on a wall. Running, it lies on his shoulder.
  pencil: {
    stand: { hand: { x: 14, y: 4 }, grip: 38 },
    run: { hand: { x: 8, y: 5 }, grip: -160 },
    air: { hand: { x: 15, y: -5 }, grip: 14 },
    both: -10,
    wide: true,
  },
};

const wave = (i: number, n: number, phase = 0) => Math.sin(((i / n + phase) % 1) * Math.PI * 2);
const along = (from: Pt, angle: number, far: number): Pt => ({ x: from.x + Math.cos(angle) * far, y: from.y + Math.sin(angle) * far });
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The same pose with the noun held like this. `sway` moves both hands a little. */
function hold(pose: Pose, { hand, grip, other }: Hold, both: number | undefined, sway: Pt = { x: 0, y: 0 }, tilt = 0): Pose {
  const near = { x: hand.x + sway.x, y: hand.y + sway.y };
  const angle = grip + tilt;
  const free = other ? { x: other.x + sway.x, y: other.y + sway.y } : pose.hands[0];
  return { ...pose, grip: angle, hands: [both === undefined ? free : along(near, radians(angle), both), near] };
}

/** How far his bow arm reaches, and where his shoulder is while he aims. */
export const BOW = { reach: 21, shoulder: { x: 0.5, y: -44 } };
/** The bow is drawn for every so many degrees, from straight up to straight down. */
export const AIM_STEP = 15;

/** What the drawings of one direction show: he aims, breathes, and pulls. */
export const AIM_FRAMES = { aim: 0, breathe: 1, pull: 2, count: 3 };

/** One arm holds the bow, the other one draws the string. */
function aiming(feet: [Pt, Pt]): Anim {
  const frames: Pose[] = [];
  for (let angle = -90; angle <= 90; angle += AIM_STEP) {
    for (const [far, down, lean] of [[8, 0, 0.03], [8.5, 0.8, 0.03], [-6, 1, -0.1]]) {
      const from = { x: 0, y: 0 };
      frames.push({ hip: { x: lean < 0 ? -2 : 0, y: -26 + down }, lean, feet, grip: angle, hands: [along(from, radians(angle), far), along(from, radians(angle), BOW.reach)] });
    }
  }
  return { fps: 4, frames };
}

/** The attacks of a noun: its strikes to the side one after another, up, and down. `:air` is the same one while he jumps. */
export type AttackName = `side${number}` | 'up' | 'down';
type AttackAct = AttackName | `${AttackName}:air`;
export type Act = StickAnim | 'aim' | 'airAim' | AttackAct;

const isAttack = (act: Act): act is AttackAct => /^(side\d|up|down)(:air)?$/.test(act);

export function attackOf(noun: NounId | undefined, name: string): Attack | undefined {
  const moves = noun && ATTACKS[noun];
  if (!moves) return undefined;
  if (name.startsWith('side')) return moves.side[Number(name[4])];
  return name.startsWith('up') ? moves.up : moves.down;
}

/** About thirty drawings a second, however long the attack takes. */
const drawingsOf = (noun: NounId) => Math.min(11, Math.max(7, Math.round(NOUNS[noun].time * 30)));

/** The moment of the attack that this drawing shows. */
export const momentOf = (noun: NounId, drawing: number) => (drawing + 0.5) / drawingsOf(noun);

/** Which drawing belongs to this moment. */
export const drawingAt = (noun: NounId, at: number) => Math.min(drawingsOf(noun) - 1, Math.floor(at * drawingsOf(noun)));

/** What he does in his own way with this noun. For anything else he looks the same as always. */
function animOf(noun: NounId, act: Act): Anim | undefined {
  const { stand, run, air, both, wide, guard } = STANCES[noun];
  const change = ({ fps, frames }: Anim, how: (pose: Pose, i: number) => Pose): Anim => ({ fps, frames: frames.map(how) });
  if (isAttack(act)) {
    const attack = attackOf(noun, act);
    return attack && { fps: 30, frames: Array.from({ length: drawingsOf(noun) }, (_, i) => poseAt(attack, momentOf(noun, i), act.endsWith(':air') || act === 'down')) };
  }
  switch (act) {
    case 'idle':
      return change(ANIMS.idle, (pose, i) => {
        const legs: Pose = wide ? { ...pose, hip: { x: 0, y: pose.hip.y + 2 }, feet: [{ x: -13, y: 0 }, { x: 12, y: 0 }] } : pose;
        return hold(legs, stand, both, { x: 0, y: wave(i, 4) * 0.7 }, wave(i, 4) * 1.5);
      });
    case 'run':
      return change(ANIMS.run, (pose, i) => hold(pose, run, both, { x: wave(i, 8) * 1.4, y: Math.abs(wave(i, 8)) * -1.8 }, wave(i, 8, 0.25) * 4));
    case 'jump':
      return change(ANIMS.jump, (pose, i) => hold(pose, air, both, { x: 0, y: -i }));
    case 'fall':
      return change(ANIMS.fall, (pose, i) => hold(pose, air, both, { x: 0, y: -2 - i }, -5));
    case 'land':
      return change(ANIMS.land, (pose) => hold(pose, run, both, { x: 0, y: 1 }));
    case 'skid':
      return change(ANIMS.skid, (pose, i) => hold(pose, run, both, { x: 0, y: i }));
    case 'parry':
      if (guard) return change(ANIMS.parry, (pose, i) => hold(pose, guard, both, { x: i, y: 0 }));
      return both === undefined ? undefined : change(ANIMS.parry, (pose) => hold(pose, { hand: pose.hands[1], grip: pose.grip }, both));
    case 'aim':
    case 'airAim':
      if (noun !== 'bow' && noun !== 'slingshot') return undefined;
      return aiming(act === 'aim' ? [{ x: -13, y: 0 }, { x: 12, y: 0 }] : [{ x: -9, y: -3 }, { x: 9, y: -13 }]);
    default:
      return undefined;
  }
}

/** Everything he may do with this noun, the most common things first. */
function actsOf(noun: NounId): Act[] {
  const sides = ATTACKS[noun]?.side.map((_, i): AttackName => `side${i}`) ?? [];
  return ['idle', 'run', 'jump', 'fall', 'aim', 'airAim', ...sides, ...sides.map((name): Act => `${name}:air`), 'up', 'down', 'up:air', 'land', 'skid', 'parry'];
}

const nameOf = (noun: NounId, act: Act) => `${noun}:${act}`;
const sheetOf = (name: string) => `stickman:${name}`;

/** What is not drawn yet, or only in part. */
const waiting = new Map<string, Generator<void>>();

/** From now on `drawSome` draws him with these nouns too. */
export function prepareStances(scene: Phaser.Scene, nouns: NounId[]): void {
  for (const noun of nouns) for (const act of actsOf(noun)) prepare(scene, noun, act);
}

function prepare(scene: Phaser.Scene, noun: NounId, act: Act): Generator<void> | undefined {
  const name = nameOf(noun, act);
  if (waiting.has(name)) return waiting.get(name);
  const anim = scene.anims.exists(name) ? undefined : animOf(noun, act);
  if (!anim) return undefined;
  const drawing = drawSheet(scene, sheetOf(name), { [name]: anim });
  waiting.set(name, drawing);
  return drawing;
}

/** Goes on drawing for about so many milliseconds. A little in every frame, so nobody notices. */
export function drawSome(ms: number): void {
  const until = performance.now() + ms;
  for (const [name, drawing] of waiting) {
    while (!drawing.next().done) if (performance.now() > until) return;
    waiting.delete(name);
  }
}

/** The name of the animation of this act with this noun in his hand. If it is not drawn yet, that happens now. */
export function animFor(scene: Phaser.Scene, act: Act, noun: NounId | undefined): string {
  if (!noun) return act;
  const name = nameOf(noun, act);
  if (scene.anims.exists(name)) return name;
  const drawing = prepare(scene, noun, act);
  if (!drawing) return act;
  while (!drawing.next().done);
  waiting.delete(name);
  return name;
}

/** Forgets the drawings of the nouns he does not carry any more. Only while nobody shows them. */
export function forgetStances(scene: Phaser.Scene, carried: NounId[]): void {
  for (const noun of Object.keys(STANCES) as NounId[]) {
    if (carried.includes(noun)) continue;
    for (const act of actsOf(noun)) {
      const name = nameOf(noun, act);
      waiting.delete(name);
      if (scene.anims.exists(name)) scene.anims.remove(name);
      if (scene.textures.exists(sheetOf(name))) scene.textures.remove(sheetOf(name));
    }
  }
}
