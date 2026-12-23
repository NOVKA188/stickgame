import Phaser from 'phaser';
import { RES, TILE, VIEW_H, VIEW_W } from '../config';
import { level } from '../level';
import { LEVELS } from '../levels';
import { forgetOtherPages, pageCount, pageTexture } from '../pages';
import { drawPaper } from '../paper';
import { drawnTexture, useViewCoordinates } from '../ui';

/** Turns the page to another level: an empty sheet covers the screen while the new pages are drawn. */
export class TurnScene extends Phaser.Scene {
  private toDraw: number[] = [];
  private drawing = false;
  private way = 1;
  private sheet!: Phaser.GameObjects.Image;

  constructor() {
    super('turn');
  }

  /** `way` is 1 for the next level and -1 for the one before. */
  create({ way }: { way: 1 | -1 }): void {
    useViewCoordinates(this);
    this.way = way;
    this.drawing = false;
    this.scene.pause('game');
    const index = level.index + way;
    this.sheet = this.add.image(0, 0, this.emptySheet(LEVELS[index].paper === 'squared'));
    this.flip('in', () => {
      // Its pictures can only be thrown away once it has really stopped using them.
      this.scene.get('game').events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        level.use(index);
        this.toDraw = Array.from({ length: pageCount() }, (_, page) => page);
        this.drawing = true;
      });
      this.scene.stop('game');
    });
  }

  /** One page per frame. */
  update(): void {
    if (!this.drawing) return;
    // The old level is closed by now, so its pages can go first.
    forgetOtherPages(this);
    const page = this.toDraw.shift();
    if (page !== undefined) {
      pageTexture(this, page);
      return;
    }
    this.drawing = false;
    this.scene.launch('game', { from: this.way });
    this.time.delayedCall(60, () => this.flip('out', () => this.scene.stop()));
  }

  private flip(direction: 'in' | 'out', done: () => void): void {
    // It comes from the side he walks to, and leaves on the other side.
    const right = (direction === 'in') === this.way > 0;
    const whole = 1 / RES;
    this.sheet.setOrigin(right ? 1 : 0, 0).setPosition(right ? VIEW_W : 0, 0).setScale(direction === 'in' ? 0 : whole, whole);
    this.tweens.add({
      targets: this.sheet,
      scaleX: direction === 'in' ? whole : 0,
      duration: 320,
      ease: direction === 'in' ? 'Cubic.out' : 'Cubic.in',
      onComplete: done,
    });
  }

  private emptySheet(squared: boolean): string {
    return drawnTexture(this, `sheet:${squared}`, VIEW_W, VIEW_H, (_pencil, ctx, rnd) =>
      drawPaper(ctx, rnd, { width: VIEW_W, height: VIEW_H, lineGap: TILE, firstLine: TILE, marginX: 3 * TILE, squared }),
    );
  }
}
