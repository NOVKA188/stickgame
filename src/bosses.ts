import { Calculator, Stapler, type Boss } from './Boss';
import type { Arena } from './Mob';
import { Metronome } from './Metronome';
import type { BossId, MobKind } from './mobs';
import { Scissors } from './Scissors';

/** Who waits at the end of each level. */
export const BOSS_CLASSES: Record<BossId, new (arena: Arena, kind: MobKind, x: number, feetY: number) => Boss> = {
  stapler: Stapler,
  calculator: Calculator,
  scissors: Scissors,
  metronome: Metronome,
};
