import type Phaser from 'phaser';
import { RES, TILE } from './config';
import { dust } from './effects';
import { cellAt, level } from './level';
import type { Mob } from './Mob';
import type { Player } from './Player';
import { drawnTexture } from './ui';

const SPEED = 270;
const RETURN_SPEED = 520;
const RADIUS = 8;
/** What a blot does to an enemy when it is sent back. */
const DAMAGE = 2;

/** A flying drop of ink. A parry sends it back to the bottle it came from, a strike down bounces him off it. */
export class Blot {
  gone = false;
  private image: Phaser.GameObjects.Image;
  private vx: number;
  private vy: number;
  private returned = false;

  constructor(
    private scene: Phaser.Scene,
    private shooter: Mob,
    private x: number,
    private y: number,
    target: { x: number; y: number },
  ) {
    const key = drawnTexture(scene, 'blot', 40, 24, (pencil) => {
      for (let i = 0; i < 7; i++) pencil.loop(28, 12, 1 + i, { width: 2, dark: 1.8 });
      for (const [y, length] of [[8, 10], [12, 18], [16, 9]]) {
        pencil.stroke([{ x: 20, y }, { x: 20 - length, y }], { width: 1.8, dark: 1.1, wobble: 0.3 });
      }
    });
    this.image = scene.add.image(x, y, key).setOrigin(0.7, 0.5).setScale(1 / RES);
    const distance = Math.hypot(target.x - x, target.y - y) || 1;
    this.vx = ((target.x - x) / distance) * SPEED;
    this.vy = ((target.y - y) / distance) * SPEED;
  }

  update(delta: number, player: Player, mobs: Mob[]): 'parried' | 'hurt' | 'bounced' | undefined {
    this.x += (this.vx * delta) / 1000;
    this.y += (this.vy * delta) / 1000;
    this.image.setPosition(this.x, this.y).setRotation(Math.atan2(this.vy, this.vx));

    if (cellAt(Math.floor(this.x / TILE), Math.floor(this.y / TILE)) === '#') this.splash();
    if (this.x < -TILE || this.x > level.width + TILE || Math.abs(this.y) > 3000) this.remove();
    if (this.gone) return undefined;

    if (this.returned) {
      const hit = mobs.find((mob) => !mob.gone && this.hits(mob));
      if (hit) {
        hit.takeDamage(DAMAGE, { x: Math.sign(this.vx) * 240, y: -120 });
        this.splash();
      }
      return undefined;
    }
    const { strike } = player;
    if (strike?.aim === 'down' && this.within(strike.left, strike.top, strike.right, strike.bottom)) {
      player.bounce();
      this.splash();
      return 'bounced';
    }
    if (!this.hits(player)) return undefined;
    const result = player.takeHit({ x: this.x - this.vx, y: this.y - this.vy });
    if (result === 'hurt' || result === 'blocked') this.splash();
    if (result === 'hurt') return 'hurt';
    if (result !== 'parried') return undefined;
    // Back to where it came from, or straight back if that bottle is gone.
    this.returned = true;
    const aim = this.shooter.gone ? { x: this.x - this.vx, y: this.y - this.vy } : { x: this.shooter.x, y: this.shooter.y - 18 };
    const distance = Math.hypot(aim.x - this.x, aim.y - this.y) || 1;
    this.vx = ((aim.x - this.x) / distance) * RETURN_SPEED;
    this.vy = ((aim.y - this.y) / distance) * RETURN_SPEED;
    return 'parried';
  }

  private hits(who: { touches: Mob['touches'] }): boolean {
    return who.touches(this.x - RADIUS, this.y - RADIUS, this.x + RADIUS, this.y + RADIUS);
  }

  private within(left: number, top: number, right: number, bottom: number): boolean {
    return this.x + RADIUS > left && this.x - RADIUS < right && this.y + RADIUS > top && this.y - RADIUS < bottom;
  }

  private splash(): void {
    if (this.gone) return;
    dust(this.scene, this.x, this.y, 6);
    this.remove();
  }

  private remove(): void {
    this.gone = true;
    this.image.destroy();
  }
}
