import Phaser from 'phaser';
import { BOOMERANG, RES, TILE, YOYO } from './config';
import { spark } from './effects';
import { cellAt } from './level';
import type { Pt } from './pencil';
import { newSwing, type Effects, type Flying, type Seek, type Strike } from './strike';
import { drawnTexture } from './ui';

/** How a yo-yo differs, from the adjective. */
export interface YoYoKind {
  damage: number;
  /** Half its size. */
  half: number;
  range: number;
  /** 1 = normal. */
  haste: number;
  push: number;
  effects: Effects;
  /** Only with "magnetic". */
  seek?: Seek;
}

const solidAt = (x: number, y: number) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#';

/** Follows the cursor on its string and spins there, until he lets go of the button or it has no swing left. Then it comes back, through anything. */
export class YoYo implements Flying {
  gone = false;
  x: number;
  y: number;
  private before: Pt;
  private age = 0;
  private sinceHit = 0;
  private back = false;
  private speed: number;
  private swing = newSwing();
  private image: Phaser.GameObjects.Image;
  private string: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    /** Where the string begins. */
    private hand: () => Pt,
    /** Where it should be. Nowhere: he let go. */
    private goal: () => Pt | undefined,
    /** Where it goes at first, however short he presses the button. */
    private first: Pt,
    texture: string,
    private kind: YoYoKind,
  ) {
    ({ x: this.x, y: this.y } = hand());
    this.before = { x: this.x, y: this.y };
    this.speed = YOYO.speed * kind.haste;
    this.string = scene.add.image(this.x, this.y, stringTexture(scene)).setOrigin(0, 0.5);
    this.image = scene.add.image(this.x, this.y, texture).setScale(1 / RES);
  }

  get strike(): Strike {
    const { damage, half, push, effects } = this.kind;
    const { x, y } = this;
    return { swing: this.swing, damage, aim: 'side', fromX: this.hand().x, push, effects, carries: false, left: x - half, right: x + half, top: y - half, bottom: y + half };
  }

  step(dt: number): void {
    if (this.gone) return;
    this.age += dt;
    this.before = { x: this.x, y: this.y };
    this.sinceHit += dt;
    if (this.sinceHit >= YOYO.beat / this.kind.haste) {
      this.sinceHit = 0;
      this.swing = newSwing();
    }
    const cursor = this.back ? undefined : (this.goal() ?? (this.age < YOYO.least ? this.first : undefined));
    const goal = cursor && (this.kind.seek?.(cursor) ?? cursor);
    if (!goal || this.age > YOYO.time) {
      if (!this.back) this.swing = newSwing();
      this.back = true;
      return this.comeBack(dt);
    }
    const hand = this.hand();
    const far = Math.hypot(goal.x - hand.x, goal.y - hand.y) || 1;
    const share = Math.min(1, this.kind.range / far);
    const [dx, dy] = [hand.x + (goal.x - hand.x) * share - this.x, hand.y + (goal.y - hand.y) * share - this.y];
    const way = Math.hypot(dx, dy) || 1;
    const step = Math.min(way, this.speed * dt);
    const [mx, my] = [(dx / way) * step, (dy / way) * step];
    // Along a wall it slides.
    const edge = this.kind.half * 0.7;
    if (!solidAt(this.x + mx + Math.sign(mx) * edge, this.y)) this.x += mx;
    if (!solidAt(this.x, this.y + my + Math.sign(my) * edge)) this.y += my;
    else if (Math.abs(my) > 4) spark(this.scene, this.x, this.y + Math.sign(my) * edge, 0.3);
  }

  private comeBack(dt: number): void {
    const { x, y } = this.hand();
    const far = Math.hypot(x - this.x, y - this.y);
    const step = BOOMERANG.returnSpeed * 1.5 * this.kind.haste * dt;
    if (far < step + 10) return this.remove();
    this.x += ((x - this.x) / far) * step;
    this.y += ((y - this.y) / far) * step;
  }

  update(blend: number): void {
    if (this.gone) return;
    const x = Phaser.Math.Linear(this.before.x, this.x, blend);
    const y = Phaser.Math.Linear(this.before.y, this.y, blend);
    this.image.setPosition(x, y).setRotation(this.age * 30);
    stretch(this.string, this.hand(), { x, y });
  }

  remove(): void {
    if (this.gone) return;
    this.gone = true;
    this.image.destroy();
    this.string.destroy();
  }
}

const STRING = 100;

export function stringTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'string', STRING, 8, (pencil) => pencil.stroke([{ x: 0, y: 4 }, { x: STRING, y: 4 }], { width: 1.6, dark: 1.3, wobble: 0.5, taper: false }));
}

/** Pulls a string from here to there. */
export function stretch(string: Phaser.GameObjects.Image, from: Pt, to: Pt): void {
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  string.setPosition(from.x, from.y).setRotation(Math.atan2(to.y - from.y, to.x - from.x)).setScale(long / STRING / RES, 1 / RES);
}
