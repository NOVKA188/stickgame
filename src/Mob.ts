import Phaser from 'phaser';
import { Actor } from './Actor';
import { PARRY, RES, TILE } from './config';
import { dust, spark } from './effects';
import { cellAt } from './level';
import { MOB_ORIGIN, mobTexture, type MobPose } from './mobArt';
import { mobBook, type MobKind } from './mobs';
import type { Player } from './Player';
import { drawnTexture } from './ui';

/** What enemies need from the scene they are in. */
export interface Arena extends Phaser.Scene {
  readonly player: Player;
  /** Stops time for a moment, so a hit feels like a hit. */
  freeze(ms: number): void;
  shoot(from: Mob, x: number, y: number): void;
}

/**
 * calm: walking around. ready: the warning before an attack. attack: the attack itself.
 * rest: catching breath after it. dizzy: after a parry, cannot do anything and hits count double.
 */
type State = 'calm' | 'ready' | 'attack' | 'rest' | 'dizzy';

/** What all enemies share: taking hits, being parried, and hurting him by touch. */
export abstract class Mob extends Actor {
  /** Beaten or fallen off the page. The game removes it after the current frame. */
  gone = false;

  protected state: State = 'calm';
  /** Seconds left in the current state. */
  protected timer = 0;
  protected touchHurts = true;
  /** Share of the push it feels when hit. */
  protected lightness = 1;
  private health: number;
  private hurtTime = 0;
  private lastSwing = 0;
  private walked = 0;
  private picture: Phaser.GameObjects.Image;
  private stars: Phaser.GameObjects.Image;

  constructor(
    protected arena: Arena,
    readonly kind: MobKind,
    x: number,
    feetY: number,
  ) {
    super(arena, x, feetY, kind.width, kind.height);
    this.health = kind.health;
    this.picture = arena.add.image(0, 0, mobTexture(arena, kind.id, 'walk0')).setOrigin(MOB_ORIGIN.x, MOB_ORIGIN.y).setScale(1 / RES);
    this.stars = arena.add.image(0, -kind.height - 18, dizzyStars(arena, 0)).setScale(1 / RES).setVisible(false);
    this.view.add([this.picture, this.stars]);
    this.facing = -1;
    this.placeAt(x, feetY);
  }

  /** What it does in this step while it is not dizzy. */
  protected abstract think(dt: number): void;

  protected step(dt: number): void {
    if (this.gone) return;
    this.timer -= dt;
    this.hurtTime -= dt;
    this.walked += Math.abs(this.body.velocity.x) * dt;

    if (this.state === 'dizzy') {
      this.body.setVelocityX(this.body.velocity.x * 0.88);
      if (this.timer <= 0) this.become('calm');
    } else if (this.hurtTime <= 0) {
      this.think(dt);
    }

    const { player } = this.arena;
    const { strike } = player;
    if (strike && strike.swing !== this.lastSwing && this.touches(strike.left, strike.top, strike.right, strike.bottom)) {
      this.lastSwing = strike.swing;
      this.takeDamage(strike.damage, player.x);
      this.arena.freeze(45);
    }
    if (!this.gone && this.touchHurts && this.state !== 'dizzy' && this.touchesPlayer()) this.bump(player);
  }

  /** A bit smaller than the drawing, so a near miss is a miss. */
  private touchesPlayer(): boolean {
    const { body } = this.arena.player;
    return this.touches(body.x + 4, body.y + 6, body.right - 4, body.bottom - 2);
  }

  private bump(player: Player): void {
    const result = player.takeHit(this.x);
    if (result === 'hurt') {
      this.arena.freeze(60);
      this.become('rest', 0.7);
      this.body.setVelocityX(0);
    }
    if (result === 'parried') {
      this.arena.freeze(110);
      spark(this.scene, player.x + player.facing * 20, player.y - 44, 1.2);
      this.become('dizzy', PARRY.dizzyTime);
      this.body.setVelocity(player.facing * 210 * this.lightness, -150 * this.lightness);
    }
  }

  takeDamage(amount: number, fromX: number): void {
    if (this.gone) return;
    this.health -= this.state === 'dizzy' ? amount * 2 : amount;
    const middle = this.y - this.bodyH / 2;
    spark(this.scene, this.x, middle, 0.8);
    if (this.health <= 0) {
      this.gone = true;
      mobBook.beat(this.kind.id);
      dust(this.scene, this.x, middle, 14);
      return;
    }
    dust(this.scene, this.x, middle, 4);
    this.hurtTime = 0.2;
    if (this.lightness === 0) return;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * 240 * this.lightness, -120 * this.lightness);
    // Light ones lose their attack when they are hit.
    if (this.lightness === 1 && this.state !== 'dizzy') this.become('rest', 0.35);
  }

  protected become(state: State, time = 0): void {
    this.state = state;
    this.timer = time;
  }

  /** How far away he is, if he is about level with it and alive. */
  protected distanceToPlayer(): number {
    const { player } = this.arena;
    if (!player.alive || Math.abs(player.y - this.y) > 70) return Infinity;
    return Math.abs(player.x - this.x);
  }

  protected facePlayer(): void {
    this.facing = this.arena.player.x < this.x ? -1 : 1;
  }

  protected groundAt(x: number): boolean {
    return cellAt(Math.floor(x / TILE), Math.floor((this.y + 4) / TILE)) !== '.';
  }

  /** Walks up and down around the place where it started. */
  protected wander(speed: number, home: number, roam: number): void {
    const edge = this.x + this.facing * (this.bodyW / 2 + 6);
    const wall = this.facing > 0 ? this.body.blocked.right : this.body.blocked.left;
    if (wall || !this.groundAt(edge) || (this.x - home) * this.facing > roam) this.facing = -this.facing;
    this.body.setVelocityX(this.facing * speed);
  }

  update(delta: number): void {
    super.update(delta);
    const step = Math.floor(this.walked / 9) % 4;
    const pose: MobPose =
      this.state === 'dizzy' || this.state === 'ready' || this.state === 'attack' ? this.state : (`walk${step}` as MobPose);
    this.picture.setTexture(mobTexture(this.scene, this.kind.id, pose));
    // Shakes when hit, and trembles before an attack.
    const shake = this.hurtTime > 0 ? 4 : this.state === 'ready' ? 1.2 : 0;
    this.picture.setX(Math.sin(this.scene.time.now / 11) * shake).setAlpha(this.hurtTime > 0 ? 0.55 : 1);
    this.stars.setVisible(this.state === 'dizzy').setTexture(dizzyStars(this.scene, Math.floor(this.scene.time.now / 140) % 3));
  }
}

/** Walks around, then crouches and leaps at him. */
class Scribble extends Mob {
  private home = this.x;

  protected think(): void {
    const { body } = this;
    switch (this.state) {
      case 'calm': {
        this.wander(48, this.home, 2 * TILE);
        if (!body.blocked.down || this.distanceToPlayer() > 135) return;
        this.facePlayer();
        // It never leaps into a pit.
        if (this.groundAt(this.x + this.facing * 105)) this.become('ready', 0.5);
        break;
      }
      case 'ready':
        body.setVelocityX(0);
        if (this.timer > 0) return;
        this.become('attack', 0.1);
        body.setVelocity(this.facing * 290, -330);
        break;
      case 'attack':
        if (this.timer <= 0 && body.blocked.down) this.become('rest', 0.7);
        break;
      default:
        if (body.blocked.down) body.setVelocityX(0);
        if (this.timer <= 0) this.become('calm');
    }
  }
}

/** Stands still and spits ink at him when it can see him. */
class InkBottle extends Mob {
  protected touchHurts = false;
  protected lightness = 0;

  protected think(): void {
    const { player } = this.arena;
    if (this.state !== 'attack' && player.alive) this.facePlayer();
    switch (this.state) {
      case 'calm':
        if (this.seesPlayer()) this.become('ready', 0.6);
        break;
      case 'ready':
        if (this.timer > 0) return;
        this.become('attack', 0.2);
        this.arena.shoot(this, this.x, this.y - 40);
        break;
      default:
        if (this.timer > 0) return;
        if (this.state === 'attack') this.become('rest', 1.4);
        else this.become('calm');
    }
  }

  private seesPlayer(): boolean {
    const { player } = this.arena;
    const from = { x: this.x, y: this.y - 40 };
    const to = { x: player.x, y: player.y - 38 };
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (!player.alive || distance > 380) return false;
    for (let d = 0; d < distance; d += 10) {
      const x = Phaser.Math.Linear(from.x, to.x, d / distance);
      const y = Phaser.Math.Linear(from.y, to.y, d / distance);
      if (cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#') return false;
    }
    return true;
  }
}

/** Big and slow, until it charges. Running into a wall makes it dizzy too. */
class Eraser extends Mob {
  protected lightness = 0.35;
  private home = this.x;

  protected think(): void {
    const { body } = this;
    const wall = this.facing > 0 ? body.blocked.right : body.blocked.left;
    switch (this.state) {
      case 'calm':
        this.wander(34, this.home, 3 * TILE);
        if (this.distanceToPlayer() > 250) return;
        this.facePlayer();
        this.become('ready', 0.65);
        break;
      case 'ready':
        body.setVelocityX(0);
        if (this.timer <= 0) this.become('attack', 0.8);
        break;
      case 'attack':
        body.setVelocityX(this.facing * 420);
        if (wall) {
          this.arena.freeze(60);
          dust(this.scene, this.x + this.facing * 26, this.y - 20, 6);
          this.become('dizzy', 1.2);
          body.setVelocity(-this.facing * 120, -80);
        } else if (this.timer <= 0 || !this.groundAt(this.x + this.facing * 44)) {
          body.setVelocityX(0);
          this.become('rest', 0.9);
        }
        break;
      default:
        body.setVelocityX(0);
        if (this.timer <= 0) this.become('calm');
    }
  }
}

export const MOB_CLASSES = { scribble: Scribble, inkBottle: InkBottle, eraser: Eraser };

/** Little stars that go around the head. */
function dizzyStars(scene: Phaser.Scene, frame: number): string {
  return drawnTexture(scene, `dizzy:${frame}`, 60, 24, (pencil) => {
    for (let i = 0; i < 3; i++) {
      const angle = ((i + frame / 3) / 3) * Math.PI * 2;
      const x = 30 + Math.cos(angle) * 20;
      const y = 12 + Math.sin(angle) * 5;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI + 0.3;
        const dx = Math.cos(a) * 5;
        const dy = Math.sin(a) * 5;
        pencil.stroke([{ x: x - dx, y: y - dy }, { x: x + dx, y: y + dy }], { width: 1.8, dark: 1.4, wobble: 0, taper: false });
      }
    }
  });
}
