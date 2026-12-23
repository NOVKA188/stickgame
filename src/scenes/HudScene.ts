import Phaser from 'phaser';
import { HEALTH, RES } from '../config';
import { tallyWidth, textWidth, type Pencil, type Pt } from '../pencil';
import { drawnTexture, paperSlip, tallyImage, useViewCoordinates, wordImage } from '../ui';
import { PHRASE_ORDER, words } from '../words';

/** On top of the game: his hearts, the equipped words, and how often the verb can still be used. */
export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private equipped: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('hud');
  }

  create(): void {
    useViewCoordinates(this);
    this.equipped = [];
    this.hearts = Array.from({ length: HEALTH.hearts }, (_, i) =>
      this.add.image(27 + i * 31, 26, heartTexture(this, true)).setScale(1 / RES),
    );
    this.showHealth();
    this.showEquipped();
    this.registry.events.on('changedata-health', this.showHealth, this);
    words.on('change', this.showEquipped, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-health', this.showHealth, this);
      words.off('change', this.showEquipped, this);
    });
  }

  private showHealth(): void {
    const health: number = this.registry.get('health');
    this.hearts.forEach((heart, i) => {
      const full = i < health;
      const key = heartTexture(this, full);
      if (heart.texture.key === key) return;
      heart.setTexture(key);
      if (!full) this.tweens.add({ targets: heart, scale: { from: 1.6 / RES, to: 1 / RES }, duration: 260, ease: 'Cubic.out' });
    });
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

/** Full hearts are shaded with the pencil, lost ones are only an outline. */
function heartTexture(scene: Phaser.Scene, full: boolean): string {
  return drawnTexture(scene, `heart:${full}`, 40, 40, (pencil) => drawHeart(pencil, 20, 20, 12, full));
}

function drawHeart(pencil: Pencil, cx: number, cy: number, size: number, full: boolean): void {
  const outline: Pt[] = Array.from({ length: 41 }, (_, i) => {
    const t = (i / 40) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return { x: cx + (x / 16) * size, y: cy - (y / 16) * size };
  });
  pencil.fillShape(outline);
  if (full) {
    for (let sum = -2 * size; sum < 2 * size; sum += 3.2) {
      const inside = Array.from({ length: 60 }, (_, i) => ({ x: cx + sum - (i - 30) * 0.8, y: cy + (i - 30) * 0.8 })).filter((p) => within(p, outline));
      if (inside.length > 2) pencil.stroke([inside[0], inside[inside.length - 1]], { width: 2.4, dark: 1.2, wobble: 0.3, taper: false });
    }
  }
  pencil.stroke(outline, { width: 2.2, dark: full ? 1.5 : 0.8, wobble: 0.5, taper: false });
}

function within(p: Pt, shape: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i];
    const b = shape[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
