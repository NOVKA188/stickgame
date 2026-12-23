import Phaser from 'phaser';
import { RES, TILE, VIEW_H, VIEW_W } from '../config';
import { level } from '../level';
import { LEVELS, type PaperKind } from '../levels';
import { forgetOtherPages, pageCount, pageTexture } from '../pages';
import { drawPaper } from '../paper';
import { textWidth } from '../pencil';
import { rubAway } from '../rubber';
import { sound } from '../sound';
import { drawnTexture, handwriting, useViewCoordinates } from '../ui';
import { words, WORDS } from '../words';

/**
 * Turns the page to another level: an empty sheet covers the screen while the new pages are drawn.
 * After the last level that is the first one again. All his words are erased, and the menu opens.
 * It is the first one too when he lost.
 */
export class TurnScene extends Phaser.Scene {
  private toDraw: number[] = [];
  private drawing = false;
  private way = 1;
  private theEnd = false;
  private lost = false;
  /** The menu opens instead of the level. */
  private toMenu = false;
  /** The words on the last page are not erased yet. */
  private erasing = false;
  private sheet!: Phaser.GameObjects.Image;

  constructor() {
    super('turn');
  }

  /** `way` is 1 for the next level and -1 for the one before, or for the first one when he `lost`. */
  create({ way, lost = false, toMenu = false }: { way: 1 | -1; lost?: boolean; toMenu?: boolean }): void {
    useViewCoordinates(this);
    this.way = way;
    this.drawing = false;
    this.scene.pause('game');
    this.lost = lost;
    this.theEnd = !lost && !level.has(way);
    this.toMenu = toMenu || this.theEnd;
    this.erasing = this.theEnd;
    const index = this.theEnd || lost ? 0 : level.index + way;
    this.sheet = this.add.image(0, 0, this.emptySheet(this.theEnd ? 'ruled' : LEVELS[index].paper));
    sound.play('page');
    this.flip('in', () => {
      // Its pictures can only be thrown away once it has really stopped using them.
      this.scene.get('game').events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        level.use(index);
        this.toDraw = Array.from({ length: pageCount() }, (_, page) => page);
        this.drawing = true;
      });
      this.scene.stop('game');
      if (this.theEnd) this.eraseWords();
    });
  }

  /** "the end", and below it the words he carried. An eraser takes them, one after the other. */
  private eraseWords(): void {
    this.scene.stop('hud');
    handwriting(this, VIEW_W / 2, 196, 'the end', 84, { align: 'center' });
    const carried = WORDS.filter((word) => words.isFound(word));
    const size = 34;
    const gap = 26;
    const width = carried.reduce((sum, { text }) => sum + textWidth(text, size) + gap, -gap);
    let x = (VIEW_W - width) / 2;
    carried.forEach(({ text }, i) => {
      const [left, long] = [x, textWidth(text, size)];
      const image = handwriting(this, left, 276, text, size);
      this.time.delayedCall(1300 + i * 420, () => {
        rubAway(this, left, 276, long, 9);
        this.tweens.add({ targets: image, alpha: 0, duration: 380 });
      });
      x += long + gap;
    });
    // On the page it takes a while, but they are gone from now on.
    words.startOver();
    this.time.delayedCall(2300 + carried.length * 420, () => {
      this.erasing = false;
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
    if (this.erasing) return;
    this.drawing = false;
    if (this.toMenu) {
      this.scene.launch('menu', { overGame: true });
      return;
    }
    this.scene.launch('game', { from: this.lost ? 1 : this.way });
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

  private emptySheet(kind: PaperKind): string {
    return drawnTexture(this, `sheet:${kind}`, VIEW_W, VIEW_H, (_pencil, ctx, rnd) =>
      drawPaper(ctx, rnd, { width: VIEW_W, height: VIEW_H, lineGap: TILE, firstLine: TILE, marginX: 3 * TILE, kind }),
    );
  }
}
