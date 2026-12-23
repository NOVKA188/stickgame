import Phaser from 'phaser';
import { VIEW_W } from '../config';
import { textWidth } from '../pencil';
import { handwriting, paperSlip, useViewCoordinates, wordImage } from '../ui';
import { words, type Word } from '../words';

/** What is written on top of the game: the equipped words, key hints and "new word" messages. */
export class HudScene extends Phaser.Scene {
  private equipped: Phaser.GameObjects.Image[] = [];
  private message?: Phaser.GameObjects.Container;

  constructor() {
    super('hud');
  }

  create(): void {
    useViewCoordinates(this);
    this.equipped = [];
    this.message = undefined;
    const keys = 'B  words     Esc  menu';
    const width = textWidth(keys, 20) + 24;
    paperSlip(this, VIEW_W - width - 10, 8, width, 28);
    handwriting(this, VIEW_W - width + 2, 28, keys, 20);
    this.showEquipped();
    words.on('change', this.showEquipped, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => words.off('change', this.showEquipped, this));
  }

  /** A strip at the top of the screen, so it never covers him. */
  announce(word: Word): void {
    this.message?.destroy();
    const before = `new ${word.type}:`;
    const after = '- press B to use it';
    const wordAt = textWidth(before, 24) + 16;
    const afterAt = wordAt + textWidth(word.text, 28) + 16;
    const width = afterAt + textWidth(after, 24);
    this.message = this.add.container((VIEW_W - width) / 2, -50, [
      paperSlip(this, -14, 0, width + 28, 38),
      handwriting(this, 0, 27, before, 24),
      wordImage(this, wordAt, 28, word, 28),
      handwriting(this, afterAt, 27, after, 24),
    ]);
    this.tweens.add({ targets: this.message, y: 46, duration: 260, ease: 'Back.out' });
    this.tweens.add({ targets: this.message, y: -50, delay: 3200, duration: 260, ease: 'Cubic.in' });
  }

  private showEquipped(): void {
    this.equipped.forEach((image) => image.destroy());
    this.equipped = [];
    let x = 26;
    for (const type of ['adjective', 'noun', 'verb', 'adverb'] as const) {
      const word = words.inSlot(type);
      if (!word) continue;
      // A little extra room between "BIG sword" and "slide quickly".
      if (type === 'verb' && this.equipped.length) x += 14;
      // Faded when it does nothing because its partner is missing.
      const image = wordImage(this, x, 30, word, 22).setAlpha(words.missingFor(word) ? 0.4 : 1);
      this.equipped.push(image);
      x += textWidth(word.text, 22) + 16;
    }
    if (x > 26) {
      const slip = paperSlip(this, 10, 8, x - 14, 32);
      this.children.sendToBack(slip);
      this.equipped.push(slip);
    }
  }
}
