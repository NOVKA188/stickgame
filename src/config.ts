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

/** Right mouse button. A hit during the window is blocked, and the attacker is dizzy or gets it back. */
export const PARRY = {
  window: 0.22,
  /** After a parry that blocked nothing, he cannot parry or attack for this long. */
  rest: 0.32,
  /** How far off the aim a hit may come from, in degrees. 45 would leave no overlap between two directions. */
  spread: 68,
  /** Blocking in the air throws him the other way: this high when he blocks below him, this fast to the side. */
  launchHeight: 170,
  launchSpeed: 540,
  /** Nothing can hurt him for this long after blocking a hit. */
  safeTime: 0.4,
  /** How long the attacker is dizzy. Hits on a dizzy enemy count double. */
  dizzyTime: 1.8,
};

/** The "slide" verb. The adverb "quickly" multiplies its speed. */
export const SLIDE = {
  speed: 430,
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
};

/** The "sword" noun. */
export const SWORD = {
  swingTime: 0.26,
  /** A strike down in the air bounces him this high off whatever it hits. */
  bounceHeight: 104,
  /** Blade length and width and how much a hit hurts, plain and with the adjective "BIG". */
  plain: { length: 34, width: 6, damage: 1 },
  big: { length: 66, width: 13, damage: 2 },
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
