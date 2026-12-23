import type Phaser from 'phaser';
import { RES, TILE } from './config';
import { dust, scraps } from './effects';
import { sound } from './sound';
import type { Strike } from './strike';
import { drawnTexture } from './ui';

const PAD = 5;

/** A cracked block. Strikes break it. */
export class Crack {
  gone = false;
  private health = 2;
  private lastSwing = 0;
  private image: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    readonly col: number,
    readonly row: number,
  ) {
    this.image = scene.add.image(col * TILE - PAD, row * TILE - PAD, this.picture()).setOrigin(0).setScale(1 / RES);
  }

  /** Whether this strike hits it. */
  hit(strike: Strike): boolean {
    if (this.gone || strike.swing === this.lastSwing) return false;
    const [left, top] = [this.col * TILE, this.row * TILE];
    if (strike.left > left + TILE || strike.right < left || strike.top > top + TILE || strike.bottom < top) return false;
    this.lastSwing = strike.swing;
    strike.landed?.();
    this.health -= strike.damage;
    this.gone = this.health <= 0;
    dust(this.scene, left + TILE / 2, top + TILE / 2, this.gone ? 10 : 4);
    if (this.gone) scraps(this.scene, left + TILE / 2, top + TILE / 2, 6);
    sound.play(this.gone ? 'snap' : 'knock');
    if (this.gone) this.image.destroy();
    else this.image.setTexture(this.picture());
    return true;
  }

  private picture(): string {
    const kind = (this.col * 7 + this.row * 3) % 3;
    const hurt = this.health < 2;
    return drawnTexture(this.scene, `crack:${kind}:${hurt}`, TILE + PAD * 2, TILE + PAD * 2, (pencil, ctx, rnd) => {
      ctx.translate(PAD, PAD);
      pencil.fillPaper(0, 0, TILE, TILE);
      pencil.box(0, 0, TILE, TILE, { width: 2.2, dark: 0.9 });
      const line = { width: 2.4, dark: 1.4, wobble: 0.5 };
      const middle = { x: 14 + rnd() * 12, y: 14 + rnd() * 12 };
      const arms = hurt ? 7 : 4;
      for (let i = 0; i < arms; i++) {
        const angle = ((i + rnd() * 0.5) / arms) * Math.PI * 2;
        const at = (far: number, bend: number) => ({
          x: Math.min(38, Math.max(2, middle.x + Math.cos(angle + bend) * far)),
          y: Math.min(38, Math.max(2, middle.y + Math.sin(angle + bend) * far)),
        });
        pencil.stroke([middle, at(9, 0.4), at(16, -0.3), at(27, 0.15)], line);
      }
    });
  }
}
