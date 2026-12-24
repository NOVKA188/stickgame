import type Phaser from 'phaser';
import type { Pt } from './pencil';

/** Where he was in one step of the past, and how many letters he had. */
export interface Moment extends Pt {
  health: number;
  facing: number;
  /** The drawing of him that was seen. */
  frame: Phaser.Textures.Frame;
}

/** What the verb "undo" goes back through. */
export class Past {
  private moments: Moment[] = [];

  /** `longest`: how many steps he remembers. */
  constructor(private longest: number) {}

  get length(): number {
    return this.moments.length;
  }

  remember(moment: Moment): void {
    this.moments.push(moment);
    if (this.moments.length > this.longest) this.moments.shift();
  }

  /** So many steps back. What came after that is forgotten. */
  back(steps: number): Moment | undefined {
    const { moments } = this;
    if (moments.length === 0) return undefined;
    moments.length = Math.max(1, moments.length - steps);
    return moments.pop();
  }

  forget(): void {
    this.moments = [];
  }
}
