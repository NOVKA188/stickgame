import Phaser from 'phaser';
import { HEALTH, RES, VIEW_W } from '../config';
import type { BossHealth } from '../Fight';
import { tallyWidth, textWidth } from '../pencil';
import { drawnTexture, paperSlip, tallyImage, useViewCoordinates, wordImage } from '../ui';
import { PHRASE_ORDER, words } from '../words';

const SIZE = 44;
const PAD = 6;
/** The line both health words stand on. */
const LINE = 42;

/** A word that is somebody's health. An eraser takes its letters, the last one first: health, healt, heal, hea, he, h. */
class HealthWord {
  private letters: Phaser.GameObjects.Image[];
  private shown: number;

  constructor(
    private scene: Phaser.Scene,
    private word: string,
    x: number,
  ) {
    this.shown = word.length;
    this.letters = [...word].map((letter, i) =>
      scene.add.image(x + textWidth(word.slice(0, i), SIZE) - PAD, LINE - SIZE, letterTexture(scene, letter, i)).setOrigin(0).setScale(1 / RES),
    );
  }

  /** Writes it letter by letter. */
  write(): void {
    this.letters.forEach((image, i) => {
      image.setAlpha(0);
      this.scene.tweens.add({ targets: image, alpha: 1, delay: 250 + i * 70, duration: 60 });
    });
  }

  show(left: number): void {
    const before = this.shown;
    this.shown = left;
    this.letters.forEach((image, i) => {
      const letter = this.word[i];
      const whole = i < left;
      image.setTexture(whole ? letterTexture(this.scene, letter, i) : erasedTexture(this.scene, letter));
      if (!whole && i < before) this.rubOut(i);
    });
  }

  fadeOut(): void {
    this.scene.tweens.killTweensOf(this.letters);
    this.scene.tweens.add({ targets: this.letters, alpha: 0, duration: 500, onComplete: () => this.letters.forEach((image) => image.destroy()) });
  }

  /** An eraser rubs over the letter, and crumbs fall down. */
  private rubOut(index: number): void {
    const { scene } = this;
    const image = this.letters[index];
    const letter = this.word[index];
    const width = textWidth(letter, SIZE);
    const left = image.x + PAD;
    const old = scene.add.image(image.x, image.y, letterTexture(scene, letter, index)).setOrigin(0).setScale(1 / RES);
    const eraser = scene.add.image(left, LINE - 14, eraserTexture(scene)).setScale(1 / RES).setAngle(-24);
    scene.tweens.add({ targets: old, alpha: 0, duration: 300, onComplete: () => old.destroy() });
    scene.tweens.add({
      targets: eraser,
      x: left + width,
      y: LINE - 20,
      duration: 75,
      yoyo: true,
      repeat: 2,
      onComplete: () => scene.tweens.add({ targets: eraser, alpha: 0, y: LINE - 34, duration: 130, onComplete: () => eraser.destroy() }),
    });
    for (let i = 0; i < 6; i++) {
      const crumb = scene.add.image(left + Math.random() * width, LINE - 8, crumbTexture(scene)).setScale(1 / RES).setAngle(Math.random() * 360);
      scene.tweens.add({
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
}

/** On top of the game: his health and that of the boss as words that get erased, the equipped words, and how often the verb can still be used. */
export class HudScene extends Phaser.Scene {
  private health!: HealthWord;
  private boss?: HealthWord;
  private equipped: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('hud');
  }

  create(): void {
    useViewCoordinates(this);
    this.equipped = [];
    this.boss = undefined;
    this.health = new HealthWord(this, HEALTH.word, 20);
    this.showHealth();
    this.showBoss();
    this.showEquipped();
    const { events } = this.registry;
    events.on('changedata-health', this.showHealth, this);
    events.on('changedata-boss', this.showBoss, this);
    words.on('change', this.showEquipped, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.off('changedata-health', this.showHealth, this);
      events.off('changedata-boss', this.showBoss, this);
      words.off('change', this.showEquipped, this);
    });
  }

  private showHealth(): void {
    this.health.show(this.registry.get('health') as number);
  }

  /** The name of the boss, on the right, for as long as the fight lasts. */
  private showBoss(): void {
    const boss: BossHealth | undefined = this.registry.get('boss');
    if (!boss) {
      this.boss?.fadeOut();
      this.boss = undefined;
      return;
    }
    if (!this.boss) {
      this.boss = new HealthWord(this, boss.name, VIEW_W - 30 - textWidth(boss.name, SIZE));
      this.boss.write();
    }
    this.boss.show(boss.left);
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
function erasedTexture(scene: Phaser.Scene, letter: string): string {
  const width = textWidth(letter, SIZE);
  return drawnTexture(scene, `erased:${letter}`, width + PAD * 2, SIZE * 1.4, (pencil) => {
    pencil.write(letter, PAD, SIZE, SIZE, { dark: 0.16 });
    for (let i = 0; i < 4; i++) {
      const y = SIZE * (0.62 + i * 0.11);
      pencil.stroke([{ x: PAD - 3, y: y + 4 }, { x: PAD + width + 3, y: y - 4 }], { width: 6, dark: 0.07, wobble: 1.5 });
    }
  });
}

/** The same letter twice in a word does not look exactly the same. */
function letterTexture(scene: Phaser.Scene, letter: string, index: number): string {
  return drawnTexture(scene, `letter:${letter}:${index}`, textWidth(letter, SIZE) + PAD * 2, SIZE * 1.4, (pencil) =>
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
