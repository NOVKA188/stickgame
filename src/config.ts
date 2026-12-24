/** One notebook line = one tile. Platform tops always sit on a ruled line. */
export const TILE = 40;

/** How much of the world the camera shows, in world pixels. Smaller numbers zoom in. */
export const VIEW_W = 800;
export const VIEW_H = 450;

/** The world is a row of notebook pages, each this many tiles wide. */
export const PAGE_COLS = 32;

/**
 * How the stick man moves. Distances are world pixels (40 = one tile), times are seconds.
 * These are the numbers to play with if you want the game to feel different.
 */
export const MOVE = {
  runSpeed: 290,
  groundAccel: 2600,
  groundFriction: 2400,
  /** Used while pressing against the current direction, so turning feels snappy. */
  turnAccel: 4600,
  airAccel: 1900,
  airFriction: 700,

  /** Height of a full jump. 140 clears a step of 3 tiles. */
  jumpHeight: 140,
  /** Letting go of jump early keeps this share of the upward speed (short hop). */
  jumpCut: 0.42,
  gravity: 1850,
  /** Gravity is stronger on the way down, so jumps do not feel floaty. */
  fallGravity: 2350,
  /** Keep below 960: faster than 16 px per physics step can pass through a platform. */
  maxFallSpeed: 820,

  /** You can still jump this long after walking off an edge. */
  coyoteTime: 0.09,
  /** A jump pressed this long before landing still counts. */
  jumpBuffer: 0.12,
  /** How long rulers are ignored after pressing down on one. */
  dropTime: 0.16,

  /** How fast he slides down a wall while holding towards it. */
  wallSlideSpeed: 120,
  /** Height of a wall jump, and how fast it throws him away from the wall. */
  wallJumpHeight: 118,
  wallJumpPush: 270,
  /** He keeps flying away from the wall this long, whatever keys are held. */
  wallJumpLock: 0.13,

  /**
   * Faster than he can run, from a slide, a wall kick or a parry, he loses speed this slowly while he keeps
   * holding that way. In the air it hardly fades, so jumping again right after landing keeps it.
   */
  speedLossGround: 1100,
  speedLossAir: 150,
  /** Nothing makes him faster than this. */
  topSpeed: 760,
  /** Hitting a wall and jumping off within this time throws him back as fast as he came. */
  wallKickTime: 0.13,
  /** If the wall ends this soon after he hit it, he flies on as if it was never there. */
  wallKeepTime: 0.07,
  /** Hitting a ceiling corner by this many pixels or less slips him around it. */
  cornerSlip: 9,
};

/** Health is a word. Every hit erases a letter, so a longer word means more health. */
export const HEALTH = {
  word: 'health',
  /** After a hit nothing can hurt him for this long. */
  safeTime: 1.3,
  /** How long a hit knocks him out of control. */
  knockTime: 0.22,
};

/** Right mouse button. A hit during the window is blocked, wherever it comes from, and the attacker is dizzy or gets it back. */
export const PARRY = {
  /** 8 of the 60 steps in a second. */
  window: 0.13,
  /** After a parry that blocked nothing, he cannot attack for this long, and not parry again until the cooldown is over. */
  rest: 0.25,
  cooldown: 0.9,
  /** Blocking in the air throws him this high. */
  launchHeight: 170,
  /** Nothing can hurt him for this long after blocking a hit. */
  safeTime: 0.4,
  /** How long the attacker is dizzy. Hits on a dizzy enemy count double. */
  dizzyTime: 1.8,
  /**
   * A swing of a close-range noun parries too, but only attackers who have a noun themselves. It has to go to the side
   * they are on, and start to cut around the moment they hit: from this long before until this long after it.
   */
  beforeCut: 0.05,
  afterCut: 0.06,
  /** Swinging again and again does not parry: he has to wait this long after a swing. */
  freshAfter: 0.2,
};

/** Two stick men against each other. */
export const DUEL = {
  /** A hit never erases more letters than this. */
  letters: 2,
  /** After a hit nothing can hurt him for this long, or until he swings. */
  safeTime: 1.2,
  /** Whose swing is parried cannot do anything for this long. */
  stagger: 0.55,
  /** Two swings that meet throw both back this fast, and hold them for this long. */
  clash: 250,
  clashTime: 0.12,
  /** Whoever swings a bit later, but in time, parries the other one. Within so many seconds it is a clash. */
  same: 0.035,
  /**
   * So long the fencer draws back before he swings, for everyone to see: calm, and with a fury of 1.
   * He can hold his sword there for up to `holds` longer, so nobody knows when it comes.
   */
  warns: [0.2, 0.15],
  holds: 0.36,
  /** When his rival is this near he does not lunge. Then he draws back only this share of the time, and never holds it. */
  near: 90,
  nearShare: 0.5,
  /** Then he lunges forward with the cut, so fast and for so long. */
  lunge: 620,
  lungeTime: 0.15,
  /** After a lunge he needs this long before the next one, calm and with a fury of 1. This is the moment to hit him. */
  rests: [0.32, 0.17],
  /** While he draws back he can also stop, to lure out a parry. Not before this moment, and then he can swing again this soon. */
  feintAfter: 0.08,
  feintRest: 0.12,
  /** Standing in the same spot pushes them apart, this much faster with every step. */
  apart: 45,
  /** His fury goes from 0 to `most`. Every round he loses makes him faster, and every round he wins calms him down a bit. He never fights worse than he can. */
  fury: { first: 0.2, lost: 0.2, won: 0.08, most: 2 },
  /** The next round begins this many milliseconds after the last letter is gone. */
  pause: 1500,
};

/** The "slide" verb, and what the adverbs do to it. */
export const SLIDE = {
  speed: 430,
  /** "quickly" multiplies its speed. */
  quickly: 1.6,
  time: 0.45,
  /** Speed when he has to keep going because the ceiling is too low to stand up. */
  underCeiling: 230,
  rest: 0.12,
  /** Used in the air it is a dive: straight ahead at slide speed and down this fast, into a slide. */
  diveSpeed: 430,
  /** A jump out of a slide keeps its whole speed and adds this, so one slide jump after another gets faster. */
  jumpBoost: 70,
  /** Jumping off in the last moment of a slide does not wear the verb. */
  freeJumpTime: 0.13,
  /** "upwards": how fast he goes up, for how long out of the air and along a wall, and what is left at the end. */
  riseSpeed: 460,
  riseTime: 0.26,
  climbTime: 0.38,
  riseEnd: 210,
  /** "dangerously": how much it hurts to be slid into. */
  damage: 2,
};

/** The "vanish" verb: he is erased, and drawn again further on. */
export const VANISH = {
  range: 175,
  time: 0.15,
  /** "quickly" and "upwards". */
  quickRange: 270,
  quickTime: 0.05,
  upRange: 165,
  /** "forever": he walks around erased until Shift or a strike, but no longer than this. */
  longest: 3,
  /** Nothing can hurt him for this long after he is back. With "safely" it is much longer. */
  safeTime: 0.12,
  /** "dangerously": how far around him it hurts when he comes back, and how much. */
  reach: 76,
  damage: 2,
  rest: 0.25,
};

/** The "spin" verb: he whirls around with his noun. It hits everyone near him and stops shots. */
export const SPIN = {
  time: 0.5,
  /** A new hit this often. */
  beat: 0.2,
  /** "quickly": how much faster he moves, and how often it hits. */
  quickly: 1.6,
  quickBeat: 0.14,
  /** How far it reaches with nothing in his hand. */
  reach: 20,
  /** He falls this slowly while he spins. "upwards" lifts him this fast instead. */
  fall: 110,
  rise: 330,
  rest: 0.15,
};

/** The "fold" verb: he is a paper plane. Going down makes it faster, and going up costs that speed again. Angles are in degrees, and more is down. */
export const FOLD = {
  time: 2.2,
  /** How fast it is when it begins, and from the ground a bit faster and this steep. */
  speed: 400,
  liftOff: 540,
  liftAngle: -40,
  /** How steep it can go up (W) and down (S), and where it points without them. */
  up: -58,
  down: 60,
  glides: 7,
  /** How fast it turns there, in degrees in a second, and how fast it goes back to its glide by itself. */
  turns: 210,
  settles: 90,
  /** How much faster it gets on its way down in a second, and what the air takes away. */
  weight: 980,
  drag: 0.34,
  /** Slower than this it drops its nose. */
  stall: 150,
  /** How fast the wind lifts it. */
  wind: 280,
  quickly: 1.5,
  /** "upwards": it climbs this steep by itself, for so long. */
  climbs: -30,
  climbTime: 1.25,
  /** "dangerously": how much its tip hurts, and how soon it hits again. */
  damage: 2,
  beat: 0.3,
  rest: 0.18,
};

/** The "pull" verb: a thread that catches walls, rulers and enemies. */
export const PULL = {
  range: 330,
  /** How fast the thread flies, and how fast it pulls. */
  throws: 2300,
  speed: 680,
  /** "quickly" multiplies all of these. */
  quickly: 1.45,
  /** It also catches what is this far beside the cursor, in radians. */
  aside: 0.2,
  /** An enemy that is light enough comes to him instead. It stops this far away, and is dizzy for so long. */
  stops: 52,
  dizzyTime: 0.8,
  /** "upwards": how high he is thrown when he gets there. */
  throwHeight: 190,
  /** "dangerously" */
  damage: 2,
  longest: 1.2,
  rest: 0.16,
  /** The thread caught nothing: he has it back after this long. That does not wear the verb. */
  missed: 0.3,
};

/** The "undo" verb: everything he did in the last seconds, backwards. */
export const UNDO = {
  /** How many seconds it takes back, and how long that looks. */
  back: 2.5,
  time: 0.36,
  quickTime: 0.12,
  /** "forever": it goes on until Shift, this many times as fast as time. This is all he can remember, in seconds. */
  pace: 5,
  remembers: 9,
  /** How many letters come back at most. */
  letters: 2,
  safeTime: 0.25,
  throwHeight: 170,
  damage: 2,
  rest: 0.4,
};

/** What adverbs do to every verb. */
export const ADVERBS = {
  /** "twice": the second time costs nothing if it comes this soon after the first. */
  again: 1.4,
  /** "safely": nothing can hurt him during the verb, and for this long after it. */
  safeAfter: 0.35,
  safeAfterVanish: 1.1,
};

export interface NounSize {
  /** How far it reaches from his hand, and how thick it is. */
  length: number;
  width: number;
  damage: number;
}

export interface NounKind {
  /** Seconds a swing takes. */
  time: number;
  /** The part of the swing that hits, from 0 to 1. */
  hits: [number, number];
  /** How hard it pushes enemies. 1 = the sword. */
  push: number;
  /** What it hits: a wide arc in front of him, only a straight line, or both sides. */
  shape?: 'arc' | 'line' | 'round';
  plain: NounSize;
  big: NounSize;
}

/** The nouns he can hold, plain and with the adjective "BIG". */
export const NOUNS = {
  sword: { time: 0.26, hits: [0.2, 0.85], push: 1, plain: { length: 34, width: 6, damage: 1 }, big: { length: 66, width: 13, damage: 2 } },
  hammer: { time: 0.5, hits: [0.4, 0.85], push: 1.7, plain: { length: 42, width: 17, damage: 2 }, big: { length: 64, width: 27, damage: 4 } },
  boomerang: { time: 0.2, hits: [0.3, 0.7], push: 0.8, plain: { length: 27, width: 8, damage: 1 }, big: { length: 44, width: 13, damage: 2 } },
  umbrella: { time: 0.28, hits: [0.2, 0.85], push: 1.3, plain: { length: 40, width: 9, damage: 1 }, big: { length: 62, width: 13, damage: 2 } },
  spear: { time: 0.3, hits: [0.22, 0.75], push: 1.1, shape: 'line', plain: { length: 72, width: 7, damage: 1 }, big: { length: 104, width: 12, damage: 2 } },
  bow: { time: 0.38, hits: [0.3, 0.7], push: 0.6, plain: { length: 20, width: 40, damage: 1 }, big: { length: 27, width: 58, damage: 2 } },
  bomb: { time: 0.24, hits: [0.3, 0.7], push: 1.8, plain: { length: 21, width: 20, damage: 3 }, big: { length: 31, width: 30, damage: 5 } },
  dagger: { time: 0.22, hits: [0.2, 0.85], push: 0.6, plain: { length: 23, width: 5, damage: 1 }, big: { length: 46, width: 10, damage: 2 } },
  scythe: { time: 0.58, hits: [0.28, 0.75], push: 1.2, shape: 'round', plain: { length: 52, width: 7, damage: 2 }, big: { length: 76, width: 11, damage: 4 } },
  whip: { time: 0.32, hits: [0.42, 0.72], push: 0.9, shape: 'line', plain: { length: 108, width: 4, damage: 1 }, big: { length: 150, width: 7, damage: 2 } },
  shield: { time: 0.32, hits: [0.2, 0.75], push: 2, plain: { length: 24, width: 46, damage: 1 }, big: { length: 34, width: 64, damage: 2 } },
  slingshot: { time: 0.5, hits: [0.3, 0.7], push: 0.5, plain: { length: 15, width: 22, damage: 1 }, big: { length: 21, width: 32, damage: 2 } },
  yoyo: { time: 0.22, hits: [0.3, 0.7], push: 0.4, plain: { length: 16, width: 19, damage: 1 }, big: { length: 24, width: 30, damage: 2 } },
  pencil: { time: 0.4, hits: [0.3, 0.7], push: 0.8, plain: { length: 42, width: 8, damage: 1 }, big: { length: 62, width: 13, damage: 2 } },
} satisfies Record<string, NounKind>;

/** A strike down in the air bounces him this high off whatever it hits. */
export const BOUNCE_HEIGHT = 104;

/** What the other adjectives do to a noun. */
export const ADJECTIVES = {
  /** "BIG": swings take this much longer. "light": they take this share of the time. */
  bigTime: 1.25,
  lightTime: 0.55,
  /** "bouncy": how high a strike down throws him, also off the ground, and how much harder it pushes. */
  bouncyHeight: 185,
  bouncyPush: 1.6,
  /** "sticky": enemies cannot move or attack for this long. */
  stickyTime: 2,
  /** "double": the second hit follows this soon after the first. */
  doubleAfter: 0.14,
  /** "burning": how often, and how long after each other, a burning enemy loses one more health. */
  burns: 3,
  burnTime: 0.6,
  /** An enemy that caught fire from another one cannot do so again for this long. */
  fireproof: 5,
  /** "hungry": this much damage gives him a letter back. Damage to a boss counts only this share. */
  hunger: 12,
  bossFood: 0.4,
  /** "electric": the hit jumps on to so many enemies, this far away, with this share of the damage. Alone, the enemy itself gets less than that. */
  jumps: 2,
  jumpReach: 200,
  jumpShare: 0.75,
  aloneShare: 0.5,
  aloneAfter: 0.24,
  /** "magnetic": how far away it pulls enemies to a noun he swings and how fast, and how what he throws turns to them: from this far away, so many radians in a second. */
  magnetReach: 125,
  magnetPull: 260,
  /** Heavy ones and bosses do not move. They pull his noun, so it hits them this much harder. */
  clings: 1.3,
  /** So far in front of him a hit holds them. */
  holds: 50,
  seeks: 210,
  seekTurn: 6.5,
  /** "angry": every letter that is gone makes it hit this much harder. */
  rage: 0.35,
  /** "lucky": how often a hit counts more and how much, and how much more likely enemies lose a word. */
  luck: 0.25,
  luckyHit: 3,
  luckyDrop: 1.7,
};

/** The hammer, struck down in the air, slams the ground: this far to both sides. */
export const SLAM = { reach: 88, bigReach: 130, time: 0.1 };

/** The thrown boomerang. `range` is how far it flies before it turns around. */
export const BOOMERANG = { speed: 900, range: 235, bigRange: 320, returnSpeed: 960, bouncyTime: 1.3 };

/** What the bow shoots. A bouncy arrow flies on from this many walls, a BIG one goes through enemies. */
export const ARROW = { speed: 780, gravity: 170, time: 1.3, bounces: 3 };

/** The three paper balls of the slingshot. They fan out this much, in radians, and bounce off so many walls. After a shot he needs `rest` seconds for new ones. */
export const BALL = { speed: 640, gravity: 900, time: 0.62, bounces: 1, spread: 0.3, rest: 0.45 };

/** The dagger hits this many times as hard from behind. */
export const BACKSTAB = 2;

/** The shield keeps off what comes from the front, and then it needs this long. */
export const SHIELD_REST = 3;

/** The yo-yo stays at the cursor for as long as he holds the button, but not shorter than `least` and not longer than `time`. It hits again after every `beat`. */
export const YOYO = { speed: 900, range: 190, bigRange: 250, least: 0.26, time: 1.7, beat: 0.42 };

/** What the pencil draws: a line of this length that he can stand on for a while. In the air he can draw so many before he has to land. */
export const LINE = { length: 112, bigLength: 176, range: 205, time: 2.6, bigTime: 3.6, inAir: 2 };

/** Two attacks belong together when the next one follows this soon. */
export const COMBO_TIME = 0.45;

/** The bomb. `speed` is the hardest he can throw it. It goes off by itself, or as soon as it touches an enemy, and throws him up if he stands close. The next one takes him `rest` seconds. */
export const BOMB = { speed: 700, gravity: 1500, fuse: 0.95, lightFuse: 0.5, rest: 0.6, reach: 84, bigReach: 122, throwsHim: 215 };

/** What the ground of the later levels does to him (see levels.ts for the letters). */
export const TERRAIN = {
  /** White-out is slippery: he speeds up and slows down this much slower, and slides go this much longer. */
  slippery: 0.13,
  slideShare: 0.45,
  /** Rubber throws him this high, and this high with Space held. Below this speed it does nothing. */
  rubber: 120,
  rubberHeld: 235,
  rubberFrom: 150,
  /** Ink: how fast he sinks and swims, how fast one stroke takes him up, and how soon the next one can follow. */
  sink: 105,
  swim: 215,
  stroke: 330,
  strokeRest: 0.2,
  /** Wind: how fast it lifts him while he holds Space, how fast with the umbrella open, and how slowly he falls in it. */
  lift: 330,
  umbrellaLift: 470,
  windFall: 130,
  /** A sticky note: how long it holds him before it comes off, and how long until there is a new one. */
  noteTime: 0.55,
  noteBack: 2.2,
  /** Pencil tips throw him up this fast. */
  tipThrow: 430,
};

/** How many rows below the surface what swims in the ink still looks darker. */
export const ROWS_OF_INK = 3;

/** Holding Space in the air with the umbrella: how fast he comes down, and how far from straight above a hit is still kept off, in degrees. */
export const FLOAT = { speed: 95, big: 72, light: 58, covers: 68 };

/** How many different words he can carry. The rest has to stay where it is. */
export const MAX_WORDS = 6;

/** Words that enemies wear. Each one changes what they can do (see Mob.ts), and they may lose it when they are beaten. */
export const WORN = {
  /** How likely an enemy wears a word: in the first level, in the second, and so on. */
  chance: [0.3, 0.45, 0.5, 0.55],
  /** How likely it drops the word it wears. */
  drop: 0.6,
  /** "BIG": how much bigger, and how many times the health. */
  bigSize: 1.4,
  bigHealth: 2,
  /** "quickly": it warns and rests in this share of the time. */
  quickly: 0.65,
  /** "light": it hops away from a strike, and needs this many seconds before it can do that again. */
  dodgeRest: 2.4,
  /** "bouncy": how fast it hops up. */
  hop: 370,
  /** "sticky": how long he can hardly move after it hit him, and the share of his speed that is left. */
  stickyTime: 1.5,
  stickySpeed: 0.4,
  /** "dangerously": how many letters its hits erase. */
  letters: 2,
  /** "forever": how long it lies there before it gets up again, once, with half of its health. */
  downTime: 1.1,
  /** "angry": once it was hurt, it warns and rests in this share of the time. */
  rage: 0.5,
  /** "magnetic": from how far away it pulls him while it warns and attacks, and how fast. */
  magnetReach: 190,
  magnetPull: 125,
  /** "electric": for so long he cannot use his noun after it hit him. */
  numbTime: 1.3,
  /** "lucky": how often a hit misses it. */
  luck: 0.3,
  /** "double": how big the two are that it splits into. Each has half of its health. */
  smallSize: 0.72,
  /** "hungry": how much health a hit gives it. */
  feeds: 2,
};

export const COLORS = {
  paper: '#fbf7ec',
  ruledLine: '#a8c3e2',
  marginLine: '#e59a9a',
  /** Music paper. */
  stave: '#b9bccb',
  /** Graphite, as "r,g,b". */
  pencil: '24,24,30',
};

/** How hard every pencil line is pressed. 1 = normal, higher = darker. */
export const PENCIL_DARKNESS = 1.5;

/**
 * Texture and canvas pixels per world pixel, picked once from the window size so that
 * pencil lines stay sharp on big or high-density screens. Always a multiple of 0.5.
 */
export const RES = (() => {
  const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H) * window.devicePixelRatio;
  return Math.min(2.5, Math.max(1, Math.ceil(fit * 2) / 2));
})();
