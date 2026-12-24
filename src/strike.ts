import Phaser from 'phaser';
import type { Pt } from './pencil';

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

/** Finds the enemy that something magnetic turns to, seen from here. With a speed it is one that lies ahead. */
export type Seek = (from: Pt, speed?: Pt) => Pt | undefined;

export interface Effects {
  /** Glues them in place. */
  sticky?: boolean;
  /** Hits them a second time. */
  double?: boolean;
  /** Sets them on fire. */
  burning?: boolean;
  /** Feeds him. */
  hungry?: boolean;
  /** Jumps on to others. */
  electric?: boolean;
  /** Pulls them instead of pushing them. */
  magnetic?: boolean;
  /** Sometimes hits much harder. */
  lucky?: boolean;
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

/** How far to the side of this speed a spot is, seen from here, in radians. */
export const aside = (speed: Pt, from: Pt, goal: Pt) => Phaser.Math.Angle.Wrap(Math.atan2(goal.y - from.y, goal.x - from.x) - Math.atan2(speed.y, speed.x));

/** Turns a speed towards a spot, by no more than this angle. It stays as fast as it is. */
export function turnTo(speed: Pt, from: Pt, goal: Pt | undefined, most: number): Pt {
  if (!goal) return speed;
  const angle = Math.atan2(speed.y, speed.x) + Phaser.Math.Clamp(aside(speed, from, goal), -most, most);
  const fast = Math.hypot(speed.x, speed.y);
  return { x: Math.cos(angle) * fast, y: Math.sin(angle) * fast };
}

let count = 0;
export const newSwing = () => ++count;
