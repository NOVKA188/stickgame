/** Where an attack points: the way he faces, up (W held) or down (S held). */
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
  /** What the adjective of the noun does to them. */
  effects: Effects;
  /** Aimed down, he bounces off what it hits. */
  carries: boolean;
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Stops what is shot at him. */
  swats?: boolean;
  /** Hits harder from behind. */
  sneaky?: boolean;
  /** Runs when it hits an enemy or a block. */
  landed?(): void;
}

export interface Effects {
  /** Glues them in place. */
  sticky?: boolean;
  /** Hits them a second time. */
  double?: boolean;
  /** Sets them on fire. */
  burning?: boolean;
  /** Feeds him. */
  hungry?: boolean;
}

/** Something that has left his hand and still hits. */
export interface Flying {
  readonly gone: boolean;
  readonly x: number;
  readonly y: number;
  readonly strike?: Strike;
  step(dt: number): void;
  /** `blend` is how far the drawing is between the last two steps. */
  update(blend: number): void;
  remove(): void;
}

let count = 0;
export const newSwing = () => ++count;
