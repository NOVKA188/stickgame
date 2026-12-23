import Phaser from 'phaser';
import { APPEARS, Boss, follow, NOWHERE, RETURNED, type Move } from './Boss';
import { waveTexture } from './bossArt';
import { RES } from './config';
import { dust, shake } from './effects';
import type { Arena } from './Mob';
import { CASE_ORIGIN, metronomeCase, metronomeRod, noteTexture, PIVOT, ROD, ROD_ORIGIN, sharpTexture } from './metronomeArt';
import type { MobKind } from './mobs';
import { towards } from './Shot';
import { sound } from './sound';

/** Seconds between two beats. Everything it does happens on a beat, so he can listen to it. */
const BEAT = 0.46;

/** Keeps time. It throws notes, stamps on the floor, dances after him, and hits with its rod, always on the beat. */
export class Metronome extends Boss {
  /** The rod: how far it leans to the front, in radians, and how fast that changes. */
  private rod = 0;
  private age = 0;
  /** Beats of this attack that have been played. */
  private beats = 0;
  private hopRest = 0;
  private shell = this.scene.add.image(0, 0, metronomeCase(this.scene, 'angry')).setOrigin(CASE_ORIGIN.x, CASE_ORIGIN.y).setScale(1 / RES);
  private arm = this.scene.add.image(PIVOT.x, PIVOT.y, metronomeRod(this.scene, false)).setOrigin(ROD_ORIGIN.x, ROD_ORIGIN.y).setScale(1 / RES);

  constructor(arena: Arena, kind: MobKind, x: number, feetY: number) {
    super(arena, kind, x, feetY);
    this.parts.add([this.shell, this.arm]);
    this.alarm.setPosition(0, -158);
    this.stars.setPosition(0, -152);
  }

  private get beat(): number {
    return BEAT * this.haste;
  }

  /** Runs `play` on every beat of an attack. Tells whether the last one is over. */
  private onBeats(time: number, count: number, play: (index: number) => void): boolean {
    if (this.beats < count && time >= this.beats * this.beat) {
      sound.play(this.beats % 2 ? 'tock' : 'tick');
      play(this.beats++);
    }
    return time > count * this.beat;
  }

  private start = (): void => {
    this.beats = 0;
  };

  protected moves: Record<string, Move> = {
    /** Four notes, one on every beat. */
    notes: {
      ready: 0.7,
      rest: 0.9,
      touch: false,
      suits: (distance) => distance > 130,
      begin: this.start,
      during: (time) =>
        this.onBeats(time, 4, (index) => {
          const from = { x: this.x + this.facing * 34, y: this.y - 118 };
          this.arena.shoot(this, { texture: noteTexture(this.scene, index % 2 === 1), ...from, ...towards(from, this.arena.player.middle, 350), halfW: 13, halfH: 14, spin: 0, damage: RETURNED, wait: APPEARS });
          this.squash = 0.9;
        }),
    },
    /** Stamps three times. Every time the floor jumps up on both sides. */
    stamp: {
      ready: 0.7,
      rest: 1,
      touch: false,
      begin: this.start,
      during: (time) =>
        this.onBeats(time, 3, () => {
          this.squash = 0.72;
          sound.play('slam');
          shake(this.scene, 5, 130, { x: 0, y: 1 });
          for (const side of [-1, 1]) {
            dust(this.scene, this.x + side * 40, this.y, 4);
            this.arena.shoot(this, { texture: waveTexture(this.scene), x: this.x + side * 58, y: this.y - 18, vx: side * 310, vy: 0, halfW: 15, halfH: 11, damage: RETURNED, spin: 0, wait: APPEARS });
          }
        }),
    },
    /** One, two, and on three it leaps on top of him. */
    waltz: {
      ready: 0.6,
      rest: 1.2,
      touch: true,
      begin: this.start,
      during: (time) => {
        const { body } = this;
        const done = this.onBeats(time, 3, (index) => {
          this.facePlayer();
          const way = this.arena.player.x + this.arena.player.body.velocity.x * 0.2 - this.x;
          const last = index === 2;
          // In the air for one beat, or for one and a half at the end.
          const flight = this.beat * (last ? 1.4 : 0.8);
          body.setVelocity(Phaser.Math.Clamp(way, last ? -330 : -90, last ? 330 : 90) / flight, (-1850 * flight) / 2);
          this.squash = 1.14;
          dust(this.scene, this.x, this.y, 4);
        });
        if (body.blocked.down && this.beats < 3) body.setVelocityX(0);
        if (!done || !body.blocked.down) return false;
        this.squash = 0.68;
        shake(this.scene, 8, 220, { x: 0, y: 1 });
        sound.play('slam');
        for (const side of [-1, 1]) dust(this.scene, this.x + side * 40, this.y, 6);
        return true;
      },
    },
    /** Comes closer and swings its rod down in front of it, up, and down again. He can slide under it or stay away. */
    swing: {
      ready: 0.75,
      rest: 1.4,
      touch: true,
      tiring: true,
      suits: (distance) => distance < 260,
      begin: this.start,
      during: (time) => {
        const { body } = this;
        const done = this.onBeats(time, 4, (index) => {
          if (index % 2) return;
          this.facePlayer();
          sound.play('heavySwing');
          body.setVelocity(this.facing * 210, -170);
        });
        if (body.blocked.down && time % (this.beat * 2) > 0.1) body.setVelocityX(0);
        return done;
      },
    },
  };

  protected thorn(): string {
    return sharpTexture(this.scene);
  }

  /** Small hops, on the beat. */
  protected prowl(dt: number): void {
    this.facePlayer();
    this.hopRest -= dt;
    this.body.setVelocityX(0);
    if (this.hopRest > 0) return;
    this.hopRest = this.beat;
    const far = Math.abs(this.arena.player.x - this.x) > 200;
    this.body.setVelocity(far ? this.facing * 190 : 0, far ? -230 : -110);
    this.squash = 0.9;
  }

  /** The rod hits only while it swings down, and only far out. */
  protected danger(): Phaser.Geom.Rectangle {
    const { x, y, facing } = this;
    // The two small hops only tell him that the leap comes.
    if (this.move === 'waltz') return this.beats === 3 && this.body.velocity.y > 0 ? super.danger() : NOWHERE;
    if (Math.abs(this.rod) < 0.5) return NOWHERE;
    const [near, far] = [ROD * 0.45, ROD + 6];
    const at = (long: number) => ({ x: x + facing * Math.sin(this.rod) * long, y: y + PIVOT.y - Math.cos(this.rod) * long });
    const [a, b] = [at(near), at(far)];
    return this.dangerArea.setTo(Math.min(a.x, b.x) - 6, Math.min(a.y, b.y) - 8, Math.abs(a.x - b.x) + 12, Math.abs(a.y - b.y) + 16);
  }

  /** It never loses the beat. */
  protected afterHit(): void {}

  protected step(dt: number): void {
    // In a step, not in a drawing: the rod is what hits.
    if (!this.asleep) this.moveRod(dt);
    super.step(dt);
  }

  private moveRod(dt: number): void {
    this.age += dt;
    const { state, move } = this;
    let goal = Math.sin((this.age / this.beat) * Math.PI) * 0.42;
    if (state === 'dizzy') goal = 1.7;
    else if (state === 'rest') goal *= 0.4;
    else if (move === 'swing' && state === 'ready') goal = -0.95;
    else if (move === 'swing' && state === 'attack') goal = this.beats % 2 ? 1.42 : -0.7;
    else if (move === 'above' && (state === 'ready' || state === 'attack')) goal = 0;
    const fast = move === 'swing' && state === 'attack' ? 0.055 : 0.07;
    this.rod += (goal - this.rod) * (1 - Math.exp(-dt / fast));
  }

  protected draw(delta: number): void {
    super.draw(delta);
    if (this.state === 'ready' && this.move === 'waltz') this.squash = follow(this.squash, 0.7, delta, 60);
    const lean = this.move === 'swing' && this.state === 'attack' ? this.rod * 0.07 : 0;
    this.parts.setRotation(lean);
    this.shell.setTexture(metronomeCase(this.scene, this.state === 'dizzy' ? 'dizzy' : 'angry'));
    this.arm.setTexture(metronomeRod(this.scene, this.angry)).setRotation(this.asleep ? 0 : this.rod);
  }
}
