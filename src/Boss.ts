import Phaser from 'phaser';
import { RES } from './config';
import { CALCULATOR_ORIGIN, calculatorBody, calculatorDisplay, HINGE, SCREEN, signTexture, STAPLER_ORIGIN, staplerPart, stapleTexture, waveTexture, type Display, type Sign } from './bossArt';
import { breakApart, dust, scraps, shake, spark } from './effects';
import { level } from './level';
import { Mob, type Arena, type State } from './Mob';
import { warningMarks } from './mobArt';
import { mobBook, type BossId, type MobKind } from './mobs';
import type { Pt } from './pencil';
import type { Player } from './Player';
import { towards } from './Shot';
import { sound } from './sound';

/** One of the attacks of a boss. Times are seconds. */
interface Move {
  /** How long it warns before, and how long it catches its breath after. */
  ready: number;
  rest: number;
  /** Whether touching it hurts while it does this. */
  touch: boolean;
  /** Whether it makes sense when he is this far away. Without this, always. */
  suits?(distance: number): boolean;
  /** It always catches its breath after this one, also when it is angry. */
  tiring?: boolean;
  begin(): void;
  /** The last moment of the warning, right before the attack: he can see that it comes now. */
  windUp?(): void;
  /** Runs in every step. Returns whether the attack is over. */
  during(time: number): boolean;
}

/** With half of its name erased, a boss does everything in this share of the time, and attacks twice in a row. */
const HASTE = 0.8;
/** How long the wind-up takes. */
const WIND_UP = 0.2;
/** How annoyed it is when he strikes down on it: 1 more every time, and it forgets one in this many seconds. */
const ANNOYED = 1.5;
const FORGETS = 2.5;
/** Seconds a shot hangs in front of the boss before it flies. */
const APPEARS = 0.18;
/** What a shot does to a boss that gets it back. */
const RETURNED = 8;

/**
 * Waits asleep until the fight begins (see Fight.ts). Then it moves closer, picks an attack, warns, attacks and rests.
 * It uses all of its attacks before one comes again.
 */
export abstract class Boss extends Mob {
  protected lightness = 0;
  protected flinches = false;
  protected dizzyDamage = 1.5;
  protected touchHurts: 'attack' | 'never' = 'attack';
  protected abstract moves: Record<string, Move>;
  /** What it shoots up at him when he jumps on it again and again. */
  protected abstract thorn(): string;
  /** The attack it warns of, or does. One of `moves`, or 'above'. */
  protected move = '';
  protected asleep = true;
  /** Its picture is made of parts, so they can move. */
  protected parts: Phaser.GameObjects.Container;
  /** How high it is drawn: below 1 it ducks. */
  protected squash = 1;
  protected alarm: Phaser.GameObjects.Image;
  /** Attacks it has not used in this round. */
  private bag: string[] = [];
  private spent = 0;
  /** The second attack in a row. */
  private second = false;
  /** Seconds until glue works on it again. */
  private glueproof = 0;
  private annoyed = 0;
  private volleys = 0;
  /** Bouncing on its head is fine once or twice. Then two rows of thorns shoot up, so he has to come down next to it. */
  private above: Move = {
    ready: 0.42,
    rest: 0.6,
    touch: false,
    begin: () => {
      this.volleys = 0;
      this.annoyed = 0;
    },
    during: (time) => {
      if (this.volleys < 2 && time >= this.volleys * 0.2) {
        for (const side of [-1, 0, 1]) {
          this.arena.shoot(this, { texture: this.thorn(), x: this.x + side * 28, y: this.y - this.bodyH - 6, vx: side * (90 + this.volleys * 70), vy: -600, halfW: 12, halfH: 12, damage: RETURNED, sharp: true });
        }
        this.volleys++;
        this.squash = 0.86;
      }
      return time > 0.4;
    },
  };

  constructor(arena: Arena, kind: MobKind, x: number, feetY: number) {
    super(arena, kind, x, feetY);
    this.parts = arena.add.container(0, 0);
    this.alarm = arena.add.image(0, 0, warningMarks(arena)).setOrigin(0.5, 1).setScale(1.3 / RES).setVisible(false);
    this.picture.setVisible(false);
    this.view.addAt(this.parts, 0);
    this.view.add(this.alarm);
  }

  /** What it does between two attacks, while it stands on the floor. */
  protected abstract prowl(dt: number): void;

  /** Letters of its name that are not erased yet. */
  get lettersLeft(): number {
    return Math.ceil((Math.max(0, this.health) / this.kind.health) * this.kind.name.length);
  }

  protected get angry(): boolean {
    return this.health <= this.kind.health / 2;
  }

  private get current(): Move {
    return this.move === 'above' ? this.above : this.moves[this.move];
  }

  protected get haste(): number {
    return this.angry ? HASTE : 1;
  }

  wake(): void {
    this.asleep = false;
    sound.play('roar');
    this.facePlayer();
    this.body.setVelocityY(-260);
    this.become('calm', 1);
  }

  protected step(dt: number): void {
    if (this.asleep) return;
    this.glueproof -= dt;
    super.step(dt);
  }

  protected think(dt: number): void {
    const { body } = this;
    const { player } = this.arena;
    const standing = body.blocked.down;
    this.annoyed = Math.max(0, this.annoyed - dt / FORGETS);
    if (this.annoyed >= ANNOYED && this.move !== 'above' && this.state !== 'attack') this.shakeOff();
    switch (this.state) {
      case 'calm':
        if (standing) this.prowl(dt);
        if (this.timer > 0 || !standing || !player.alive) return;
        this.second = false;
        this.prepare();
        break;
      case 'ready':
        if (standing) body.setVelocityX(0);
        if (this.timer < WIND_UP) this.current.windUp?.();
        if (this.timer > 0) return;
        this.spent = 0;
        this.become('attack');
        this.current.begin();
        break;
      case 'attack': {
        const move = this.current;
        this.spent += dt;
        if (!move.during(this.spent) || this.state !== 'attack') return;
        body.setVelocityX(0);
        if (this.angry && !this.second && !move.tiring && player.alive) {
          this.second = true;
          this.prepare();
        } else {
          this.become('rest', move.rest * this.haste);
        }
        break;
      }
      default:
        if (standing) body.setVelocityX(0);
        if (this.timer <= 0) this.become('calm', 0.5 * this.haste);
    }
  }

  protected trodden(): void {
    if (this.state !== 'dizzy') this.annoyed++;
  }

  private shakeOff(): void {
    this.move = 'above';
    this.touchHurts = 'never';
    this.second = false;
    this.become('ready', this.above.ready * this.haste);
  }

  private prepare(): void {
    this.facePlayer();
    const distance = Math.abs(this.arena.player.x - this.x);
    const fits = (name: string) => this.moves[name].suits?.(distance) ?? true;
    if (!this.bag.some(fits)) this.bag = Phaser.Utils.Array.Shuffle(Object.keys(this.moves));
    this.move = this.bag.find(fits)!;
    this.bag = this.bag.filter((name) => name !== this.move);
    this.touchHurts = this.moves[this.move].touch ? 'attack' : 'never';
    this.become('ready', this.moves[this.move].ready * this.haste);
  }

  protected become(state: State, time = 0): void {
    // Only until it is over: then he can annoy it again.
    if (state !== 'ready' && state !== 'attack' && this.move === 'above') this.move = '';
    super.become(state, time);
  }

  /** It is too big to be held for long, and then not again right away. */
  protected stick(time: number): void {
    if (this.glueproof > 0) return;
    this.glueproof = 6;
    super.stick(time / 2);
  }

  takeDamage(amount: number, push: Pt): void {
    if (this.asleep || this.gone) return;
    const wasAngry = this.angry;
    super.takeDamage(amount, push);
    if (this.gone || !this.angry || wasAngry) return;
    shake(this.scene, 6, 350);
    sound.play('roar');
    dust(this.scene, this.x, this.y - this.bodyH, 12);
    scraps(this.scene, this.x, this.y - this.bodyH, 8);
  }

  /** Its parts fly off in all directions. */
  protected die(): void {
    const { scene } = this;
    this.gone = true;
    mobBook.beat(this.kind.id);
    this.arena.freeze(320);
    shake(scene, 9, 500);
    sound.play('kill');
    sound.play('slam');
    sound.play('win');
    dust(scene, this.x, this.y - 40, 26);
    for (let i = 0; i < 7; i++) {
      const at = { x: this.x + (Math.random() - 0.5) * 130, y: this.y - 20 - Math.random() * this.bodyH };
      scene.time.delayedCall(i * 90, () => {
        spark(scene, at.x, at.y, 1.2);
        scraps(scene, at.x, at.y, 4);
      });
    }
    breakApart(scene, this.parts.list as Phaser.GameObjects.Image[], 0, 200);
    this.arena.beaten(this);
  }

  protected draw(delta: number): void {
    this.squash = follow(this.squash, 1, delta, 90);
    const shake = this.hurtTime > 0.1 ? 3 : this.state === 'ready' ? 1.4 : 0;
    this.parts
      .setPosition(Math.sin(this.scene.time.now / 11) * shake, 0)
      .setScale(1 / Math.sqrt(this.squash), this.squash)
      .setAlpha(this.hurtTime > 0.1 ? 0.65 : 1);
    this.alarm.setVisible(this.state === 'ready');
  }
}

const NOWHERE = new Phaser.Geom.Rectangle(0, -9999, 0, 0);

/** Goes most of the way to a value in about this many milliseconds. */
const follow = (value: number, goal: number, delta: number, time: number) => Phaser.Math.Linear(goal, value, Math.exp(-delta / time));

/** Lunges at him with its mouth open, leaps on top of him, and shoots staples. */
class Stapler extends Boss {
  /** How far its mouth is open, in radians. */
  private jaw = 0;
  private fired = 0;
  private age = 0;
  private base = this.scene.add.image(0, 0, staplerPart(this.scene, 'base')).setOrigin(STAPLER_ORIGIN.base.x, STAPLER_ORIGIN.base.y).setScale(1 / RES);
  private arm = this.scene.add.image(HINGE.x, HINGE.y, staplerPart(this.scene, 'arm')).setOrigin(STAPLER_ORIGIN.arm.x, STAPLER_ORIGIN.arm.y).setScale(1 / RES);

  constructor(arena: Arena, kind: MobKind, x: number, feetY: number) {
    super(arena, kind, x, feetY);
    this.parts.add([this.arm, this.base]);
    this.stars.setY(-128);
  }

  protected moves: Record<string, Move> = {
    bite: {
      ready: 0.75,
      rest: 1.15,
      touch: true,
      suits: (distance) => distance < 330,
      // It pulls back first.
      windUp: () => this.body.setVelocityX(-this.facing * 190),
      begin: () => dust(this.scene, this.x - this.facing * 70, this.y, 4),
      during: (time) => {
        const { body, facing } = this;
        body.setVelocityX(facing * 520);
        if (facing > 0 ? body.blocked.right : body.blocked.left) {
          // Teeth first into the wall.
          this.arena.freeze(70);
          shake(this.scene, 5, 140, { x: 1, y: 0 });
          sound.play('slam');
          dust(this.scene, this.x + facing * 80, this.y - 30, 9);
          this.become('dizzy', 1.2);
          body.setVelocity(-facing * 130, -90);
        }
        return time > 0.38;
      },
    },
    pounce: {
      ready: 0.75,
      rest: 1.15,
      touch: true,
      begin: () => {
        const { player } = this.arena;
        const way = Phaser.Math.Clamp(player.x + player.body.velocity.x * 0.2 - this.x, -360, 360);
        this.facePlayer();
        this.squash = 1.15;
        this.body.setVelocity(way / LEAP.time, -LEAP.speed);
        dust(this.scene, this.x, this.y, 6);
      },
      during: (time) => {
        if (time < 0.15 || !this.body.blocked.down) return false;
        this.squash = 0.68;
        shake(this.scene, 6, 180, { x: 0, y: 1 });
        sound.play('slam');
        for (const side of [-1, 1]) {
          dust(this.scene, this.x + side * 60, this.y, 5);
          this.arena.shoot(this, { texture: waveTexture(this.scene), x: this.x + side * 70, y: this.y - 18, vx: side * 300, vy: 0, halfW: 15, halfH: 11, damage: RETURNED, spin: 0, wait: APPEARS });
        }
        return true;
      },
    },
    staples: {
      ready: 0.7,
      rest: 1,
      touch: false,
      suits: (distance) => distance > 170,
      begin: () => {
        this.fired = 0;
      },
      during: (time) => {
        if (this.fired < 3 && time >= this.fired * 0.17) this.fire([0, -0.21, 0.2][this.fired++]);
        return time > 0.6;
      },
    },
  };

  private fire(aside: number): void {
    const from = { x: this.x + this.facing * 88, y: this.y - 46 };
    const { vx, vy } = towards(from, this.arena.player.middle, 340);
    const [cos, sin] = [Math.cos(aside), Math.sin(aside)];
    this.arena.shoot(this, { texture: stapleTexture(this.scene), ...from, vx: vx * cos - vy * sin, vy: vx * sin + vy * cos, halfW: 9, halfH: 9, damage: RETURNED, wait: APPEARS });
    this.jaw = 0;
  }

  protected thorn(): string {
    return stapleTexture(this.scene);
  }

  protected prowl(dt: number): void {
    this.age += dt;
    const away = this.arena.player.x - this.x;
    if (Math.abs(away) > 40) this.facePlayer();
    this.body.setVelocityX(Math.abs(away) > 150 ? this.facing * 80 : 0);
  }

  /** Only its mouth bites, not its back. Leaping up it hurts nobody, coming down it does. */
  protected danger(): Phaser.Geom.Rectangle {
    if (this.move !== 'bite') return this.body.velocity.y > 0 ? super.danger() : NOWHERE;
    return this.dangerArea.setTo(this.x + (this.facing > 0 ? -10 : -88), this.y - 84, 98, 84);
  }

  protected afterHit(): void {
    if (this.move === 'bite') super.afterHit();
  }

  protected draw(delta: number): void {
    super.draw(delta);
    const { state, move } = this;
    const biting = move === 'bite' && (state === 'ready' || state === 'attack');
    const aiming = move === 'staples' && (state === 'ready' || state === 'attack');
    const chatter = 0.05 + 0.05 * Math.sin(this.age * 16);
    const upwards = move === 'above' && (state === 'ready' || state === 'attack');
    const goal = this.asleep ? 0 : upwards ? 0.95 : biting ? 0.62 : aiming ? 0.36 : state === 'dizzy' ? 0.45 : state === 'rest' ? 0.12 : chatter;
    this.jaw = follow(this.jaw, goal, delta, goal < this.jaw ? 28 : 80);
    if (state === 'ready' && move === 'pounce') this.squash = follow(this.squash, 0.62, delta, 60);
    const flying = !this.body.blocked.down && !this.asleep;
    this.parts.setRotation(flying ? Phaser.Math.Clamp(this.body.velocity.y / 2600, -0.22, 0.22) : 0);
    this.alarm.setPosition(HINGE.x + Math.cos(this.jaw) * 110, HINGE.y - Math.sin(this.jaw) * 110 - 44);
    this.arm.setRotation(-this.jaw).setTexture(staplerPart(this.scene, state === 'dizzy' ? 'dizzyArm' : 'arm'));
  }
}

/** Take-off speed of its leap, and how long it is in the air. */
const LEAP = { speed: 650, time: 0.7 };

/** The size of the calculator when it lies on the floor in front of its feet. */
const LYING = { near: 44, far: 168, height: 88 };

/** Shows a sign on its display, and then does what the sign says. */
class Calculator extends Boss {
  protected touchHurts: 'attack' | 'never' = 'never';
  /** Fell over: it lies in front of its feet. */
  private flat = false;
  private hopRest = 0;
  private fired = 0;
  private lowFirst = true;
  /** How long the times sign is on its way. */
  private flight = 0;
  private tilt = 0;
  private falling = 0;
  private shell = this.scene.add.image(0, 0, calculatorBody(this.scene)).setOrigin(CALCULATOR_ORIGIN.x, CALCULATOR_ORIGIN.y).setScale(1 / RES);
  private display = this.scene.add.image(0, 0, calculatorDisplay(this.scene, 'off')).setScale(1 / RES);

  constructor(arena: Arena, kind: MobKind, x: number, feetY: number) {
    super(arena, kind, x, feetY);
    this.parts.add([this.shell, this.display]);
    this.shell.setX(-LYING.near);
    this.display.setPosition(SCREEN.x - LYING.near, SCREEN.y);
    this.alarm.setPosition(0, -136);
  }

  protected moves: Record<Exclude<Sign, 'power'>, Move> = {
    /** Plus signs fall from above. The one in the middle is for him. */
    plus: {
      ready: 0.6,
      rest: 1,
      touch: false,
      begin: () => {
        const { player } = this.arena;
        const { left, right } = this.room;
        for (let i = -3; i <= 3; i++) {
          const x = player.x + i * 135 + (i && (Math.random() - 0.5) * 24);
          if (x < left + 24 || x > right - 24) continue;
          this.throwSign('plus', { x, y: this.y - 345, vx: 0, vy: 0, halfW: 17, halfH: 17, wait: 0.6 + Math.abs(i) * 0.08, pull: { x: 0, y: 1100 } });
        }
      },
      during: (time) => time > 1,
    },
    /** One bar to jump over, and one to slide under. */
    minus: {
      ready: 0.6,
      rest: 0.9,
      touch: false,
      begin: () => {
        this.fired = 0;
        this.lowFirst = Math.random() < 0.5;
      },
      during: (time) => {
        if (this.fired < 2 && time >= this.fired * 0.8) {
          const low = (this.fired++ === 0) === this.lowFirst;
          this.throwSign('minus', { x: this.x + this.facing * 60, y: this.y - (low ? 13 : 58), vx: this.facing * 370, vy: 0, halfW: 46, halfH: 5 });
        }
        return time > 1;
      },
    },
    /** Flies past him, turns around and comes back. Sent back, it breaks the sum. */
    times: {
      ready: 0.6,
      rest: 0.7,
      touch: false,
      begin: () => {
        const range = Phaser.Math.Clamp(Math.abs(this.arena.player.x - this.x) + 90, 230, 520);
        const speed = Math.sqrt(2 * RETURN_PULL * range);
        this.flight = (2 * speed) / RETURN_PULL;
        this.throwSign('times', { x: this.x + this.facing * 30, y: this.y - 42, vx: this.facing * speed, vy: 0, halfW: 23, halfH: 23, spin: 2.2, pull: { x: -this.facing * RETURN_PULL, y: 0 }, damage: 12, stuns: true });
      },
      during: (time) => time > this.flight - 0.1,
    },
    /** Its two dots come bouncing. */
    divide: {
      ready: 0.6,
      rest: 1.1,
      touch: false,
      begin: () => {
        for (const speed of [165, 285]) {
          this.throwSign('dot', { x: this.x + this.facing * 40, y: this.y - 80, vx: this.facing * speed, vy: -330, halfW: 11, halfH: 11, pull: { x: 0, y: 1500 }, bounce: 640 });
        }
      },
      during: (time) => time > 0.7,
    },
    /** It lets itself fall on him, and needs a while to get up. */
    equals: {
      ready: 0.75,
      rest: 1.7,
      touch: true,
      tiring: true,
      suits: (distance) => {
        const far = this.x + (this.arena.player.x < this.x ? -1 : 1) * LYING.far;
        return distance < 200 && far > this.room.left && far < this.room.right;
      },
      begin: () => {
        this.falling = 0;
      },
      during: (time) => {
        this.falling = Math.min(1, time / FALL_TIME);
        if (time < FALL_TIME) return false;
        this.flat = true;
        shake(this.scene, 8, 220, { x: 0, y: 1 });
        sound.play('slam');
        for (const far of [60, 100, 140]) dust(this.scene, this.x + this.facing * far, this.y, 5);
        return true;
      },
    },
  };

  private get room(): { left: number; right: number } {
    return level.arena ?? { left: 0, right: level.width };
  }

  private throwSign(sign: 'plus' | 'minus' | 'times' | 'dot', plan: Omit<Parameters<Arena['shoot']>[1], 'texture' | 'damage'> & { damage?: number }): void {
    this.arena.shoot(this, { texture: signTexture(this.scene, sign), damage: RETURNED, spin: 0, wait: APPEARS, ...plan });
    this.squash = 0.9;
  }

  protected thorn(): string {
    return signTexture(this.scene, 'power');
  }

  /** Hops closer, but not too close. */
  protected prowl(dt: number): void {
    this.flat = false;
    this.hopRest -= dt;
    this.facePlayer();
    this.body.setVelocityX(0);
    if (this.hopRest > 0) return;
    this.hopRest = 0.16;
    const near = Math.abs(this.arena.player.x - this.x) < 230;
    this.body.setVelocity(near ? 0 : this.facing * 170, near ? -120 : -240);
    this.squash = 0.88;
  }

  protected danger(): Phaser.Geom.Rectangle {
    // Only when it comes down on him, not while it is still tipping over.
    if (this.falling < 0.65) return NOWHERE;
    const { near, far, height } = LYING;
    return this.dangerArea.setTo(this.facing > 0 ? this.x + near - 20 : this.x - far, this.y - height, far - near + 20, height);
  }

  /** It is hit where it lies, not where it stood. */
  touches(left: number, top: number, right: number, bottom: number): boolean {
    if (!this.flat) return super.touches(left, top, right, bottom);
    const { near, far, height } = LYING;
    const from = this.facing > 0 ? this.x + near : this.x - far;
    return from < right && from + far - near > left && this.y - height < bottom && this.y > top;
  }

  /** Nothing stops its fall. */
  protected afterHit(): void {}

  protected parried(player: Player): void {
    super.parried(player);
    this.flat = false;
  }

  stun(): void {
    this.flat = false;
    super.stun();
  }

  protected draw(delta: number): void {
    super.draw(delta);
    const { state, move } = this;
    const busy = state === 'ready' || state === 'attack';
    const shows: Display = this.asleep ? 'off' : busy ? (move === 'above' ? 'power' : (move as Sign)) : state === 'dizzy' ? 'error' : state === 'rest' ? 'tired' : 'eyes';
    // The view is mirrored when it faces left, but its signs should not be.
    this.display.setTexture(calculatorDisplay(this.scene, shows)).setScale(this.facing / RES, 1 / RES);

    if (move === 'equals' && state === 'attack') this.tilt = (this.falling ** 2 * Math.PI) / 2;
    else if (this.flat) this.tilt = Math.PI / 2;
    else this.tilt = follow(this.tilt, move === 'equals' && state === 'ready' ? -0.17 : 0, delta, 90);
    // It turns around the bottom corner in front, or leans back on the one behind.
    const { near } = LYING;
    this.parts.setRotation(this.tilt).setPosition(this.parts.x + near, this.tilt < 0 ? near * 2 * Math.sin(this.tilt) : 0);
    this.stars.setPosition(0, -142);
  }
}

/** How fast the times sign is pulled back. */
const RETURN_PULL = 900;
/** Seconds the calculator needs to fall over. */
const FALL_TIME = 0.3;

export const BOSS_CLASSES: Record<BossId, new (arena: Arena, kind: MobKind, x: number, feetY: number) => Boss> = {
  stapler: Stapler,
  calculator: Calculator,
};
