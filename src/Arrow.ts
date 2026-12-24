import Phaser from 'phaser';
import { ADJECTIVES, RES, TILE } from './config';
import { dust, spark } from './effects';
import { cellAt } from './level';
import { drawBall } from './nounArt';
import { curve, type Pt } from './pencil';
import { sound } from './sound';
import { newSwing, turnTo, type Aim, type Effects, type Flying, type Seek, type Strike } from './strike';
import { drawnTexture } from './ui';

/** How an arrow differs, from the adjective. */
export interface ArrowKind {
  speed: number;
  gravity: number;
  /** Seconds until it is gone. */
  time: number;
  /** A paper ball of a slingshot, this thick. */
  ball?: number;
  damage: number;
  /** Goes on through enemies. */
  big: boolean;
  /** Walls it bounces off before it stays in one. */
  bounces: number;
  push: number;
  effects: Effects;
  adjective?: string;
  /** Only with "magnetic". */
  seek?: Seek;
}

const solidAt = (x: number, y: number) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#';

/** Shot by the bow or the slingshot. An arrow stays in the wall it hits for a moment. */
export class Arrow implements Flying {
  gone = false;
  x: number;
  y: number;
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
    this.vx = way.x * kind.speed;
    this.vy = way.y * kind.speed;
    this.bounces = kind.bounces;
    this.image = scene.add.image(from.x, from.y, kind.ball ? ballTexture(scene, kind.ball, kind.adjective) : arrowTexture(scene, kind)).setOrigin(kind.ball ? 0.5 : 0.82, 0.5).setScale(1 / RES).setRotation(Math.atan2(this.vy, this.vx));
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
    if (this.spent || this.age > this.kind.time) return this.remove();
    this.before = { x: this.x, y: this.y };
    this.vy += this.kind.gravity * dt;
    if (this.kind.seek) ({ x: this.vx, y: this.vy } = turnTo({ x: this.vx, y: this.vy }, this, this.kind.seek(this, { x: this.vx, y: this.vy }), ADJECTIVES.seekTurn * dt));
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
    spark(this.scene, this.x, this.y, this.kind.ball ? 0.3 : 0.5);
    if (axis === 'x') this.vx *= -1;
    else this.vy *= -1;
    // An arrow can hit the same enemy again. Paper balls are three at once, that is enough.
    if (!this.kind.ball) this.swing = newSwing();
  }

  /** It sticks in the wall and trembles, then it fades. */
  private stay(): void {
    const { scene, image } = this;
    this.gone = true;
    if (this.kind.ball) {
      dust(scene, this.x, this.y, 2);
      image.destroy();
      return;
    }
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
      .setRotation(this.kind.ball ? this.age * 22 : Math.atan2(this.vy, this.vx));
  }

  remove(): void {
    if (this.gone) return;
    this.gone = true;
    this.image.destroy();
  }
}

function arrowTexture(scene: Phaser.Scene, { big, adjective }: ArrowKind): string {
  const size = big ? 1.45 : 1;
  return drawnTexture(scene, `arrow:${big}:${adjective}`, 60 * size, 30 * size, (pencil, ctx) => {
    ctx.scale(size, size);
    for (const y of adjective === 'double' ? [9, 20] : [15]) {
      pencil.stroke([{ x: 7, y }, { x: 50, y }], { width: 2.4, dark: 1.5, wobble: 0.3, taper: false });
      const head = [{ x: 56, y }, { x: 46, y: y - 5 }, { x: 46, y: y + 5 }];
      pencil.fillShape(head);
      pencil.stroke([...head, head[0]], { width: 2.2, dark: 1.7, wobble: 0.1, taper: false });
      for (const x of [7, 12, 17]) for (const side of [-1, 1]) pencil.stroke([{ x: x + 5, y }, { x, y: y + side * 5 }], { width: 1.7, dark: 1.2, wobble: 0.1 });
      if (adjective === 'burning') for (const [x, h] of [[42, 8], [36, 11], [30, 7]]) pencil.stroke([{ x, y: y - 2 }, { x: x - 6, y: y - h }, { x: x - 9, y: y - 3 }], { width: 1.9, dark: 1.4, wobble: 0.3 });
      if (adjective === 'sticky') for (const x of [28, 40]) pencil.stroke([{ x, y }, { x, y: y + 9 }], { width: 3.2, dark: 1.3, wobble: 0.2 });
      if (adjective === 'hungry') pencil.stroke(Array.from({ length: 6 }, (_, i) => ({ x: 24 + i * 4, y: y + (i % 2 ? 6 : 1) })), { width: 1.7, dark: 1.4, wobble: 0.1, taper: false });
      if (adjective === 'electric') for (const side of [-1, 1]) pencil.stroke(Array.from({ length: 7 }, (_, i) => ({ x: 22 + i * 4, y: y + side * (i % 2 ? 8 : 2) })), { width: 1.7, dark: 1.6, wobble: 0.1, taper: false });
      if (adjective === 'magnetic') for (const x of [27, 35]) pencil.stroke(curve([{ x: x + 7, y: y - 8 }, { x, y }, { x: x + 7, y: y + 8 }], 5), { width: 1.9, dark: 1.6, wobble: 0.1 });
      if (adjective === 'angry') for (const x of [26, 33, 40]) pencil.stroke([{ x: x - 4, y: y - 9 }, { x: x + 3, y }, { x: x - 4, y: y + 9 }], { width: 1.9, dark: 1.7, wobble: 0.1, taper: false });
      if (adjective === 'lucky') for (const x of [26, 38]) for (const angle of [0, 1.05, 2.1]) pencil.stroke([{ x: x - Math.cos(angle) * 4, y: y - 7 - Math.sin(angle) * 4 }, { x: x + Math.cos(angle) * 4, y: y - 7 + Math.sin(angle) * 4 }], { width: 1.5, dark: 1.6, wobble: 0, taper: false });
    }
  });
}

function ballTexture(scene: Phaser.Scene, thick: number, adjective?: string): string {
  const side = thick * 2 + 30;
  return drawnTexture(scene, `ball:${thick}:${adjective}`, side, side, (pencil) => {
    const middle = side / 2;
    const around = (count: number, far: (i: number) => number): Pt[] => Array.from({ length: count + 1 }, (_, i) => ({ x: middle + Math.cos((i / count) * Math.PI * 2) * far(i), y: middle + Math.sin((i / count) * Math.PI * 2) * far(i) }));
    if (adjective === 'double') drawBall(pencil, middle + thick * 0.7, middle - thick * 0.7, thick * 0.7);
    if (adjective === 'angry') pencil.stroke(around(14, (i) => thick + (i % 2 ? 2 : 9)), { width: 1.9, dark: 1.7, wobble: 0.1, taper: false });
    drawBall(pencil, middle, middle, thick);
    if (adjective === 'burning') for (const x of [-4, 0, 5]) pencil.stroke([{ x: middle + x, y: middle - thick }, { x: middle + x - 4, y: middle - thick - 9 - (x & 3) }], { width: 2.2, dark: 1.5, wobble: 0.3 });
    if (adjective === 'sticky') pencil.stroke([{ x: middle, y: middle + thick }, { x: middle, y: middle + thick + 8 }], { width: 3.2, dark: 1.4, wobble: 0.2 });
    if (adjective === 'hungry') pencil.stroke(Array.from({ length: 6 }, (_, i) => ({ x: middle + thick * (i % 2 ? 0.4 : 1), y: middle - 6 + i * 2.6 })), { width: 1.8, dark: 1.6, wobble: 0.1, taper: false });
    if (adjective === 'electric') pencil.stroke(around(12, (i) => thick + (i % 2 ? 3 : 8)).slice(0, 9), { width: 1.7, dark: 1.6, wobble: 0.1, taper: false });
    if (adjective === 'magnetic') for (const r of [4, 8]) pencil.stroke(around(20, () => thick + r).slice(7, 14), { width: 1.7, dark: 1.4, wobble: 0.1 });
    if (adjective === 'lucky') for (const angle of [0, 1.05, 2.1]) pencil.stroke([{ x: middle + thick - Math.cos(angle) * 4, y: middle - thick - Math.sin(angle) * 4 }, { x: middle + thick + Math.cos(angle) * 4, y: middle - thick + Math.sin(angle) * 4 }], { width: 1.7, dark: 1.7, wobble: 0, taper: false });
  });
}
