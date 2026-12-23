import Phaser from 'phaser';
import { ARROW, RES, TILE } from './config';
import { spark } from './effects';
import { cellAt } from './level';
import type { Pt } from './pencil';
import { sound } from './sound';
import { newSwing, type Aim, type Effects, type Flying, type Strike } from './strike';
import { drawnTexture } from './ui';

/** How an arrow differs, from the adjective. */
export interface ArrowKind {
  damage: number;
  /** Goes on through enemies. */
  big: boolean;
  /** 1 = normal. */
  haste: number;
  /** Walls it bounces off before it stays in one. */
  bounces: number;
  push: number;
  effects: Effects;
}

const solidAt = (x: number, y: number) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#';

/** Shot by the bow. It flies almost straight, and stays in the wall it hits for a moment. */
export class Arrow implements Flying {
  gone = false;
  private x: number;
  private y: number;
  private before: Pt;
  private vx: number;
  private vy: number;
  private age = 0;
  /** It hit something. */
  private spent = false;
  private bounces: number;
  private swing = newSwing();
  private image: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    from: Pt,
    way: Pt,
    private aim: Aim,
    private kind: ArrowKind,
  ) {
    ({ x: this.x, y: this.y } = from);
    this.before = { ...from };
    this.vx = way.x * ARROW.speed * kind.haste;
    this.vy = way.y * ARROW.speed * kind.haste;
    this.bounces = kind.bounces;
    this.image = scene.add.image(from.x, from.y, arrowTexture(scene, kind)).setOrigin(0.82, 0.5).setScale(1 / RES).setRotation(Math.atan2(this.vy, this.vx));
  }

  get strike(): Strike | undefined {
    if (this.spent) return undefined;
    const { damage, push, effects, big } = this.kind;
    const { x, y } = this;
    // All the way since the last step, so it never jumps over anyone.
    const [bx, by] = [this.before.x, this.before.y];
    const thick = big ? 13 : 8;
    return {
      swing: this.swing,
      damage,
      aim: this.aim,
      fromX: x - Math.sign(this.vx) * 40,
      push,
      effects,
      carries: false,
      left: Math.min(x, bx) - thick,
      right: Math.max(x, bx) + thick,
      top: Math.min(y, by) - thick,
      bottom: Math.max(y, by) + thick,
      landed: () => {
        if (!big) this.spent = true;
      },
    };
  }

  step(dt: number): void {
    if (this.gone) return;
    this.age += dt;
    if (this.spent || this.age > ARROW.time) return this.remove();
    this.before = { x: this.x, y: this.y };
    this.vy += ARROW.gravity * dt;
    if (solidAt(this.x + this.vx * dt, this.y)) this.meetWall('x');
    if (!this.spent && solidAt(this.x, this.y + this.vy * dt)) this.meetWall('y');
    if (this.spent) return this.stay();
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  private meetWall(axis: 'x' | 'y'): void {
    if (this.bounces-- <= 0) {
      this.spent = true;
      return;
    }
    sound.play('knock');
    spark(this.scene, this.x, this.y, 0.5);
    if (axis === 'x') this.vx *= -1;
    else this.vy *= -1;
    // It can hit the same enemy again.
    this.swing = newSwing();
  }

  /** It sticks in the wall and trembles, then it fades. */
  private stay(): void {
    const { scene, image } = this;
    this.gone = true;
    sound.play('knock');
    const angle = Math.atan2(this.vy, this.vx);
    image.setPosition(this.x + Math.cos(angle) * 9, this.y + Math.sin(angle) * 9).setRotation(angle);
    scene.tweens.add({ targets: image, rotation: { from: angle - 0.12, to: angle + 0.12 }, duration: 45, yoyo: true, repeat: 3, onComplete: () => image.active && image.setRotation(angle) });
    scene.tweens.add({ targets: image, alpha: 0, delay: 900, duration: 300, onComplete: () => image.destroy() });
  }

  update(blend: number): void {
    if (this.gone) return;
    this.image
      .setPosition(Phaser.Math.Linear(this.before.x, this.x, blend), Phaser.Math.Linear(this.before.y, this.y, blend))
      .setRotation(Math.atan2(this.vy, this.vx));
  }

  remove(): void {
    if (this.gone) return;
    this.gone = true;
    this.image.destroy();
  }
}

function arrowTexture(scene: Phaser.Scene, { big, effects }: ArrowKind): string {
  const size = big ? 1.45 : 1;
  const { double = false, burning = false, sticky = false, hungry = false } = effects;
  return drawnTexture(scene, `arrow:${big}:${double}:${burning}:${sticky}:${hungry}`, 60 * size, 30 * size, (pencil, ctx) => {
    ctx.scale(size, size);
    for (const y of double ? [9, 20] : [15]) {
      pencil.stroke([{ x: 7, y }, { x: 50, y }], { width: 2.4, dark: 1.5, wobble: 0.3, taper: false });
      const head = [{ x: 56, y }, { x: 46, y: y - 5 }, { x: 46, y: y + 5 }];
      pencil.fillShape(head);
      pencil.stroke([...head, head[0]], { width: 2.2, dark: 1.7, wobble: 0.1, taper: false });
      for (const x of [7, 12, 17]) for (const side of [-1, 1]) pencil.stroke([{ x: x + 5, y }, { x, y: y + side * 5 }], { width: 1.7, dark: 1.2, wobble: 0.1 });
      if (burning) for (const [x, h] of [[42, 8], [36, 11], [30, 7]]) pencil.stroke([{ x, y: y - 2 }, { x: x - 6, y: y - h }, { x: x - 9, y: y - 3 }], { width: 1.9, dark: 1.4, wobble: 0.3 });
      if (sticky) for (const x of [28, 40]) pencil.stroke([{ x, y }, { x, y: y + 9 }], { width: 3.2, dark: 1.3, wobble: 0.2 });
      if (hungry) pencil.stroke(Array.from({ length: 6 }, (_, i) => ({ x: 24 + i * 4, y: y + (i % 2 ? 6 : 1) })), { width: 1.7, dark: 1.4, wobble: 0.1, taper: false });
    }
  });
}
