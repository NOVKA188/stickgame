import Phaser from 'phaser';
import { textWidth } from '../pencil';
import { paperSlip, useViewCoordinates, wordImage } from '../ui';
import { PHRASE_ORDER, words } from '../words';

/** On top of the game: only the words that are equipped. */
export class HudScene extends Phaser.Scene {
  private equipped: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('hud');
  }

  create(): void {
    useViewCoordinates(this);
    this.equipped = [];
    this.showEquipped();
    words.on('change', this.showEquipped, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => words.off('change', this.showEquipped, this));
  }

  private showEquipped(): void {
    this.equipped.forEach((image) => image.destroy());
    this.equipped = [];
    let x = 26;
    for (const type of PHRASE_ORDER) {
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
