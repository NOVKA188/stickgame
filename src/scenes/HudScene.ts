import Phaser from 'phaser';
import { HEALTH, RES } from '../config';
import { tallyWidth, textWidth } from '../pencil';
import { drawnTexture, paperSlip, tallyImage, useViewCoordinates, wordImage } from '../ui';
import { PHRASE_ORDER, words } from '../words';

const SIZE = 44;
const PAD = 6;
/** The line the health word stands on. */
const LINE = 42;

/** On top of the game: his health as a word that gets erased letter by letter, the equipped words, and how often the verb can still be used. */
export class HudScene extends Phaser.Scene {
  private letters: Phaser.GameObjects.Image[] = [];
  private shown = 0;
  private equipped: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('hud');
  }

  create(): void {
    useViewCoordinates(this);
    this.equipped = [];
    this.letters = [...HEALTH.word].map((_, i) =>
      this.add.image(20 + textWidth(HEALTH.word.slice(0, i), SIZE) - PAD, LINE - SIZE, letterTexture(this, i)).setOrigin(0).setScale(1 / RES),
    );
    this.shown = HEALTH.word.length;
    this.showHealth();
    this.showEquipped();
    this.registry.events.on('changedata-health', this.showHealth, this);
    words.on('change', this.showEquipped, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-health', this.showHealth, this);
      words.off('change', this.showEquipped, this);
    });
  }

  /** The last letters go first: health, healt, heal, hea, he, h. */
  private showHealth(): void {
    const health: number = this.registry.get('health');
    const before = this.shown;
    this.shown = health;
    this.letters.forEach((image, i) => {
      const whole = i < health;
      image.setTexture(whole ? letterTexture(this, i) : erasedTexture(this, i));
      if (!whole && i < before) this.rubOut(i);
    });
  }

  /** An eraser rubs over the letter, and crumbs fall down. */
  private rubOut(index: number): void {
    const image = this.letters[index];
    const width = textWidth(HEALTH.word[index], SIZE);
    const left = image.x + PAD;
    const old = this.add.image(image.x, image.y, letterTexture(this, index)).setOrigin(0).setScale(1 / RES);
    const eraser = this.add.image(left, LINE - 14, eraserTexture(this)).setScale(1 / RES).setAngle(-24);
    this.tweens.add({ targets: old, alpha: 0, duration: 300, onComplete: () => old.destroy() });
    this.tweens.add({
      targets: eraser,
      x: left + width,
      y: LINE - 20,
      duration: 75,
      yoyo: true,
      repeat: 2,
      onComplete: () => this.tweens.add({ targets: eraser, alpha: 0, y: LINE - 34, duration: 130, onComplete: () => eraser.destroy() }),
    });
    for (let i = 0; i < 6; i++) {
      const crumb = this.add.image(left + Math.random() * width, LINE - 8, crumbTexture(this)).setScale(1 / RES).setAngle(Math.random() * 360);
      this.tweens.add({
        targets: crumb,
        x: crumb.x + (Math.random() - 0.5) * 36,
        y: LINE + 16 + Math.random() * 22,
        angle: crumb.angle + 200,
        alpha: 0,
        delay: 60 + i * 35,
        duration: 480,
        ease: 'Quad.in',
        onComplete: () => crumb.destroy(),
      });
    }
  }

  private showEquipped(): void {
    this.equipped.forEach((image) => image.destroy());
    this.equipped = [];
    const line = 72;
    let x = 26;
    for (const type of PHRASE_ORDER) {
      const word = words.inSlot(type);
      if (!word) continue;
      // A little extra room between "BIG sword" and "slide quickly".
      if (type === 'verb' && this.equipped.length) x += 18;
      // Faded when it does nothing because its partner is missing.
      this.equipped.push(wordImage(this, x, line, word, 24).setAlpha(words.missingFor(word) ? 0.35 : 1));
      x += textWidth(word.text, 24) + 9;
    }
    const verb = words.inSlot('verb');
    if (verb?.uses) {
      this.equipped.push(tallyImage(this, x + 6, line, words.usesLeft(verb), 15));
      x += 6 + tallyWidth(verb.uses, 15);
    }
    if (x > 26) {
      const slip = paperSlip(this, 12, 50, x - 6, 32);
      this.children.sendToBack(slip);
      this.equipped.push(slip);
    }
  }
}

/** What the eraser leaves: paper rubbed over the letter, a trace of it, and a grey smear. */
function erasedTexture(scene: Phaser.Scene, index: number): string {
  const letter = HEALTH.word[index];
  const width = textWidth(letter, SIZE);
  return drawnTexture(scene, `erased:${index}`, width + PAD * 2, SIZE * 1.4, (pencil) => {
    pencil.write(letter, PAD, SIZE, SIZE, { dark: 0.16 });
    for (let i = 0; i < 4; i++) {
      const y = SIZE * (0.62 + i * 0.11);
      pencil.stroke([{ x: PAD - 3, y: y + 4 }, { x: PAD + width + 3, y: y - 4 }], { width: 6, dark: 0.07, wobble: 1.5 });
    }
  });
}

function letterTexture(scene: Phaser.Scene, index: number): string {
  const letter = HEALTH.word[index];
  return drawnTexture(scene, `health:${index}`, textWidth(letter, SIZE) + PAD * 2, SIZE * 1.4, (pencil) =>
    pencil.write(letter, PAD, SIZE, SIZE, { dark: 1.15 }),
  );
}

function eraserTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'small-eraser', 34, 22, (pencil) => {
    const shape = [{ x: 4, y: 4 }, { x: 30, y: 4 }, { x: 30, y: 18 }, { x: 4, y: 18 }, { x: 4, y: 4 }];
    pencil.fillShape(shape);
    pencil.stroke(shape, { width: 2, dark: 1.4, wobble: 0.4, taper: false });
    pencil.stroke([{ x: 17, y: 4 }, { x: 17, y: 18 }], { width: 1.8, dark: 1.2, wobble: 0.3 });
  });
}

function crumbTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'crumb', 10, 8, (pencil) =>
    pencil.stroke([{ x: 2, y: 5 }, { x: 5, y: 3 }, { x: 8, y: 4 }], { width: 2.2, dark: 1.1, wobble: 0.3 }),
  );
}
