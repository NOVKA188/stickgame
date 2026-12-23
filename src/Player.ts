import Phaser from 'phaser';
import { MOVE, RES, TILE } from './config';
import { cellAt } from './level';
import { STICKMAN_KEY, STICKMAN_ORIGIN, type StickAnim } from './stickman';

const BODY_W = 22;
const BODY_H = 66;
const STEP_MS = 1000 / 60;

/** Take-off speed that peaks at exactly MOVE.jumpHeight. The first term makes up for moving in fixed steps. */
const PER_STEP = (MOVE.gravity * STEP_MS) / 2000;
const JUMP_SPEED = PER_STEP + Math.sqrt(PER_STEP ** 2 + 2 * MOVE.gravity * MOVE.jumpHeight);

/**
 * The stick man. An invisible box moves through the physics world at a fixed 60 steps per second,
 * and the drawing follows it, blended between the last two steps so it is smooth on any screen.
 */
export class Player {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly box: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;

  private keys: Record<'left' | 'right' | 'jump' | 'down', Phaser.Input.Keyboard.Key[]>;
  private coyote = 0;
  private buffer = 0;
  private dropping = 0;
  private landing = 0;
  private jumping = false;
  private grounded = false;
  private airSpeed = 0;

  private before = new Phaser.Math.Vector2();
  private now = new Phaser.Math.Vector2();
  private sinceStep = 0;

  constructor(scene: Phaser.Scene, x: number, feetY: number) {
    this.box = scene.add.zone(x, feetY - BODY_H / 2, BODY_W, BODY_H);
    scene.physics.add.existing(this.box);
    this.body = this.box.body as Phaser.Physics.Arcade.Body;
    this.body.setCollideWorldBounds(true);

    this.sprite = scene.add
      .sprite(x, feetY, STICKMAN_KEY)
      .setOrigin(STICKMAN_ORIGIN.x, STICKMAN_ORIGIN.y)
      .setScale(1 / RES);

    const keyboard = scene.input.keyboard!;
    const add = (...codes: string[]) => codes.map((code) => keyboard.addKey(code));
    this.keys = {
      left: add('LEFT', 'A'),
      right: add('RIGHT', 'D'),
      jump: add('SPACE', 'UP', 'W'),
      down: add('DOWN', 'S'),
    };
    for (const key of this.keys.jump) {
      key.on('down', () => {
        this.buffer = MOVE.jumpBuffer;
      });
    }
    for (const key of this.keys.down) key.on('down', () => this.dropThroughRuler());

    scene.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.step, this);
    this.placeAt(x, feetY);
  }

  /** Whether a ruler should hold him up: only when he comes from above and is not dropping. */
  landsOnRuler(tileTop: number): boolean {
    return this.dropping <= 0 && this.body.prev.y + BODY_H <= tileTop + 1;
  }

  placeAt(x: number, feetY: number): void {
    this.body.reset(x, feetY - BODY_H / 2);
    this.now.set(x, feetY);
    this.before.copy(this.now);
    this.coyote = this.buffer = this.dropping = this.landing = this.airSpeed = 0;
    this.jumping = false;
    this.sprite.setPosition(x, feetY);
  }

  /** Runs after every physics step: reads what he touched and sets the speed for the next step. */
  private step(dt: number): void {
    const { body } = this;
    this.sinceStep -= STEP_MS;
    this.before.copy(this.now);
    this.now.set(body.x + BODY_W / 2, body.bottom);

    const wasGrounded = this.grounded;
    this.grounded = body.blocked.down;
    if (this.grounded && !wasGrounded && this.airSpeed > 480) this.landing = 0.11;
    this.airSpeed = body.velocity.y;

    this.coyote = this.grounded ? MOVE.coyoteTime : this.coyote - dt;
    this.buffer -= dt;
    this.dropping -= dt;
    this.landing -= dt;

    // Running.
    const direction = this.direction();
    const vx = body.velocity.x;
    let rate: number;
    if (direction === 0) rate = this.grounded ? MOVE.groundFriction : MOVE.airFriction;
    else if (this.grounded) rate = vx * direction < 0 ? MOVE.turnAccel : MOVE.groundAccel;
    else rate = MOVE.airAccel;
    body.setVelocityX(approach(vx, direction * MOVE.runSpeed, rate * dt));

    // Jumping.
    if (this.buffer > 0 && this.coyote > 0) {
      body.setVelocityY(-JUMP_SPEED);
      this.buffer = this.coyote = this.landing = 0;
      this.jumping = true;
    } else if (this.jumping && body.velocity.y >= 0) {
      this.jumping = false;
    } else if (this.jumping && !this.isDown('jump')) {
      body.setVelocityY(body.velocity.y * MOVE.jumpCut);
      this.jumping = false;
    }

    // The world already pulls with MOVE.gravity, this is what comes on top.
    body.setGravityY(body.velocity.y > 0 && !this.grounded ? MOVE.fallGravity - MOVE.gravity : 0);
    if (body.velocity.y > MOVE.maxFallSpeed) body.setVelocityY(MOVE.maxFallSpeed);
  }

  /** Runs once per drawn frame. */
  update(delta: number): void {
    this.sinceStep += delta;
    const t = Phaser.Math.Clamp(this.sinceStep / STEP_MS, 0, 1);
    this.sprite.setPosition(
      Phaser.Math.Linear(this.before.x, this.now.x, t),
      Phaser.Math.Linear(this.before.y, this.now.y, t),
    );

    const direction = this.direction();
    if (direction !== 0) this.sprite.setFlipX(direction < 0);
    const anim = this.pickAnim(direction);
    this.sprite.play(anim, true);
    this.sprite.anims.timeScale = anim === 'run' ? Math.max(0.5, Math.abs(this.body.velocity.x) / MOVE.runSpeed) : 1;
  }

  private pickAnim(direction: number): StickAnim {
    const { x: vx, y: vy } = this.body.velocity;
    if (!this.grounded && this.coyote <= 0) return vy < 0 ? 'jump' : 'fall';
    if (vy < 0) return 'jump';
    if (direction !== 0 && vx * direction < -40) return 'skid';
    if (Math.abs(vx) > 25) return 'run';
    return this.landing > 0 ? 'land' : 'idle';
  }

  private dropThroughRuler(): void {
    if (!this.grounded) return;
    const row = Math.round(this.now.y / TILE);
    const left = cellAt(Math.floor((this.now.x - BODY_W / 2) / TILE), row);
    const right = cellAt(Math.floor((this.now.x + BODY_W / 2 - 0.01) / TILE), row);
    if (left === '#' || right === '#') return;
    this.dropping = MOVE.dropTime;
    this.coyote = 0;
  }

  private direction(): number {
    return Number(this.isDown('right')) - Number(this.isDown('left'));
  }

  private isDown(action: keyof Player['keys']): boolean {
    return this.keys[action].some((key) => key.isDown);
  }
}

function approach(value: number, target: number, amount: number): number {
  return value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);
}
