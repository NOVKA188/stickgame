import { TILE } from './config';
import { LEVELS } from './levels';

export const ROWS = 24;
export const WORLD_H = ROWS * TILE;

const SAVE_KEY = 'stickgame.level';

/** The level he is in. Remembers it in the browser, so Play goes on where he was. */
class Level {
  index = 0;
  /** Cracked blocks he has broken since the level started. */
  private broken = new Set<string>();

  constructor() {
    // Add ?level=2 to the address to begin there.
    const asked = new URLSearchParams(location.search).get('level');
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(SAVE_KEY);
    } catch {
      // Storage is blocked: start at the first level.
    }
    const index = Number(asked ?? saved ?? 1) - 1;
    if (LEVELS[index]) this.index = index;
  }

  use(index: number): void {
    this.index = index;
    this.broken.clear();
    try {
      localStorage.setItem(SAVE_KEY, String(index + 1));
    } catch {
      // Storage is blocked: the level is remembered until the page is closed.
    }
  }

  /** Whether there is a level that many pages further. */
  has(way: number): boolean {
    return LEVELS[this.index + way] !== undefined;
  }

  get plan() {
    return LEVELS[this.index];
  }

  get cols(): number {
    return this.plan.map[0].length;
  }

  get width(): number {
    return this.cols * TILE;
  }

  /** Respawn points from left to right. */
  get respawns(): { x: number; y: number }[] {
    return placesOf('P').sort((a, b) => a.x - b.x);
  }

  mendBlocks(): void {
    this.broken.clear();
  }

  breakBlock(col: number, row: number): void {
    this.broken.add(`${col},${row}`);
  }

  isBroken(col: number, row: number): boolean {
    return this.broken.has(`${col},${row}`);
  }
}

export const level = new Level();

LEVELS.forEach(({ map }, i) => {
  if (map.length !== ROWS) throw new Error(`Level ${i + 1} has ${map.length} rows, expected ${ROWS}`);
  map.forEach((row, r) => {
    if (row.length !== map[0].length) throw new Error(`Level ${i + 1}, row ${r + 1} has ${row.length} letters, expected ${map[0].length}`);
  });
  if (!map.some((row) => row.includes('P'))) throw new Error(`Level ${i + 1} needs at least one P`);
});

/** The letter in the map. Outside the map counts as empty. */
export function letterAt(col: number, row: number): string {
  return level.plan.map[row]?.[col] ?? '.';
}

/** What is at this column and row right now: a cracked block is as solid as any other until it breaks. */
export function cellAt(col: number, row: number): string {
  const letter = letterAt(col, row);
  if (letter !== 'x') return letter;
  return level.isBroken(col, row) ? '.' : '#';
}

/** Tile grid for the physics engine: 0 where there is `kind`, -1 elsewhere. */
export function gridOf(kind: '#' | '-'): number[][] {
  return level.plan.map.map((row, r) => [...row].map((_, c) => (cellAt(c, r) === kind ? 0 : -1)));
}

/** Every place in the map with this letter, as the middle of the tile's bottom edge. */
export function placesOf(letter: string): { x: number; y: number }[] {
  return level.plan.map.flatMap((row, r) =>
    [...row].flatMap((cell, c) => (cell === letter ? [{ x: (c + 0.5) * TILE, y: (r + 1) * TILE }] : [])),
  );
}
