export type MobId = 'scribble' | 'inkBottle' | 'eraser' | 'crane' | 'pen' | 'plane' | 'fortuneTeller' | 'pushpin' | 'compass' | BossId;
/** They wait at the end of a level (see Boss.ts). Their name is their health, and gets erased. */
export type BossId = 'stapler' | 'calculator';

export interface MobKind {
  id: MobId;
  name: string;
  /** The letter that places it in the level map (see levels.ts). */
  letter: string;
  health: number;
  /** Size of the box that hits and can be hit. */
  width: number;
  height: number;
}

/** Every kind of enemy. How each one behaves is in Mob.ts, and how it looks in mobArt.ts. For the bosses that is Boss.ts and bossArt.ts. */
export const MOBS: MobKind[] = [
  { id: 'scribble', name: 'scribble', letter: 'S', health: 2, width: 30, height: 40 },
  { id: 'inkBottle', name: 'ink bottle', letter: 'I', health: 2, width: 30, height: 36 },
  { id: 'eraser', name: 'eraser', letter: 'E', health: 6, width: 52, height: 44 },
  { id: 'crane', name: 'paper crane', letter: 'C', health: 2, width: 40, height: 36 },
  { id: 'pen', name: 'click pen', letter: 'N', health: 3, width: 22, height: 58 },
  { id: 'plane', name: 'paper plane', letter: 'A', health: 1, width: 32, height: 32 },
  { id: 'fortuneTeller', name: 'fortune teller', letter: 'F', health: 3, width: 46, height: 46 },
  { id: 'pushpin', name: 'pushpin', letter: 'T', health: 2, width: 30, height: 22 },
  { id: 'compass', name: 'compass', letter: 'O', health: 4, width: 36, height: 66 },
  { id: 'stapler', name: 'stapler', letter: 'K', health: 112, width: 130, height: 60 },
  { id: 'calculator', name: 'calculator', letter: 'U', health: 170, width: 80, height: 122 },
];

export const isBoss = (id: MobId): id is BossId => id === 'stapler' || id === 'calculator';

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
