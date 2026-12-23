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
  plain: NounSize;
  big: NounSize;
}

/** The nouns he can hold, plain and with the adjective "BIG". */
export const NOUNS = {
  sword: { time: 0.26, hits: [0.2, 0.85], push: 1, plain: { length: 34, width: 6, damage: 1 }, big: { length: 66, width: 13, damage: 2 } },
  hammer: { time: 0.5, hits: [0.4, 0.85], push: 1.7, plain: { length: 42, width: 17, damage: 2 }, big: { length: 64, width: 27, damage: 3 } },
  boomerang: { time: 0.2, hits: [0.3, 0.7], push: 0.8, plain: { length: 27, width: 8, damage: 1 }, big: { length: 44, width: 13, damage: 2 } },
  umbrella: { time: 0.28, hits: [0.2, 0.85], push: 1.3, plain: { length: 40, width: 9, damage: 1 }, big: { length: 62, width: 13, damage: 2 } },
} satisfies Record<string, NounKind>;

/** A strike down in the air bounces him this high off whatever it hits. */
export const BOUNCE_HEIGHT = 104;

/** What the other adjectives do to a noun. */
export const ADJECTIVES = {
  /** "light": swings take this share of the time. */
  lightTime: 0.6,
  /** "bouncy": how high a strike down throws him, also off the ground, and how much harder it pushes. */
  bouncyHeight: 185,
  bouncyPush: 1.6,
  /** "sticky": enemies cannot move or attack for this long. */
  stickyTime: 1.6,
};

/** The hammer, struck down in the air, slams the ground: this far to both sides. */
export const SLAM = { reach: 88, bigReach: 130, time: 0.1 };

/** The thrown boomerang. `range` is how far it flies before it turns around. */
export const BOOMERANG = { speed: 620, range: 235, bigRange: 320, returnSpeed: 640, bouncyTime: 1.3 };

/** Holding Space in the air with the umbrella: how fast he comes down, and how far from straight above a hit is still kept off, in degrees. */
export const FLOAT = { speed: 95, big: 72, light: 58, covers: 68 };

/** How many different words he can carry. The rest has to stay where it is. */
export const MAX_WORDS = 6;

/** Words that enemies wear. Each one changes what they can do (see Mob.ts), and they may lose it when they are beaten. */
export const WORN = {
  /** How likely an enemy wears a word: in the first level, in the second, and so on. */
  chance: [0.3, 0.45],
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
};

export const COLORS = {
  paper: '#fbf7ec',
  ruledLine: '#a8c3e2',
  marginLine: '#e59a9a',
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
