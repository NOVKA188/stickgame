import Phaser from 'phaser';
import { Actor } from './Actor';
import { ADJECTIVES, MOVE, PARRY, RES, TILE } from './config';
import { dust, pencilMark, spark } from './effects';
import { cellAt } from './level';
import { COMPASS_LEG, compassHinge, compassPart, MOB_ORIGIN, mobTexture, warningMarks, type MobPose } from './mobArt';
import { mobBook, type BossId, type MobId, type MobKind } from './mobs';
import { drawGlue } from './nounArt';
import type { Pt } from './pencil';
import type { Player } from './Player';
import { inkBlot, type ShotPlan } from './Shot';
import type { Strike } from './strike';
import { drawnTexture } from './ui';

/** What enemies need from the scene they are in. */
export interface Arena extends Phaser.Scene {
  readonly player: Player;
  readonly mobs: readonly Mob[];
  /** Stops time for a moment, so a hit feels like a hit. */
  freeze(ms: number): void;
  shoot(from: Mob, plan: ShotPlan): void;
}

/**
 * calm: walking around. ready: the warning before an attack. attack: the attack itself.
 * rest: catching breath after it. dizzy: after a parry, cannot do anything and hits count double.
 * thrown: a parry turned it into something that flies at other enemies.
 */
export type State = 'calm' | 'ready' | 'attack' | 'rest' | 'dizzy' | 'thrown';

/** What all enemies share: taking hits, being parried, and hurting him by touch. */
export abstract class Mob extends Actor {
  /** Beaten or fallen off the page. The game removes it after the current frame. */
  gone = false;

  protected state: State = 'calm';
  /** Seconds left in the current state. */
  protected timer = 0;
  /** always: touching it hurts. attack: only while it attacks. never: only what it shoots hurts. */
  protected touchHurts: 'always' | 'attack' | 'never' = 'always';
  /** Share of the push it feels when hit. */
  protected lightness = 1;
  /** A hit interrupts what it is doing for a moment. */
  protected flinches = true;
  /** How many times harder hits are while it is dizzy. */
  protected dizzyDamage = 2;
  /** Sinks slowly while it is dizzy. */
  protected sinks = false;
  private flies = false;
  /** How far the drawing is turned, in radians, seen while it faces right. */
  protected lean = 0;
  protected health: number;
  protected hurtTime = 0;
  /** The last swings that hit it. */
  private hitBy: number[] = [];
  /** Seconds that glue still holds it. */
  private glued = 0;
  private glue: Phaser.GameObjects.Image;
  protected dangerArea = new Phaser.Geom.Rectangle();
  private walked = 0;
  protected picture: Phaser.GameObjects.Image;
  protected stars: Phaser.GameObjects.Image;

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
    const glueWidth = kind.width + 40;
    const glue = drawnTexture(arena, `glue:${kind.width}`, glueWidth, 34, (pencil, ctx) => {
      ctx.translate(glueWidth / 2, 28);
      drawGlue(pencil, kind.width / 2);
    });
    this.glue = arena.add.image(0, 0, glue).setOrigin(0.5, 28 / 34).setScale(1 / RES).setVisible(false);
    this.view.add([this.picture, this.stars, this.glue]);
    this.facing = -1;
    this.placeAt(x, feetY);
  }

  /** What it does in this step while it is not dizzy. */
  protected abstract think(dt: number): void;

  protected step(dt: number): void {
    if (this.gone) return;
    this.glued -= dt;
    this.hurtTime -= dt;
    // Glue stops everything it does, and its clock too.
    if (this.glued > 0) {
      this.body.setVelocityX(0);
      if (this.flies || this.body.velocity.y < 0) this.body.setVelocityY(0);
      this.takeStrikes();
      return;
    }
    this.timer -= dt;
    this.walked += Math.abs(this.body.velocity.x) * dt;

    if (this.state === 'dizzy') {
      this.body.setVelocityX(this.body.velocity.x * 0.88);
      if (this.sinks) this.body.setVelocityY(50);
      if (this.timer <= 0) this.become('calm');
    } else if (this.hurtTime <= 0 || !this.flinches) {
      this.think(dt);
    }

    this.takeStrikes();
    const { player } = this.arena;
    if (this.gone || (this.hurtTime > 0 && this.flinches) || this.state === 'dizzy' || this.state === 'thrown') return;
    const hurts = this.touchHurts === 'always' || (this.touchHurts === 'attack' && this.state === 'attack');
    if (hurts && this.touchesPlayer()) this.bump(player);
  }

  /** Whatever of his is in the way right now: what he holds, throws or slides into it with. */
  private takeStrikes(): void {
    const { player } = this.arena;
    for (const strike of player.strikes) {
      if (this.gone || this.hitBy.includes(strike.swing) || !this.touches(strike.left, strike.top, strike.right, strike.bottom)) continue;
      this.hitBy = [strike.swing, ...this.hitBy].slice(0, 5);
      this.struck(strike, this.x < strike.fromX ? -1 : 1);
      if (strike.sticky && this.state !== 'thrown') this.stick(ADJECTIVES.stickyTime);
      if (strike.aim === 'down' && strike.carries) player.bounce();
      this.arena.freeze(45);
    }
  }

  /** Glue holds it for this long. */
  protected stick(time: number): void {
    this.glued = time;
  }

  /** `away` is the side it is on. */
  protected struck({ aim, damage, push }: Strike, away: number): void {
    const { x, y } = { side: { x: away * 240, y: -120 }, up: { x: away * 40, y: -380 }, down: { x: 0, y: 160 } }[aim];
    this.takeDamage(damage, { x: x * push, y });
  }

  /** The part of it that hurts. */
  protected danger(): Phaser.Geom.Rectangle {
    const { body } = this;
    return this.dangerArea.setTo(body.x, body.y, body.width, body.height);
  }

  /** Where its hit comes from. */
  protected hitsFrom(): Pt {
    const { centerX: x, centerY: y } = this.danger();
    return { x, y };
  }

  /** His box counts a bit smaller than it is, so a near miss is a miss. */
  private touchesPlayer(): boolean {
    const { body } = this.arena.player;
    const { left, top, right, bottom } = this.danger();
    return left < body.right - 4 && right > body.x + 4 && top < body.bottom - 2 && bottom > body.y + 6;
  }

  private bump(player: Player): void {
    const result = player.takeHit(this.hitsFrom());
    if (result === 'hurt') {
      this.arena.freeze(60);
      this.afterHit();
    }
    if (result === 'blocked') {
      this.arena.freeze(40);
      this.afterHit();
    }
    if (result === 'parried') {
      this.arena.freeze(110);
      spark(this.scene, player.guardPoint.x, player.guardPoint.y, 1.2);
      this.parried(player);
    }
  }

  /** Its attack hit him. */
  protected afterHit(): void {
    this.become('rest', 0.7);
    this.body.setVelocityX(0);
    if (this.flies) this.body.setVelocityY(0);
  }

  protected parried(player: Player): void {
    this.become('dizzy', PARRY.dizzyTime);
    const away = this.x < player.x ? -1 : 1;
    this.body.setVelocity(away * 210 * this.lightness, -150 * this.lightness);
  }

  /** Something of its own hit it on the head. */
  stun(): void {
    this.become('dizzy', PARRY.dizzyTime);
  }

  /** `push` is how fast, and which way, the hit throws it. */
  takeDamage(amount: number, push: Pt): void {
    if (this.gone) return;
    this.health -= this.state === 'dizzy' ? amount * this.dizzyDamage : amount;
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
    this.body.setVelocity(push.x * this.lightness, push.y * this.lightness);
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

  /** From now on nothing pulls it down. */
  protected fly(): void {
    this.flies = true;
    this.body.setAllowGravity(false);
  }

  /** Flies towards a spot, no faster than this. */
  protected flyTo(x: number, y: number, speedX: number, speedY = speedX): void {
    const steps = 60;
    this.body.setVelocity(
      Phaser.Math.Clamp((x - this.x) * steps, -speedX, speedX),
      Phaser.Math.Clamp((y - this.y) * steps, -speedY, speedY),
    );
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

  /** Which drawing shows it. */
  protected pose(): MobPose {
    const { state } = this;
    if (state === 'dizzy' || state === 'ready' || state === 'attack') return state;
    return `walk${Math.floor(this.walked / 9) % 4}` as MobPose;
  }

  update(delta: number): void {
    super.update(delta);
    this.draw(delta);
    this.glue.setVisible(this.glued > 0);
    this.stars.setVisible(this.state === 'dizzy').setTexture(dizzyStars(this.scene, Math.floor(this.scene.time.now / 140) % 3));
  }

  /** Shows what it is doing. */
  protected draw(_delta: number): void {
    this.picture.setTexture(mobTexture(this.scene, this.kind.id, this.pose()));
    // Shakes when hit, and trembles before an attack.
    const shake = this.hurtTime > 0 ? 4 : this.state === 'ready' ? 1.2 : 0;
    // Turned around the middle of its body, not around its feet.
    const middle = this.bodyH / 2;
    this.picture
      .setRotation(this.lean)
      .setPosition(Math.sin(this.scene.time.now / 11) * shake - Math.sin(this.lean) * middle, (Math.cos(this.lean) - 1) * middle)
      .setAlpha(this.hurtTime > 0 ? 0.55 : 1);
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
  protected touchHurts = 'never' as const;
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
        this.arena.shoot(this, inkBlot(this.scene, this.x, this.y - 40, this.arena.player.middle));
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

/** Hovers in the air. A strike from above only pushes it down for a while, so he can bounce on it. */
class Crane extends Mob {
  protected touchHurts = 'attack' as const;
  protected sinks = true;
  private home = { x: this.x, y: this.y };
  private age = Math.random() * 4;
  /** How far it was pushed down. */
  private pushed = 0;

  protected think(dt: number): void {
    if (this.body.allowGravity) this.fly();
    this.age += dt;
    this.pushed = Math.max(0, this.pushed - 45 * dt);
    const { player } = this.arena;
    const dx = Math.abs(player.x - this.x);
    const dy = Math.abs(player.middle.y - (this.y - 18));
    const hover = this.home.y + Math.sin(this.age * Math.PI) * 14 + this.pushed;

    switch (this.state) {
      case 'calm':
        this.flyTo(this.home.x, hover, 60, 320);
        if (!player.alive || dx > 110 || dy > 50) return;
        this.facePlayer();
        this.become('ready', 0.5);
        break;
      case 'ready':
        this.body.setVelocity(-this.facing * 30, 0);
        if (this.timer <= 0) this.become('attack', 0.25);
        break;
      case 'attack':
        this.body.setVelocity(this.facing * 320, 0);
        if (this.timer <= 0) this.become('rest', 1);
        break;
      default:
        this.flyTo(this.home.x, hover, 60, 320);
        if (this.timer <= 0) this.become('calm');
    }
  }

  protected struck(strike: Strike, away: number): void {
    if (strike.aim !== 'down') return super.struck(strike, away);
    this.pushed = Math.min(110, this.pushed + 36);
    if (this.state === 'ready' || this.state === 'attack') this.become('rest', 0.5);
    dust(this.scene, this.x, this.y - 30, 3);
  }

  protected pose(): MobPose {
    // Its wings go up and down with time, it hardly moves sideways.
    return this.state === 'calm' || this.state === 'rest' ? (`walk${Math.floor(this.age * 7) % 4}` as MobPose) : super.pose();
  }
}

/** Presses itself down and shoots straight up. Parried while he is above it, it throws him very high. */
class Pen extends Mob {
  protected touchHurts = 'attack' as const;
  protected lightness = 0;

  protected think(): void {
    const { body } = this;
    const { player } = this.arena;
    switch (this.state) {
      case 'calm': {
        const above = this.y - player.y;
        if (!player.alive || !body.blocked.down || Math.abs(player.x - this.x) > 70 || above < -4 || above > 240) return;
        this.facePlayer();
        this.become('ready', 0.5);
        break;
      }
      case 'ready':
        if (this.timer > 0) return;
        this.become('attack', 0.4);
        dust(this.scene, this.x, this.y, 5);
        body.setAllowGravity(false);
        body.setVelocityY(-420);
        break;
      case 'attack':
        if (this.timer <= 0 || body.blocked.up) this.drop('rest', 1.3);
        break;
      default:
        // It hit him on the way up.
        if (!body.allowGravity) this.drop('rest', 1.3);
        if (this.timer <= 0) this.become('calm');
    }
  }

  private drop(state: State, time: number): void {
    this.become(state, time);
    this.body.setAllowGravity(true);
    this.body.setVelocityY(-40);
  }

  protected struck(strike: Strike, away: number): void {
    super.struck(strike, away);
    if (this.state === 'attack') this.drop('rest', 1.3);
  }

  protected parried(player: Player): void {
    this.drop('dizzy', PARRY.dizzyTime);
    if (player.y < this.y - this.bodyH / 2) player.throwUp(PEN_THROW);
  }

  protected pose(): MobPose {
    return this.state === 'rest' ? 'rest' : super.pose();
  }
}

/** Speed upwards from a parried pen: about 7 tiles above where he was hit. */
const PEN_THROW = 980;

/** Glides back and forth high up and dives at him. A parry sends it off to hit another enemy. */
class Plane extends Mob {
  protected touchHurts = 'attack' as const;
  private home = { x: this.x, y: this.y };
  private way = 1;
  private course?: number;
  /** Its nose is in the ground. */
  private stuck = false;

  protected think(): void {
    const { body } = this;
    const { player } = this.arena;
    if (body.allowGravity) this.fly();
    switch (this.state) {
      case 'calm': {
        if (this.y > this.home.y + 6) {
          // Climbing back up after a dive.
          this.flyTo(this.x, this.home.y, 0, 120);
          return;
        }
        if ((this.x - this.home.x) * this.facing > 100 || body.blocked.left || body.blocked.right) this.facing = this.x > this.home.x ? -1 : 1;
        body.setVelocity(this.facing * 110, 0);
        const below = player.middle.y - (this.y - 16);
        if (player.alive && Math.abs(player.x - this.x) < 90 && below > 60 && below < 260) {
          this.facePlayer();
          this.become('ready', 0.55);
        }
        break;
      }
      case 'ready': {
        body.setVelocity(0, 0);
        if (this.timer > 0) return;
        this.facePlayer();
        const { x, y } = player.middle;
        const steep = Phaser.Math.Clamp(Math.atan2(y - (this.y - 16), Math.abs(x - this.x)), 0.96, 1.4);
        this.become('attack', 0.9);
        this.stuck = false;
        body.setVelocity(this.facing * Math.cos(steep) * 400, Math.sin(steep) * 400);
        break;
      }
      case 'attack':
        if (!body.blocked.none || this.timer <= 0) {
          this.stuck = body.blocked.down;
          if (this.stuck) dust(this.scene, this.x + this.facing * 10, this.y, 4);
          body.setVelocity(0, 0);
          this.become('rest', this.stuck ? 1 : 0.2);
        }
        break;
      case 'thrown':
        this.soar();
        break;
      default:
        body.setVelocity(0, 0);
        if (this.timer <= 0) this.become('calm');
    }
  }

  protected parried(player: Player): void {
    const target = this.nearestTarget();
    this.way = this.facing = target ? Math.sign(target.x - this.x) || 1 : player.facing;
    this.become('thrown', LOOP_TIME);
  }

  /** One loop, then straight on, or at an enemy in front of it, until it hits something. */
  private soar(): void {
    let turn = Math.max(0, this.timer / LOOP_TIME) * Math.PI * 2;
    if (this.timer <= 0 && this.course === undefined) {
      const target = this.nearestTarget(this.way);
      this.course = target ? this.steepness(target) : 0;
    }
    turn += this.course ?? 0;
    this.body.setVelocity(this.way * Math.cos(turn) * 520, Math.sin(turn) * 520);
    this.lean = turn;
    if (this.timer > 0) return;
    const hit = this.arena.mobs.find((mob) => {
      const { body } = mob;
      return mob !== this && !mob.gone && this.touches(body.x - 6, body.y - 6, body.right + 6, body.bottom + 6);
    });
    hit?.takeDamage(2, { x: this.way * 240, y: -120 });
    if (hit || !this.body.blocked.none || this.timer < -3) this.takeDamage(99, { x: 0, y: 0 });
  }

  /** The nearest enemy it could fly to, on any side or only on this one. */
  private nearestTarget(way = 0): Mob | undefined {
    const far = (mob: Mob) => Math.abs(mob.x - this.x);
    return this.arena.mobs
      .filter((mob) => mob !== this && !mob.gone && far(mob) > 20 && far(mob) < 500 && Math.abs(this.steepness(mob)) <= 0.7)
      .filter((mob) => way === 0 || (mob.x - this.x) * way > 0)
      .sort((a, b) => far(a) - far(b))[0];
  }

  /** How steep the way to this enemy is, in radians. */
  private steepness(mob: Mob): number {
    return Math.atan2(mob.y - 18 - (this.y - 16), Math.abs(mob.x - this.x));
  }

  protected pose(): MobPose {
    return this.state === 'rest' && this.stuck ? 'rest' : super.pose();
  }
}

/** How long a parried plane needs for its loop, in seconds. */
const LOOP_TIME = 0.34;

/** A folded paper mouth. Shut, hits only push it around. It opens towards him to bite, and that is when it can be hurt. */
class FortuneTeller extends Mob {
  protected touchHurts = 'attack' as const;
  protected sinks = true;
  private home = { x: this.x, y: this.y };
  private age = 0;
  /** Which way its mouth points. */
  private mouth: Pt = { x: 1, y: 0 };
  /** Its mouth is still open after a bite. */
  private gaping = false;

  protected think(dt: number): void {
    const { body } = this;
    if (body.allowGravity) this.fly();
    this.age += dt;
    switch (this.state) {
      case 'calm':
        this.gaping = false;
        this.lean = 0;
        this.follow();
        break;
      case 'ready':
        body.setVelocity(this.mouth.x * -22, this.mouth.y * -22);
        if (this.timer <= 0) this.become('attack', 0.28);
        break;
      case 'attack':
        body.setVelocity(this.mouth.x * 340, this.mouth.y * 340);
        if (this.timer > 0) return;
        this.gaping = true;
        this.become('rest', 0.8);
        break;
      default:
        body.setVelocity(body.velocity.x * 0.88, body.velocity.y * 0.88);
        if (this.timer <= 0) this.become('calm');
    }
  }

  /** Floats after him, not too far from home, and opens its mouth when he is close. */
  private follow(): void {
    const { player } = this.arena;
    const { x, y } = player.middle;
    const [dx, dy] = [x - this.x, y - (this.y - 23)];
    const awake = player.alive && Math.abs(x - this.home.x) < 270 && Math.abs(dy) < 230;
    const bob = Math.sin(this.age * 3) * 6;
    this.flyTo(
      awake ? Phaser.Math.Clamp(x, this.home.x - 110, this.home.x + 110) : this.home.x,
      (awake ? Phaser.Math.Clamp(y + 23, this.home.y - 90, this.home.y + 60) : this.home.y) + bob,
      55,
    );
    if (!awake) return;
    this.facePlayer();
    if (Math.hypot(dx, dy) > 130) return;
    const sideways = Math.abs(dx) > Math.abs(dy) * 0.8;
    this.mouth = sideways ? { x: this.facing, y: 0 } : { x: 0, y: Math.sign(dy) };
    this.lean = (this.mouth.y * Math.PI) / 2;
    this.become('ready', 0.55);
  }

  protected struck(strike: Strike, away: number): void {
    const open = this.state === 'ready' || this.state === 'attack' || this.gaping;
    const intoIt = { side: this.mouth.x === -away, down: this.mouth.y === -1, up: this.mouth.y === 1 }[strike.aim];
    this.gaping = false;
    if (this.state === 'dizzy' || (open && intoIt)) return super.struck(strike, away);
    spark(this.scene, this.x - (strike.aim === 'side' ? away * 22 : 0), this.y - 23, 0.5);
    this.become('rest', 0.35);
    const push = { side: { x: away * 330, y: 0 }, up: { x: 0, y: -330 }, down: { x: 0, y: 220 } }[strike.aim];
    this.body.setVelocity(push.x, push.y);
  }

  protected afterHit(): void {
    super.afterHit();
    this.gaping = true;
  }

  protected parried(player: Player): void {
    this.gaping = false;
    this.lean = 0;
    super.parried(player);
  }

  protected pose(): MobPose {
    if (this.state === 'rest' && this.gaping) return 'rest';
    return this.state === 'calm' || this.state === 'rest' ? (`walk${Math.floor(this.age * 6) % 4}` as MobPose) : super.pose();
  }
}

/** Sits in a wall and shoots across to the other one. While its point is in a wall, he can bounce on it. */
class Pushpin extends Mob {
  protected touchHurts = 'attack' as const;
  protected lightness = 0;
  private home = this.y;
  private stuck = this.findWall();

  private findWall(): boolean {
    this.fly();
    const col = Math.floor(this.x / TILE);
    this.facing = cellAt(col + 1, Math.floor((this.y - 11) / TILE)) === '#' ? 1 : -1;
    this.placeAt((col + (this.facing > 0 ? 1 : 0)) * TILE - (this.facing * this.bodyW) / 2, this.y);
    return true;
  }

  protected think(): void {
    const { body, facing } = this;
    const { player } = this.arena;
    const arrived = facing > 0 ? body.blocked.right : body.blocked.left;
    switch (this.state) {
      case 'calm': {
        body.setVelocity(0, 0);
        const across = (player.x - this.x) * -facing;
        if (!player.alive || across < 0 || across > 170 || Math.abs(player.middle.y - (this.y - 11)) > 70) return;
        // Pulls itself out and turns around.
        this.stuck = false;
        this.facing = -facing;
        dust(this.scene, this.x - this.facing * 14, this.y - 11, 3);
        this.become('ready', 0.5);
        break;
      }
      case 'ready':
        // Takes aim along the wall, ahead of him while he slides down, then holds still for a moment.
        if (this.timer > 0.18) {
          const slide = Phaser.Math.Clamp(player.body.velocity.y, -MOVE.wallSlideSpeed, MOVE.wallSlideSpeed);
          const aim = player.middle.y + 11 + slide * 0.35;
          this.flyTo(this.x, Phaser.Math.Clamp(aim, this.home - 70, this.home + 70), 0, 170);
        } else {
          body.setVelocity(0, 0);
        }
        if (this.timer <= 0) this.become('attack', 1.5);
        break;
      case 'attack':
      case 'thrown':
        body.setVelocity(facing * (this.state === 'thrown' ? 620 : 450), 0);
        if (!arrived && this.timer > 0) return;
        body.setVelocity(0, 0);
        this.stuck = arrived;
        dust(this.scene, this.x + facing * 14, this.y - 11, 4);
        // Sent back by a parry, it sits deep in the wall for a while.
        if (this.state === 'thrown') this.become('dizzy', 3);
        else this.become('rest', 1);
        break;
      default:
        body.setVelocity(0, 0);
        if (this.timer <= 0) this.become('calm');
    }
  }

  protected struck(strike: Strike, away: number): void {
    if (strike.aim === 'down' && this.stuck) dust(this.scene, this.x, this.y - 22, 3);
    else super.struck(strike, away);
  }

  /** Nothing stops it before the wall. */
  protected afterHit(): void {}

  protected parried(player: Player): void {
    this.facing = this.x < player.x ? -1 : 1;
    this.become('thrown', 1.5);
  }
}

/** How far from its needle the compass draws. */
const CIRCLE = 118;
/** Seconds it needs for half a circle. */
const SWEEP_TIME = 0.5;

/** Plants its needle and draws half a circle around itself. The pencil hurts, close to the needle it is safe. */
class Compass extends Mob {
  protected touchHurts = 'attack' as const;
  protected lightness = 0.3;
  private home = this.x;
  /** Where its pencil is, seen from its needle while it faces right. */
  private tip: Pt = { x: 38, y: 0 };
  private age = 0;
  /** How long it has been drawing its half circle. */
  private drawing = 0;
  private legs = this.arena.add.container(0, 0);
  private needle = this.arena.add.image(0, 0, compassPart(this.arena, 'needle')).setOrigin(0.1, 0.5);
  private pencil = this.arena.add.image(0, 0, compassPart(this.arena, 'pencil')).setOrigin(0.1, 0.5);
  private head = this.arena.add.image(0, 0, compassPart(this.arena, 'head')).setOrigin(0.5, 0.6).setScale(1 / RES);
  private alarm = this.arena.add.image(0, 0, warningMarks(this.arena)).setOrigin(0.5, 1).setScale(1 / RES);

  protected think(dt: number): void {
    const { body } = this;
    this.age += dt;
    switch (this.state) {
      case 'calm':
        this.wander(32, this.home, 2.5 * TILE);
        // Walks by opening and closing its legs.
        this.tip = { x: 37 + Math.sin(this.age * 7) * 9, y: 0 };
        if (!body.blocked.down || this.distanceToPlayer() > 150) return;
        this.facePlayer();
        this.become('ready', 0.6);
        break;
      case 'ready':
        body.setVelocityX(0);
        this.tip = { x: Phaser.Math.Linear(this.tip.x, CIRCLE, 0.16), y: 0 };
        if (this.timer > 0) return;
        this.drawing = 0;
        this.become('attack');
        break;
      case 'attack': {
        body.setVelocityX(0);
        this.drawing += dt;
        const turn = Phaser.Math.Easing.Quadratic.InOut(Math.min(1, this.drawing / SWEEP_TIME)) * Math.PI;
        this.tip = { x: Math.cos(turn) * CIRCLE, y: -Math.sin(turn) * CIRCLE };
        pencilMark(this.scene, this.x + this.facing * this.tip.x, this.y + this.tip.y, Math.PI / 2 - turn * this.facing);
        if (this.drawing < SWEEP_TIME) return;
        // Its pencil is behind it now, so it turns around.
        this.facing = -this.facing;
        this.tip = { x: CIRCLE, y: 0 };
        this.become('rest', 1);
        break;
      }
      default:
        body.setVelocityX(0);
        this.tip = { x: Phaser.Math.Linear(this.tip.x, 38, 0.1), y: 0 };
        if (this.timer <= 0) this.become('calm');
    }
  }

  protected danger(): Phaser.Geom.Rectangle {
    const size = 22;
    return this.dangerArea.setTo(this.x + this.facing * this.tip.x - size / 2, this.y + this.tip.y - size / 2, size, size);
  }

  /** Its leg comes from the hinge. */
  protected hitsFrom(): Pt {
    const hinge = compassHinge(this.tip);
    return { x: this.x + this.facing * hinge.x, y: this.y + hinge.y };
  }

  /** It finishes its circle. */
  protected afterHit(): void {}

  protected parried(player: Player): void {
    super.parried(player);
    this.tip = { x: 38, y: 0 };
  }

  protected draw(delta: number): void {
    super.draw(delta);
    if (!this.legs.length) {
      this.legs.add([this.needle, this.pencil, this.head, this.alarm]);
      this.view.addAt(this.legs, 0);
    }
    const dizzy = this.state === 'dizzy';
    this.picture.setVisible(dizzy);
    this.legs.setVisible(!dizzy).setPosition(this.picture.x, 0).setAlpha(this.picture.alpha);
    const hinge = compassHinge(this.tip);
    const place = (leg: Phaser.GameObjects.Image, end: Pt) =>
      leg
        .setPosition(hinge.x, hinge.y)
        .setRotation(Math.atan2(end.y - hinge.y, end.x - hinge.x))
        .setScale(Math.hypot(end.x - hinge.x, end.y - hinge.y) / COMPASS_LEG / RES, 1 / RES);
    place(this.needle, { x: 0, y: 0 });
    place(this.pencil, this.tip);
    this.head.setPosition(hinge.x, hinge.y);
    this.alarm.setPosition(hinge.x, hinge.y - 12).setVisible(this.state === 'ready');
  }
}

type MobClass = new (arena: Arena, kind: MobKind, x: number, feetY: number) => Mob;

export const MOB_CLASSES: Record<Exclude<MobId, BossId>, MobClass> = { scribble: Scribble, inkBottle: InkBottle, eraser: Eraser, crane: Crane, pen: Pen, plane: Plane, fortuneTeller: FortuneTeller, pushpin: Pushpin, compass: Compass };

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
