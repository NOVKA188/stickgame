import Phaser from 'phaser';
import { APPEARS, Boss, follow, NOWHERE, RETURNED, type Move } from './Boss';
import { RES } from './config';
import { dust, scraps, shake } from './effects';
import type { Arena } from './Mob';
import type { MobKind } from './mobs';
import { cuttingTexture, HALF_ORIGIN, SCREW, scissorsHalf, splinterTexture } from './scissorsArt';
import { sound } from './sound';

/** The middle of its body, above its feet: it turns around this. */
const MIDDLE = 58;
/** Seconds it hangs in the air before it drops on him. */
const HANG = 0.2;

/** Walks on the points of its blades. It snaps at him, drops on him, rolls like a wheel, and throws what it cuts off. */
export class Scissors extends Boss {
  /** How far its blades are open, in radians to each side. */
  private open = 0.12;
  /** How far it is turned around its middle, seen while it faces right. */
  private turn = 0;
  private age = 0;
  private fired = 0;
  /** What it does in the air. */
  private flight: 'up' | 'hang' | 'down' = 'up';
  private hung = 0;
  /** Its points are in the floor. */
  private planted = false;
  private halves = ([1, -1] as const).map((side) =>
    this.scene.add.image(0, -SCREW, scissorsHalf(this.scene, side, 'angry')).setOrigin(HALF_ORIGIN.x, HALF_ORIGIN.y).setScale(1 / RES),
  );

  constructor(arena: Arena, kind: MobKind, x: number, feetY: number) {
    super(arena, kind, x, feetY);
    this.parts.add(this.halves);
    this.stars.setY(-142);
    this.alarm.setPosition(0, -128);
  }

  protected moves: Record<string, Move> = {
    /** Blades first, straight at him. He can slide under it. */
    snap: {
      ready: 0.8,
      rest: 1.15,
      touch: true,
      suits: (distance) => distance < 400,
      windUp: () => this.body.setVelocityX(-this.facing * 200),
      begin: () => dust(this.scene, this.x - this.facing * 40, this.y, 5),
      during: (time) => {
        const { body, facing } = this;
        body.setVelocityX(facing * 530);
        if (facing > 0 ? body.blocked.right : body.blocked.left) {
          this.arena.freeze(70);
          shake(this.scene, 5, 140, { x: 1, y: 0 });
          sound.play('slam');
          dust(this.scene, this.x + facing * 60, this.y - MIDDLE, 9);
          this.become('dizzy', 1.2);
          body.setVelocity(-facing * 130, -90);
          return true;
        }
        if (time <= 0.46) return false;
        sound.play('snip');
        return true;
      },
    },
    /** Up above him, a moment of rest, then down. Its points stay in the floor for a while. */
    drop: {
      ready: 0.65,
      rest: 1.5,
      touch: true,
      tiring: true,
      begin: () => {
        const { player } = this.arena;
        this.flight = 'up';
        this.squash = 1.2;
        const way = Phaser.Math.Clamp(player.x + player.body.velocity.x * 0.15 - this.x, -420, 420);
        this.body.setVelocity(way / 0.42, -800);
        dust(this.scene, this.x, this.y, 7);
      },
      during: (time) => {
        const { body } = this;
        if (this.flight === 'up' && (body.velocity.y > -40 || time > 0.42)) {
          this.flight = 'hang';
          this.hung = time;
          body.setAllowGravity(false);
          body.setVelocity(0, 0);
          sound.play('snip');
        }
        if (this.flight === 'hang' && time > this.hung + HANG) {
          this.flight = 'down';
          body.setAllowGravity(true);
          body.setVelocityY(860);
        }
        if (this.flight !== 'down' || !body.blocked.down) return false;
        this.planted = true;
        this.squash = 0.8;
        shake(this.scene, 8, 200, { x: 0, y: 1 });
        sound.play('slam');
        scraps(this.scene, this.x, this.y, 7);
        for (const side of [-1, 1]) dust(this.scene, this.x + side * 24, this.y, 6);
        return true;
      },
    },
    /** Rolls through the room until it meets a wall. He has to jump. */
    roll: {
      ready: 0.8,
      rest: 1.1,
      touch: true,
      begin: () => sound.play('whirl'),
      during: (time) => {
        const { body, facing } = this;
        body.setVelocityX(facing * 345);
        this.turn += (6.4 * Math.PI) / 60;
        if (Math.random() < 0.2) dust(this.scene, this.x - facing * 20, this.y, 1);
        if (!(facing > 0 ? body.blocked.right : body.blocked.left) && time < 2) return false;
        shake(this.scene, 4, 120, { x: 1, y: 0 });
        sound.play('knock');
        return true;
      },
    },
    /** Three curls of paper, thrown in a bow: at him, before him and behind him. */
    cut: {
      ready: 0.65,
      rest: 1,
      touch: false,
      suits: (distance) => distance > 140,
      begin: () => {
        this.fired = 0;
      },
      during: (time) => {
        if (this.fired < 3 && time >= this.fired * 0.24) {
          const { player } = this.arena;
          const from = { x: this.x + this.facing * 24, y: this.y - 104 };
          // It comes down where he stands, after this many seconds.
          const flight = 0.85;
          const pull = 1300;
          const goal = player.x + [0, -95, 95][this.fired++];
          const vy = (this.y - 20 - from.y) / flight - (pull * flight) / 2;
          this.arena.shoot(this, { texture: cuttingTexture(this.scene), ...from, vx: (goal - from.x) / flight, vy, halfW: 15, halfH: 15, pull: { x: 0, y: pull }, spin: 2.4, damage: RETURNED, wait: APPEARS });
          sound.play('snip');
          this.open = 0;
        }
        return time > 0.8;
      },
    },
  };

  protected thorn(): string {
    return splinterTexture(this.scene);
  }

  protected prowl(dt: number): void {
    this.age += dt;
    this.planted = false;
    const away = this.arena.player.x - this.x;
    if (Math.abs(away) > 30) this.facePlayer();
    this.body.setVelocityX(Math.abs(away) > 180 ? this.facing * 95 : 0);
  }

  protected become(...change: Parameters<Boss['become']>): void {
    super.become(...change);
    if (this.state !== 'attack') this.body.setAllowGravity(true);
    if (this.state === 'dizzy') this.planted = false;
  }

  protected danger(): Phaser.Geom.Rectangle {
    const { move, x, y, facing } = this;
    if (move === 'snap') return this.dangerArea.setTo(facing > 0 ? x - 4 : x - 74, y - 88, 78, 48);
    if (move === 'roll') return this.dangerArea.setTo(x - 34, y - 92, 68, 88);
    if (move === 'drop') return this.flight === 'down' ? this.dangerArea.setTo(x - 24, y - 90, 48, 90) : NOWHERE;
    return super.danger();
  }

  /** Nothing stops it when it drops or rolls. */
  protected afterHit(): void {
    if (this.move === 'snap') super.afterHit();
  }

  protected draw(delta: number): void {
    super.draw(delta);
    const { state, move } = this;
    const busy = state === 'ready' || state === 'attack';
    const walking = Math.abs(this.body.velocity.x) > 20 && state === 'calm';
    let open = this.asleep ? 0.05 : walking ? 0.16 + 0.14 * Math.sin(this.age * 13) : 0.14;
    let turn = 0;
    if (busy && move === 'snap') {
      turn = -Math.PI / 2;
      open = state === 'ready' ? 0.62 : 0.5;
    }
    if (busy && move === 'cut') open = state === 'ready' ? 0.45 : 0.4;
    if (busy && move === 'above') open = 0.7;
    if (busy && move === 'roll') open = 0.3;
    if (busy && move === 'drop') {
      open = state === 'attack' && this.flight === 'down' ? 0.02 : 0.5;
      if (state === 'ready') this.squash = follow(this.squash, 0.7, delta, 60);
    }
    if (state === 'dizzy') open = 0.4;
    if (this.planted) open = 0.06;
    this.open = follow(this.open, open, delta, open < this.open ? 26 : 70);
    // While it rolls, the attack turns it. Afterwards it goes on to the next upright position.
    if (!(state === 'attack' && move === 'roll')) {
      const full = Math.PI * 2;
      this.turn = follow(((this.turn % full) + full) % full > Math.PI ? (((this.turn % full) + full) % full) - full : ((this.turn % full) + full) % full, turn, delta, 60);
    }
    const down = this.planted ? 13 : 0;
    this.parts
      .setRotation(this.turn)
      .setPosition(this.parts.x - Math.sin(this.turn) * MIDDLE, (Math.cos(this.turn) - 1) * MIDDLE + down);
    this.halves.forEach((half, i) => {
      const side = i ? -1 : 1;
      half.setRotation(side * this.open).setTexture(scissorsHalf(this.scene, side, state === 'dizzy' ? 'dizzy' : 'angry'));
    });
  }
}
