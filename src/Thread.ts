import type Phaser from 'phaser';
import { RES, TILE } from './config';
import { spark } from './effects';
import { cellAt } from './level';
import type { Mob } from './Mob';
import { drawClip } from './nounArt';
import type { Pt } from './pencil';
import { sound } from './sound';
import { drawnTexture } from './ui';
import { stretch, stringTexture } from './YoYo';

/** What a thread has caught. */
export interface Catch extends Pt {
  mob?: Mob;
  /** The top of a ruler or a block. He is pulled onto it, not against it. */
  ledge?: number;
}

const FINE = 5;
const at = (x: number, y: number) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE));

/** What a thread catches that he throws this way. */
export function reach(from: Pt, way: Pt, range: number, mobs: readonly Mob[]): Catch | undefined {
  let { x, y } = from;
  for (let far = FINE; far <= range; far += FINE) {
    const next = { x: from.x + way.x * far, y: from.y + way.y * far };
    const mob = mobs.find((other) => !other.gone && other.touches(next.x - 8, next.y - 8, next.x + 8, next.y + 8));
    if (mob) return { ...next, mob };
    const cell = at(next.x, next.y);
    if (cell === '#') {
      // Near the upper edge of a block it goes over it.
      const top = Math.floor(next.y / TILE) * TILE;
      const over = [1, 2].every((up) => at(next.x, top - up * TILE + 8) !== '#');
      return { x, y, ledge: over && y - top < 26 && at(x, y) !== '#' && Math.abs(way.x) > 0.2 && y > top ? top : undefined };
    }
    // A ruler holds it from below, and from above.
    const row = Math.floor(next.y / TILE);
    if (cell === '-' && Math.floor(y / TILE) !== row) return { x: next.x, y: row * TILE + 3, ledge: row * TILE };
    ({ x, y } = next);
  }
  return undefined;
}

/** A thread with a paper clip at its end, on its way, holding on to something, or coming back. */
export class Thread {
  gone = false;
  private tip: Pt;
  /** It has caught nothing, and comes back. */
  private back = false;
  private string: Phaser.GameObjects.Image;
  private clip: Phaser.GameObjects.Image;
  /** Where on the enemy it holds. */
  private grip?: Pt;
  private bites = false;

  constructor(
    scene: Phaser.Scene,
    from: Pt,
    /** Where it goes. */
    private goal: Pt,
    readonly caught: Catch | undefined,
    private speed: number,
  ) {
    this.tip = { ...from };
    this.string = scene.add.image(from.x, from.y, stringTexture(scene)).setOrigin(0, 0.5);
    const key = drawnTexture(scene, 'clip', 26, 16, (pencil, ctx) => {
      ctx.translate(4, 8);
      drawClip(pencil);
    });
    this.clip = scene.add.image(from.x, from.y, key).setOrigin(4 / 26, 0.5).setScale(1 / RES);
    if (caught?.mob) this.grip = { x: caught.x - caught.mob.x, y: caught.y - caught.mob.y };
    sound.play('thread');
  }

  /** Whether it has reached what it caught. */
  get holds(): boolean {
    return this.bites;
  }

  /** The end of it. */
  get end(): Pt {
    return this.tip;
  }

  step(dt: number, hand: Pt): void {
    const { caught } = this;
    if (caught?.mob && this.grip) this.goal = { x: caught.mob.x + this.grip.x, y: caught.mob.y + this.grip.y };
    if (this.bites) {
      this.tip = { ...this.goal };
      return;
    }
    const goal = this.back ? hand : this.goal;
    const far = Math.hypot(goal.x - this.tip.x, goal.y - this.tip.y);
    const step = this.speed * dt;
    if (far > step) {
      this.tip = { x: this.tip.x + ((goal.x - this.tip.x) / far) * step, y: this.tip.y + ((goal.y - this.tip.y) / far) * step };
      return;
    }
    this.tip = { ...goal };
    if (this.back) return this.remove();
    if (!caught) {
      this.back = true;
      return;
    }
    this.bites = true;
    sound.play('clip');
    spark(this.clip.scene, this.tip.x, this.tip.y, 0.5);
  }

  update(hand: Pt): void {
    if (this.gone) return;
    stretch(this.string, hand, this.tip);
    this.clip.setPosition(this.tip.x, this.tip.y).setRotation(this.string.rotation).setScale(1 / RES);
  }

  remove(): void {
    if (this.gone) return;
    this.gone = true;
    this.string.destroy();
    this.clip.destroy();
  }
}

/** The way from here to there, a bit beside it, for the tries around the cursor. */
export const beside = (way: Pt, angle: number): Pt => ({ x: way.x * Math.cos(angle) - way.y * Math.sin(angle), y: way.x * Math.sin(angle) + way.y * Math.cos(angle) });
