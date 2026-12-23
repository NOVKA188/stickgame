import type Phaser from 'phaser';
import { RES, TILE } from './config';
import { dust } from './effects';
import { cellAt, level } from './level';
import type { Mob } from './Mob';
import type { Pt } from './pencil';
import type { Player } from './Player';
import { sound } from './sound';
import { drawnTexture } from './ui';

const RETURN_SPEED = 520;

export interface ShotPlan {
  /** Its picture, drawn as if it flies to the right. */
  texture: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Half the size of the part that hits. */
  halfW: number;
  halfH: number;
  /** How much it hurts an enemy when he sends it back. */
  damage: number;
  /** Seconds it hangs still before it sets off. It does not hurt until then. */
  wait?: number;
  /** How much faster it gets every second. Gravity, or something that pulls it back to where it came from. */
  pull?: Pt;
  /** It bounces off the floor this fast. */
  bounce?: number;
  /** Turns per second. Without it, it points where it flies. */
  spin?: number;
  /** Sent back, it also makes the enemy dizzy. */
  stuns?: boolean;
  /** He cannot bounce off it. */
  sharp?: boolean;
}

/** A drop of ink, aimed at a spot. */
export function inkBlot(scene: Phaser.Scene, x: number, y: number, target: Pt): ShotPlan {
  const texture = drawnTexture(scene, 'blot', 56, 24, (pencil) => {
    for (let i = 0; i < 7; i++) pencil.loop(28, 12, 1 + i, { width: 2, dark: 1.8 });
    for (const [top, length] of [[8, 10], [12, 18], [16, 9]]) {
      pencil.stroke([{ x: 20, y: top }, { x: 20 - length, y: top }], { width: 1.8, dark: 1.1, wobble: 0.3 });
    }
  });
  return { texture, x, y, ...towards({ x, y }, target, 270), halfW: 8, halfH: 8, damage: 2 };
}

/** The speed that goes from one spot straight to another. */
export function towards(from: Pt, to: Pt, speed: number): { vx: number; vy: number } {
  const distance = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { vx: ((to.x - from.x) / distance) * speed, vy: ((to.y - from.y) / distance) * speed };
}

/** Something thrown at him. A parry sends it back to where it came from, a strike down bounces him off it. */
export class Shot {
  gone = false;
  private image: Phaser.GameObjects.Image;
  private x: number;
  private y: number;
  private vx: number;
  private vy: number;
  private wait: number;
  private age = 0;
  private returned = false;

  constructor(
    private scene: Phaser.Scene,
    readonly shooter: Mob,
    private plan: ShotPlan,
  ) {
    ({ x: this.x, y: this.y, vx: this.vx, vy: this.vy } = plan);
    this.wait = plan.wait ?? 0;
    this.image = scene.add.image(this.x, this.y, plan.texture).setScale(1 / RES);
    // Something that keeps upright is turned around like a picture, not like an arrow.
    if (plan.spin !== undefined) this.image.setFlipX(this.vx < 0);
  }

  update(delta: number, player: Player, mobs: Mob[]): 'parried' | 'hurt' | 'bounced' | undefined {
    const dt = delta / 1000;
    this.age += dt;
    this.fly(dt);
    if (this.gone) return undefined;

    if (this.returned) {
      const hit = mobs.find((mob) => !mob.gone && this.hits(mob));
      if (!hit) return undefined;
      if (this.plan.stuns) hit.stun();
      hit.takeDamage(this.plan.damage, { x: Math.sign(this.vx) * 240, y: -120 });
      this.splash();
      return undefined;
    }
    const { strike } = player;
    if (!this.plan.sharp && strike?.aim === 'down' && this.within(strike.left, strike.top, strike.right, strike.bottom)) {
      player.bounce();
      this.splash();
      return 'bounced';
    }
    if (player.strikes.some(({ swats, left, top, right, bottom }) => swats && this.within(left, top, right, bottom))) {
      this.splash();
      return undefined;
    }
    if (this.wait > 0 || !this.hits(player)) return undefined;
    const result = this.shooter.strikeHim(player, { x: this.x - this.vx, y: this.y - this.vy });
    if (result === 'hurt' || result === 'blocked') this.splash();
    if (result === 'hurt') return 'hurt';
    if (result !== 'parried') return undefined;
    // Back to where it came from, or straight back if nobody is there any more.
    this.returned = true;
    const { center } = this.shooter.body;
    const aim = this.shooter.gone ? { x: this.x - this.vx, y: this.y - this.vy } : center;
    ({ vx: this.vx, vy: this.vy } = towards({ x: this.x, y: this.y }, aim, RETURN_SPEED));
    return 'parried';
  }

  private fly(dt: number): void {
    const { pull, bounce, spin, halfW, halfH } = this.plan;
    this.wait -= dt;
    if (this.wait > 0 && !this.returned) {
      // It trembles before it sets off.
      this.image.setPosition(this.x + Math.sin(this.age * 60) * 1.4, this.y);
      return;
    }
    if (pull && !this.returned) {
      this.vx += pull.x * dt;
      this.vy += pull.y * dt;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.image.setPosition(this.x, this.y);
    if (spin === undefined) this.image.setRotation(Math.atan2(this.vy, this.vx));
    else this.image.setRotation(this.age * (this.returned ? spin * 2 : spin) * Math.PI * 2);

    const solidAt = (x: number, y: number) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#';
    const floor = this.y + halfH;
    if (bounce && this.vy > 0 && !this.returned && solidAt(this.x, floor)) {
      this.y = Math.floor(floor / TILE) * TILE - halfH;
      this.vy = -bounce;
      dust(this.scene, this.x, this.y + halfH, 2);
    } else if (solidAt(this.x + Math.sign(this.vx) * halfW, this.y) || solidAt(this.x, this.y + Math.sign(Math.round(this.vy)) * halfH)) {
      this.splash();
    }
    // Pulled all the way back to the one who threw it.
    const home = !!pull?.x && !this.returned && this.vx * pull.x > 0 && (this.shooter.x - this.x) * pull.x <= 0;
    if (home || this.x < -TILE || this.x > level.width + TILE || Math.abs(this.y) > 3000) this.remove();
  }

  private hits(who: { touches: Mob['touches'] }): boolean {
    const { halfW, halfH } = this.plan;
    return who.touches(this.x - halfW, this.y - halfH, this.x + halfW, this.y + halfH);
  }

  private within(left: number, top: number, right: number, bottom: number): boolean {
    const { halfW, halfH } = this.plan;
    return this.x + halfW > left && this.x - halfW < right && this.y + halfH > top && this.y - halfH < bottom;
  }

  splash(): void {
    if (this.gone) return;
    sound.play('splash');
    dust(this.scene, this.x, this.y, 6);
    this.remove();
  }

  private remove(): void {
    this.gone = true;
    this.image.destroy();
  }
}
