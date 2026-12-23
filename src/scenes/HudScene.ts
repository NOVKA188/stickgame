import Phaser from 'phaser';
import { HEALTH, MAX_WORDS, RES, VIEW_H, VIEW_W } from '../config';
import type { BossHealth } from '../Fight';
import { tallyWidth, textWidth } from '../pencil';
import { rubAway } from '../rubber';
import { drawnTexture, handwriting, paperSlip, tallyImage, useViewCoordinates, wordImage } from '../ui';
import { PHRASE_ORDER, words } from '../words';

const SIZE = 44;
const PAD = 6;
/** The lines his health and that of the boss stand on. */
const LINE = 42;
const BOSS_LINE = VIEW_H - 24;

/** A word that is somebody's health. An eraser takes its letters, the last one first: health, healt, heal, hea, he, h. */
class HealthWord {
  private letters: Phaser.GameObjects.Image[];
  private shown: number;

  constructor(
    private scene: Phaser.Scene,
    private word: string,
    x: number,
    private line: number,
  ) {
    this.shown = word.length;
    this.letters = [...word].map((letter, i) =>
      scene.add.image(x + textWidth(word.slice(0, i), SIZE) - PAD, line - SIZE, letterTexture(scene, letter, i)).setOrigin(0).setScale(1 / RES),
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

  private rubOut(index: number): void {
    const { scene, line } = this;
    const image = this.letters[index];
    const letter = this.word[index];
    const width = textWidth(letter, SIZE);
    const left = image.x + PAD;
    const old = scene.add.image(image.x, image.y, letterTexture(scene, letter, index)).setOrigin(0).setScale(1 / RES);
    scene.tweens.add({ targets: old, alpha: 0, duration: 300, onComplete: () => old.destroy() });
    rubAway(scene, left, line, width);
  }
}

/** On top of the game: his health and that of the boss as words that get erased, the equipped words, and how often the verb can still be used. */
export class HudScene extends Phaser.Scene {
  private health!: HealthWord;
  private boss?: HealthWord;
  /** The paper the name of the boss is written on. */
  private bossSlip?: Phaser.GameObjects.Image;
  private edges!: Phaser.GameObjects.Image;
  private lastHealth = 0;
  /** How many words he carries, shown for a moment when that changes. */
  private count?: Phaser.GameObjects.Container;
  private counted = 0;
  private equipped: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('hud');
  }

  create(): void {
    useViewCoordinates(this);
    this.equipped = [];
    this.boss = this.bossSlip = this.count = undefined;
    this.counted = words.count;
    this.lastHealth = 0;
    this.edges = this.add.image(0, 0, edgesTexture(this)).setOrigin(0).setScale(1 / RES).setAlpha(0);
    this.health = new HealthWord(this, HEALTH.word, 20, LINE);
    this.showHealth();
    this.showBoss();
    this.showEquipped();
    const { events } = this.registry;
    events.on('changedata-health', this.showHealth, this);
    events.on('changedata-boss', this.showBoss, this);
    events.on('no-room', this.showNoRoom, this);
    words.on('change', this.showEquipped, this);
    words.on('change', this.showCount, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.off('changedata-health', this.showHealth, this);
      events.off('changedata-boss', this.showBoss, this);
      events.off('no-room', this.showNoRoom, this);
      words.off('change', this.showEquipped, this);
      words.off('change', this.showCount, this);
    });
  }

  private showHealth(): void {
    const health = this.registry.get('health') as number;
    this.health.show(health);
    if (health < this.lastHealth) {
      // The edges of the page are scribbled dark for a moment.
      this.tweens.killTweensOf(this.edges);
      this.edges.setAlpha(1);
      this.tweens.add({ targets: this.edges, alpha: 0, duration: 420, ease: 'Quad.in' });
    }
    this.lastHealth = health;
  }

  private showCount(): void {
    if (words.count === this.counted) return;
    this.counted = words.count;
    this.writeCount();
  }

  /** The number shakes its head: he cannot carry more. */
  private showNoRoom(): void {
    const count = this.writeCount();
    this.tweens.add({ targets: count, x: { from: -5, to: 5 }, duration: 55, yoyo: true, repeat: 4, onComplete: () => count.active && count.setX(0) });
  }

  private writeCount(): Phaser.GameObjects.Container {
    this.count?.destroy();
    const text = `${words.count} / ${MAX_WORDS}`;
    // Below what he has equipped.
    const line = 112;
    const count = this.add.container(0, 0, [paperSlip(this, 12, line - 22, textWidth(text, 26) + 24, 32), handwriting(this, 24, line, text, 26)]);
    this.tweens.add({ targets: count, alpha: 0, delay: 1700, duration: 350, onComplete: () => count.destroy() });
    this.count = count;
    return count;
  }

  /** The name of the boss, at the bottom in the middle, for as long as the fight lasts. */
  private showBoss(): void {
    const boss: BossHealth | undefined = this.registry.get('boss');
    if (!boss) {
      this.boss?.fadeOut();
      const slip = this.bossSlip;
      if (slip) this.tweens.add({ targets: slip, alpha: 0, duration: 500, onComplete: () => slip.destroy() });
      this.boss = this.bossSlip = undefined;
      return;
    }
    if (!this.boss) {
      const width = textWidth(boss.name, SIZE);
      const left = (VIEW_W - width) / 2;
      this.bossSlip = paperSlip(this, left - 22, BOSS_LINE - 38, width + 44, 54);
      this.boss = new HealthWord(this, boss.name, left, BOSS_LINE);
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

/** Scribbles all around the edge of the screen, for when he is hurt. */
function edgesTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'hurt-edges', VIEW_W, VIEW_H, (pencil, _ctx, rnd) => {
    const side = (length: number, at: (along: number, deep: number) => { x: number; y: number }) => {
      const points = Array.from({ length: Math.round(length / 9) }, (_, i) => at(i * 9, i % 2 ? 4 + rnd() * 12 : 30 + rnd() * 34));
      pencil.stroke(points, { width: 3.4, dark: 0.85, wobble: 1.4, taper: false });
      const again = points.map((_, i) => at(i * 9 + 5, i % 2 ? 0 : 18 + rnd() * 20));
      pencil.stroke(again, { width: 3.4, dark: 0.95, wobble: 1.4, taper: false });
    };
    side(VIEW_W, (x, y) => ({ x, y }));
    side(VIEW_W, (x, y) => ({ x, y: VIEW_H - y }));
    side(VIEW_H, (y, x) => ({ x, y }));
    side(VIEW_H, (y, x) => ({ x: VIEW_W - x, y }));
  });
}
