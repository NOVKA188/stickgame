/** Where an attack or a parry points: the way he faces, up (W held) or down (S held). */
export type Aim = 'side' | 'up' | 'down';

/** An area that hurts enemies and breaks cracked blocks right now. */
export interface Strike {
  /** Every swing has its own number, so it hits each enemy once. */
  swing: number;
  damage: number;
  aim: Aim;
  /** Enemies are pushed away from here. */
  fromX: number;
  /** How hard it pushes them. 1 = a plain sword. */
  push: number;
  /** Glues them in place. */
  sticky: boolean;
  /** Aimed down, he bounces off what it hits. */
  carries: boolean;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

let count = 0;
export const newSwing = () => ++count;
