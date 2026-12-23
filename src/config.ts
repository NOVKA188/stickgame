/** One notebook line = one tile. Platform tops always sit on a ruled line. */
export const TILE = 40;

/** How much of the world the camera shows, in world pixels. */
export const VIEW_W = 1280;
export const VIEW_H = 720;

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
};

export const COLORS = {
  paper: '#fbf7ec',
  ruledLine: '#a8c3e2',
  marginLine: '#e59a9a',
  /** Graphite, as "r,g,b". */
  pencil: '52,52,62',
};

/**
 * Texture and canvas pixels per world pixel, picked once from the window size so that
 * pencil lines stay sharp on big or high-density screens.
 */
export const RES = (() => {
  const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H) * window.devicePixelRatio;
  return fit <= 1 ? 1 : fit <= 1.5 ? 1.5 : 2;
})();
