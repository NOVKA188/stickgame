import Phaser from 'phaser';
import { ADJECTIVES, BOMB, RES, TILE, type NounSize } from './config';
import { blast, dust, shake } from './effects';
import { airAt, cellAt } from './level';
import type { Arena } from './Mob';
import { drawFlyingBomb } from './nounArt';
import type { Pt } from './pencil';
import { sound } from './sound';
import { newSwing, type Effects, type Flying, type Seek, type Strike } from './strike';
import { drawnTexture } from './ui';

export interface BombKind {
  size: NounSize;
  adjective?: string;
  /** Seconds until it goes off. */
  fuse: number;
  reach: number;
  bouncy: boolean;
  push: number;
  effects: Effects;
  /** Only with "magnetic". */
  seek?: Seek;
  /** Whether an enemy of his is here. */
  meets(left: number, top: number, right: number, bottom: number): boolean;
  /** Runs when it goes off. */
  blast(x: number, y: number, reach: number): void;
}

const solidAt = (x: number, y: number) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#';

/** Rolls and bounces until its fuse is burnt down or it touches an enemy. Then it hits everything around it, cracked blocks too. */
export class Bomb implements Flying {
  gone = false;
  x: number;
  y: number;
  private before: Pt;
  private vx: number;
  private vy: number;
  private left: number;
  private turn = 0;
  private stuck = false;
  private radius: number;
  /** Seconds that the blast still hits. */
  private going = 0;
  private swing = newSwing();
  private image: Phaser.GameObjects.Image;

  constructor(
    private arena: Arena,
    from: Pt,
    speed: Pt,
    private kind: BombKind,
  ) {
    ({ x: this.x, y: this.y } = from);
    this.before = { ...from };
    ({ x: this.vx, y: this.vy } = speed);
    this.left = kind.fuse;
    this.radius = kind.size.width / 2;
    // Thrown right next to a wall it starts on this side of it.
    if (solidAt(this.x + Math.sign(this.vx) * this.radius, this.y)) this.x -= Math.sign(this.vx) * 14;
    const side = this.radius * 2 + 40;
    const key = drawnTexture(arena, `bomb:${kind.adjective}`, side, side, (pencil, ctx) => {
      ctx.translate(side / 2, side / 2);
      drawFlyingBomb(pencil, kind.size, kind.adjective);
    });
    this.image = arena.add.image(this.x, this.y, key).setScale(1 / RES);
  }

  get strike(): Strike | undefined {
    if (this.going <= 0) return undefined;
    const { reach, size, push, effects } = this.kind;
    const { x, y } = this;
    return { swing: this.swing, damage: size.damage, aim: 'side', fromX: x, push, effects, carries: false, swats: true, left: x - reach, right: x + reach, top: y - reach, bottom: y + reach };
  }

  step(dt: number): void {
    if (this.gone) return;
    this.before = { x: this.x, y: this.y };
    if (this.going > 0) {
      this.going -= dt;
      if (this.going <= 0) this.remove();
      return;
    }
    this.left -= dt;
    if (!this.stuck) this.fly(dt);
    const { x, y, radius: r } = this;
    if (this.left <= 0 || this.kind.meets(x - r, y - r, x + r, y + r)) this.goOff();
  }

  private fly(dt: number): void {
    const { radius: r, kind } = this;
    const inked = airAt(Math.floor(this.x / TILE), Math.floor(this.y / TILE)) === 'i';
    this.vy += BOMB.gravity * dt * (inked ? 0.3 : 1);
    if (inked) this.vx *= 0.96;
    const goal = kind.seek?.(this);
    if (goal) {
      // It is drawn there, in the air and on the ground.
      const far = Math.hypot(goal.x - this.x, goal.y - this.y) || 1;
      this.vx += ((goal.x - this.x) / far) * ADJECTIVES.magnetPull * 7 * dt;
      this.vy += ((goal.y - this.y) / far) * ADJECTIVES.magnetPull * 7 * dt;
    }
    const keeps = kind.bouncy ? 0.86 : 0.42;
    if (solidAt(this.x + this.vx * dt + Math.sign(this.vx) * r, this.y)) this.vx *= kind.bouncy ? -keeps : -0.15;
    const next = this.y + this.vy * dt + Math.sign(this.vy) * r;
    const row = Math.floor(next / TILE);
    // It lies on rulers too.
    const lands = this.vy > 0 && (solidAt(this.x, next) || (cellAt(Math.floor(this.x / TILE), row) === '-' && this.y + r <= row * TILE + 1));
    if (lands || (this.vy < 0 && solidAt(this.x, next))) {
      if (lands && Math.abs(this.vy) > 160) sound.play('knock');
      if (lands) this.y = row * TILE - r;
      this.vy *= Math.abs(this.vy) > 60 ? -keeps : 0;
      this.vx *= kind.bouncy ? 0.96 : 0.5;
      if (kind.effects.sticky) this.stuck = true;
    } else this.y += this.vy * dt;
    this.x += this.vx * dt;
    this.turn += (this.vx * dt) / r;
  }

  private goOff(): void {
    const { arena, x, y, kind } = this;
    this.going = 0.09;
    this.image.setVisible(false);
    sound.play('boom');
    arena.freeze(60);
    shake(arena, 9, 260);
    blast(arena, x, y, kind.reach);
    dust(arena, x, y, 14);
    kind.blast(x, y, kind.reach);
  }

  update(blend: number): void {
    if (this.gone) return;
    // It swells up more and more often before it goes off.
    const beat = Math.sin(((this.kind.fuse - this.left) / this.kind.fuse) ** 2 * 34);
    this.image
      .setPosition(Phaser.Math.Linear(this.before.x, this.x, blend), Phaser.Math.Linear(this.before.y, this.y, blend))
      .setRotation(this.turn)
      .setScale((1 + Math.max(0, beat) * 0.16) / RES);
  }

  remove(): void {
    if (this.gone) return;
    this.gone = true;
    this.image.destroy();
  }
}
