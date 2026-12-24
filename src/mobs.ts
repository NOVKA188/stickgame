export type MobId = 'scribble' | 'inkBottle' | 'eraser' | 'crane' | 'pen' | 'plane' | 'fortuneTeller' | 'pushpin' | 'compass' | BossId;
/** They wait at the end of a level (see bosses.ts). Their name is their health, and gets erased. */
export type BossId = 'stapler' | 'calculator' | 'scissors' | 'metronome';

export interface MobKind {
  id: MobId;
  name: string;
  /** The letter that places it in the level map (see levels.ts). */
  letter: string;
  health: number;
  /** Size of the box that hits and can be hit. */
  width: number;
  height: number;
  /** Words it can wear (see WORN in config.ts). */
  wears?: string[];
  /** Words it always has with it, and how likely it drops each of them. */
  drops?: { word: string; chance: number }[];
}

/** Every kind of enemy. How each one behaves is in Mob.ts, and how it looks in mobArt.ts. For the bosses that is bosses.ts, and the files with Art in their name. */
export const MOBS: MobKind[] = [
  { id: 'scribble', name: 'scribble', letter: 'S', health: 2, width: 30, height: 40, wears: ['angry', 'lucky', 'big', 'light', 'bouncy', 'sticky', 'double', 'hungry', 'quickly', 'dangerously', 'forever', 'safely'], drops: [{ word: 'dagger', chance: 0.12 }] },
  { id: 'inkBottle', name: 'ink bottle', letter: 'I', health: 2, width: 30, height: 36, wears: ['magnetic', 'lucky', 'big', 'bouncy', 'sticky', 'double', 'quickly', 'dangerously', 'forever', 'safely'], drops: [{ word: 'bomb', chance: 0.3 }, { word: 'slingshot', chance: 0.18 }] },
  { id: 'eraser', name: 'eraser', letter: 'E', health: 6, width: 52, height: 44, wears: ['angry', 'magnetic', 'big', 'bouncy', 'sticky', 'double', 'hungry', 'quickly', 'dangerously', 'forever', 'safely'], drops: [{ word: 'hammer', chance: 0.45 }, { word: 'shield', chance: 0.25 }, { word: 'undo', chance: 0.3 }] },
  { id: 'crane', name: 'paper crane', letter: 'C', health: 2, width: 40, height: 36, wears: ['lucky', 'electric', 'light', 'quickly', 'sticky', 'hungry', 'dangerously', 'safely'], drops: [{ word: 'umbrella', chance: 0.35 }, { word: 'whip', chance: 0.2 }, { word: 'fold', chance: 0.2 }] },
  { id: 'pen', name: 'click pen', letter: 'N', health: 3, width: 22, height: 58, wears: ['electric', 'angry', 'big', 'double', 'quickly', 'dangerously', 'forever', 'safely'], drops: [{ word: 'upwards', chance: 0.45 }, { word: 'pencil', chance: 0.25 }] },
  { id: 'plane', name: 'paper plane', letter: 'A', health: 1, width: 32, height: 32, wears: ['lucky', 'quickly', 'sticky', 'dangerously'], drops: [{ word: 'boomerang', chance: 0.35 }, { word: 'slingshot', chance: 0.2 }, { word: 'fold', chance: 0.25 }] },
  { id: 'fortuneTeller', name: 'fortune teller', letter: 'F', health: 3, width: 46, height: 46, wears: ['lucky', 'magnetic', 'electric', 'big', 'light', 'sticky', 'double', 'hungry', 'quickly', 'dangerously', 'forever', 'safely'], drops: [{ word: 'vanish', chance: 0.4 }, { word: 'yoyo', chance: 0.25 }] },
  { id: 'pushpin', name: 'pushpin', letter: 'T', health: 2, width: 30, height: 22, wears: ['electric', 'angry', 'quickly', 'sticky', 'dangerously', 'safely'], drops: [{ word: 'spear', chance: 0.35 }, { word: 'dagger', chance: 0.2 }, { word: 'pull', chance: 0.25 }] },
  { id: 'compass', name: 'compass', letter: 'O', health: 4, width: 36, height: 66, wears: ['magnetic', 'angry', 'light', 'quickly', 'sticky', 'hungry', 'dangerously', 'forever', 'safely'], drops: [{ word: 'spin', chance: 0.45 }, { word: 'scythe', chance: 0.25 }, { word: 'pull', chance: 0.2 }] },
  { id: 'stapler', name: 'stapler', letter: 'K', health: 80, width: 130, height: 60 },
  { id: 'calculator', name: 'calculator', letter: 'U', health: 120, width: 80, height: 122 },
  { id: 'scissors', name: 'scissors', letter: 'X', health: 128, width: 54, height: 116 },
  { id: 'metronome', name: 'metronome', letter: 'M', health: 122, width: 76, height: 120 },
];

const BOSSES: readonly MobId[] = ['stapler', 'calculator', 'scissors', 'metronome'] satisfies BossId[];

export const isBoss = (id: MobId): id is BossId => BOSSES.includes(id);

const SAVE_KEY = 'stickgame.mobs';

/** The kinds he has beaten at least once. They are drawn on the Mobs page. Saved in the browser. */
class MobBook {
  private beaten = new Set<MobId>();

  constructor() {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '[]');
      if (Array.isArray(saved)) for (const { id } of MOBS) if (saved.includes(id)) this.beaten.add(id);
    } catch {
      // Storage is blocked or the save is broken: start with an empty book.
    }
  }

  isBeaten(id: MobId): boolean {
    return this.beaten.has(id);
  }

  beat(id: MobId): void {
    if (this.beaten.has(id)) return;
    this.beaten.add(id);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify([...this.beaten]));
    } catch {
      // Storage is blocked: the page is remembered until the game is closed.
    }
  }
}

export const mobBook = new MobBook();
