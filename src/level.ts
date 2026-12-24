import { TILE } from './config';
import { DUEL_PLAN, LEVELS } from './levels';

export const ROWS = 24;
export const WORLD_H = ROWS * TILE;

const SAVE_KEY = 'stickgame.level';

/** The doors of the place where the boss is: the way in, and the way out. */
export type DoorLetter = '[' | ']';

/** Solid blocks that are not plain paper: white-out, rubber and glue. */
const GROUNDS = 'weg';

/** The level he is in. Remembers it in the browser, so Play goes on where he was. */
class Level {
  index = 0;
  /** He is in a duel, not in a level. Afterwards he goes on where he was. */
  duel = false;
  /** Cracked blocks he has broken since the level started. */
  private broken = new Set<string>();
  private shut = new Set<DoorLetter>();
  /** Sticky notes that have come off. */
  private fallen = new Set<string>();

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
    this.remember(index);
  }

  /** Where he begins the next time the game is opened. */
  remember(index: number): void {
    try {
      localStorage.setItem(SAVE_KEY, String(index + 1));
    } catch {
      // Storage is blocked: the level is remembered until the page is closed.
    }
  }

  /** Whether there is a level that many pages further. */
  has(way: number): boolean {
    return !this.duel && LEVELS[this.index + way] !== undefined;
  }

  get plan() {
    return this.duel ? DUEL_PLAN : LEVELS[this.index];
  }

  /** The room of a duel: the space between its walls, and the height of its floor. */
  get room(): { left: number; right: number; floor: number } {
    const { map } = DUEL_PLAN;
    const row = map.findIndex((cells) => cells.includes('P'));
    return { left: map[row].search(/[^#]/) * TILE, right: (map[row].lastIndexOf('.') + 1) * TILE, floor: (row + 1) * TILE };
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

  /** The room of the boss, if there is one: the space between its doors, and the height of its floor. */
  get arena(): { left: number; right: number; floor: number } | undefined {
    const [entrance, exit] = [placesOf('['), placesOf(']')];
    if (!entrance.length || !exit.length) return undefined;
    return { left: entrance[0].x + TILE / 2, right: exit[0].x - TILE / 2, floor: entrance[entrance.length - 1].y };
  }

  /** As it was when he first came here. With a boss waiting, the way out is shut. */
  reset(boss: boolean): void {
    this.broken.clear();
    this.fallen.clear();
    this.shut = new Set(boss ? [']'] : []);
  }

  setDoor(letter: DoorLetter, shut: boolean): void {
    if (shut) this.shut.add(letter);
    else this.shut.delete(letter);
  }

  isShut(letter: DoorLetter): boolean {
    return this.shut.has(letter);
  }

  breakBlock(col: number, row: number): void {
    this.broken.add(`${col},${row}`);
  }

  isBroken(col: number, row: number): boolean {
    return this.broken.has(`${col},${row}`);
  }

  setNote(col: number, row: number, there: boolean): void {
    if (there) this.fallen.delete(`${col},${row}`);
    else this.fallen.add(`${col},${row}`);
  }

  hasNote(col: number, row: number): boolean {
    return !this.fallen.has(`${col},${row}`);
  }
}

export const level = new Level();

[...LEVELS, DUEL_PLAN].forEach(({ map }, i) => {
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

/** Whether this letter is a block that never changes. */
export const isBlock = (letter: string) => letter === '#' || (letter !== '' && GROUNDS.includes(letter));

/** What is at this column and row right now: a cracked block is solid until it breaks, and a door while it is shut. A sticky note is like a ruler. */
export function cellAt(col: number, row: number): string {
  const letter = letterAt(col, row);
  if (isBlock(letter)) return '#';
  if (letter === 'n') return level.hasNote(col, row) ? '-' : '.';
  if (letter === '[' || letter === ']') return level.isShut(letter) ? '#' : '.';
  if (letter !== 'x') return letter;
  return level.isBroken(col, row) ? '.' : '#';
}

/** Ink ('i'), wind ('u') or plain air ('.'). A word or an enemy that is placed in the middle of it does not make a hole in it. */
export function airAt(col: number, row: number): string {
  const here = letterAt(col, row);
  if (here === 'i' || here === 'u' || here === '.') return here;
  if (here === '^') return airAt(col, row - 1);
  if ('#-xn[]'.includes(here) || isBlock(here)) return '.';
  return ['i', 'u'].find((air) => letterAt(col - 1, row) === air || letterAt(col + 1, row) === air) ?? '.';
}

/** Whether something can stand on this. */
export const holds = (col: number, row: number) => '#-'.includes(cellAt(col, row));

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

/** Ink with nothing above it. Under a wall that hangs into a pool there is no surface. */
export const isSurface = (col: number, row: number) => airAt(col, row) === 'i' && airAt(col, row - 1) !== 'i' && !isBlock(letterAt(col, row - 1));
