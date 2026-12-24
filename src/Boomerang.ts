import Phaser from 'phaser';
import { ADJECTIVES, BOOMERANG, RES, TILE } from './config';
import { spark } from './effects';
import { cellAt } from './level';
import type { Pt } from './pencil';
import { newSwing, turnTo, type Aim, type Effects, type Seek, type Strike } from './strike';

/** How the thrown boomerang differs, from the adjective. */
export interface Throw {
  damage: number;
  /** Half the size of the area that hits. */
  half: number;
  range: number;
  /** 1 = normal. */
  haste: number;
  bouncy: boolean;
  effects: Effects;
  push: number;
  /** Only with "magnetic". */
  seek?: Seek;
}

const solidAt = (x: number, y: number) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#';

/** On its way: out, slower and slower, then back to his hand, through anything. It hits both ways. */
export class Boomerang {
  gone = false;
  x: number;
  y: number;
  private before: Pt;
  private vx: number;
  private vy: number;
  private back = false;
  private age = 0;
  private swing = newSwing();
  private readonly speed: number;
  private readonly drag: number;
  private image: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    private player: { middle: Pt },
    from: Pt,
    way: Pt,
    private aim: Aim,
    texture: string,
    private kind: Throw,
  ) {
    this.speed = BOOMERANG.speed * kind.haste;
    // Slows down just enough to turn around at the end of its range.
    this.drag = this.speed ** 2 / (2 * kind.range);
    ({ x: this.x, y: this.y } = from);
    this.before = { ...from };
    this.vx = way.x * this.speed;
    this.vy = way.y * this.speed;
    this.image = scene.add.image(from.x, from.y, texture).setScale(1 / RES);
  }

  get strike(): Strike {
    const { damage, half, push, effects } = this.kind;
    const aim = this.back ? 'side' : this.aim;
    return {
      swing: this.swing,
      damage,
      aim,
      fromX: this.x - Math.sign(this.vx) * 30,
      push,
      effects,
      carries: false,
      left: this.x - half,
      right: this.x + half,
      top: this.y - half,
      bottom: this.y + half,
    };
  }

  step(dt: number): void {
    this.age += dt;
    this.before = { x: this.x, y: this.y };
    if (this.back) {
      this.fly(dt);
      return;
    }
    const speed = Math.hypot(this.vx, this.vy);
    const slower = Math.max(0, speed - this.drag * dt) / speed;
    this.vx *= slower;
    this.vy *= slower;
    if (this.kind.seek) ({ x: this.vx, y: this.vy } = turnTo({ x: this.vx, y: this.vy }, this, this.kind.seek(this, { x: this.vx, y: this.vy }), ADJECTIVES.seekTurn * dt));
    if (solidAt(this.x + this.vx * dt + Math.sign(this.vx) * 6, this.y)) this.hitWall('x');
    if (solidAt(this.x, this.y + this.vy * dt + Math.sign(this.vy) * 6)) this.hitWall('y');
    if (this.back) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (speed < 90) this.turnBack();
  }

  /** A bouncy one flies on the other way, as fast as at first. Others turn back. */
  private hitWall(axis: 'x' | 'y'): void {
    if (this.back) return;
    spark(this.scene, this.x, this.y, 0.5);
    if (!this.kind.bouncy || this.age > BOOMERANG.bouncyTime) return this.turnBack();
    const again = this.speed / Math.max(1, Math.hypot(this.vx, this.vy));
    this.vx *= axis === 'x' ? -again : again;
    this.vy *= axis === 'y' ? -again : again;
    this.swing = newSwing();
  }

  private turnBack(): void {
    this.back = true;
    this.swing = newSwing();
  }

  private fly(dt: number): void {
    const { x, y } = this.player.middle;
    const distance = Math.hypot(x - this.x, y - this.y);
    const speed = Math.min(BOOMERANG.returnSpeed * this.kind.haste, Math.hypot(this.vx, this.vy) + 2400 * dt);
    if (distance < 20 + speed * dt) {
      this.remove();
      return;
    }
    this.vx = ((x - this.x) / distance) * speed;
    this.vy = ((y - this.y) / distance) * speed;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  /** `blend` is how far the drawing is between the last two steps. */
  update(blend: number): void {
    if (this.gone) return;
    this.image
      .setPosition(Phaser.Math.Linear(this.before.x, this.x, blend), Phaser.Math.Linear(this.before.y, this.y, blend))
      .setRotation(this.age * 24);
  }

  remove(): void {
    this.gone = true;
    this.image.destroy();
  }
}
