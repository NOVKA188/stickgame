import type Phaser from 'phaser';
import { LINE, RES, TILE } from './config';
import { dust } from './effects';
import { cellAt } from './level';
import type { Player } from './Player';
import type { Pt } from './pencil';
import { sound } from './sound';
import { newSwing, type Effects, type Strike } from './strike';
import { drawnTexture } from './ui';

export interface LineKind {
  length: number;
  /** Seconds until it is rubbed out. */
  time: number;
  damage: number;
  push: number;
  effects: Effects;
  adjective?: string;
}

/** Seconds that a new line hurts whoever it is drawn through. */
const FRESH = 0.12;
const GAP = 3;

const solidAt = (x: number, y: number) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#';

/** What is left of a line around this spot when the walls next to it are taken off. Nothing if the spot itself is in a wall. */
export function roomAround({ x, y }: Pt, length: number): { left: number; right: number } | undefined {
  if (solidAt(x, y)) return undefined;
  const reach = (way: -1 | 1) => {
    let far = 0;
    while (far < length / 2 && !solidAt(x + way * (far + GAP), y)) far += GAP;
    return Math.min(far, length / 2);
  };
  const room = { left: x - reach(-1), right: x + reach(1) };
  return room.right - room.left < 24 ? undefined : room;
}

/** A line of the pencil. He can stand on it like on a ruler, until it is rubbed out. */
export class DrawnLine {
  gone = false;
  private age = 0;
  private swing = newSwing();
  private image: Phaser.GameObjects.Image;
  private ledge: Phaser.GameObjects.Zone;
  private collider: Phaser.Physics.Arcade.Collider;

  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    private left: number,
    private right: number,
    readonly y: number,
    /** Which way the pencil goes. */
    private way: number,
    private kind: LineKind,
  ) {
    const width = right - left;
    this.image = scene.add.image(left - 6, y, lineTexture(scene, Math.round(width), kind.adjective)).setOrigin(0, 14 / 40).setScale(1 / RES);
    this.ledge = scene.add.zone(left + width / 2, y + 8, width, 16);
    scene.physics.add.existing(this.ledge, true);
    const body = this.ledge.body as Phaser.Physics.Arcade.StaticBody;
    body.checkCollision.down = body.checkCollision.left = body.checkCollision.right = false;
    this.collider = scene.physics.add.collider(player.box, this.ledge, undefined, () => !this.gone && player.landsOnRuler(y));
    this.show(0);
  }

  /** Whether he stands on it. */
  get holdsHim(): boolean {
    const { x, y, body } = this.player;
    return !this.gone && body.blocked.down && Math.abs(y - this.y) < 2 && x > this.left - 12 && x < this.right + 12;
  }

  get bouncy(): boolean {
    return this.kind.adjective === 'bouncy';
  }

  get strike(): Strike | undefined {
    if (this.age > FRESH || this.gone) return undefined;
    const { damage, push, effects } = this.kind;
    return { swing: this.swing, damage, aim: 'side', fromX: this.player.x, push, effects, carries: false, left: this.left, right: this.right, top: this.y - 15, bottom: this.y + 15 };
  }

  step(dt: number): void {
    this.age += dt;
    this.show(Math.min(1, this.age / FRESH));
    const left = this.kind.time - this.age;
    // It gets thin before it goes.
    if (left < 0.6) this.image.setAlpha(Math.floor(left * 14) % 2 ? 0.35 : 0.85);
    if (left <= 0) this.rubOut();
  }

  /** So much of it is drawn already. */
  private show(share: number): void {
    const { width, height } = this.image.frame;
    this.image.setCrop(this.way > 0 ? 0 : width * (1 - share), 0, width * share, height);
  }

  rubOut(): void {
    if (this.gone) return;
    sound.play('erase');
    for (const t of [0.15, 0.5, 0.85]) dust(this.scene, this.left + (this.right - this.left) * t, this.y, 2);
    this.remove();
  }

  remove(): void {
    if (this.gone) return;
    this.gone = true;
    this.collider.destroy();
    this.ledge.destroy();
    this.image.destroy();
  }
}

export const lineKind = (big: boolean) => ({ length: big ? LINE.bigLength : LINE.length, time: big ? LINE.bigTime : LINE.time });

function lineTexture(scene: Phaser.Scene, width: number, adjective?: string): string {
  return drawnTexture(scene, `drawn-line:${width}:${adjective}`, width + 12, 40, (pencil, ctx) => {
    ctx.translate(6, 14);
    const line = { width: 3.6, dark: 1.8, wobble: 0.8, taper: false };
    pencil.stroke([{ x: 0, y: 0 }, { x: width, y: 0 }], line);
    pencil.stroke([{ x: 3, y: 2.6 }, { x: width - 4, y: 2.2 }], { ...line, width: 2.4, dark: 1.3 });
    for (let x = 6; x < width - 8; x += 9) pencil.stroke([{ x: x + 7, y: 4 }, { x, y: 13 }], { width: 1.8, dark: 0.9, wobble: 0.2 });
    if (adjective === 'bouncy') pencil.stroke(Array.from({ length: Math.round(width / 6) }, (_, i) => ({ x: 3 + i * 6, y: i % 2 ? 16 : 6 })), { width: 2, dark: 1.5, wobble: 0.2, taper: false });
    if (adjective === 'burning') for (let x = 8; x < width; x += 15) pencil.stroke([{ x: x + 3, y: -1 }, { x, y: -7 }, { x: x - 4, y: -12 }], { width: 2, dark: 1.4, wobble: 0.3 });
    if (adjective === 'sticky') for (let x = 14; x < width; x += 26) pencil.stroke([{ x, y: 3 }, { x, y: 17 }], { width: 3.2, dark: 1.3, wobble: 0.2 });
    if (adjective === 'hungry') pencil.stroke(Array.from({ length: Math.round(width / 5) }, (_, i) => ({ x: 2 + i * 5, y: i % 2 ? 11 : 3 })), { width: 1.9, dark: 1.5, wobble: 0.1, taper: false });
    if (adjective === 'electric') pencil.stroke(Array.from({ length: Math.round(width / 8) }, (_, i) => ({ x: 4 + i * 8, y: i % 2 ? -10 : -3 })), { width: 2, dark: 1.6, wobble: 0.1, taper: false });
    if (adjective === 'magnetic') for (let x = 10; x < width; x += 14) pencil.stroke([{ x: x - 5, y: 19 }, { x, y: 7 }, { x: x + 5, y: 19 }], { width: 1.8, dark: 1.3, wobble: 0.2 });
    if (adjective === 'angry') pencil.stroke(Array.from({ length: Math.round(width / 5) }, (_, i) => ({ x: 3 + i * 5, y: i % 2 ? -2 : -9 - (i % 3) * 2 })), { width: 2.2, dark: 1.7, wobble: 0.1, taper: false });
    if (adjective === 'lucky') for (let x = 16; x < width; x += 36) for (const angle of [0.2, 1.25, 2.3]) pencil.stroke([{ x: x - Math.cos(angle) * 4, y: 12 - Math.sin(angle) * 4 }, { x: x + Math.cos(angle) * 4, y: 12 + Math.sin(angle) * 4 }], { width: 1.7, dark: 1.6, wobble: 0, taper: false });
    if (adjective === 'double') pencil.stroke([{ x: 4, y: 9 }, { x: width - 3, y: 9 }], line);
  });
}
