import Phaser from 'phaser';
import { MOVE, RES, SLIDE, SWORD, TILE } from './config';
import { cellAt } from './level';
import { GRIPS, STICKMAN_KEY, STICKMAN_ORIGIN, type StickAnim } from './stickman';
import { drawSword, drawSwoosh, handleLength, type Blade } from './sword';
import { drawnTexture } from './ui';
import { words } from './words';

const BODY_W = 22;
const BODY_H = 66;
/** Height while sliding: fits under a ceiling one tile high. */
const SLIDE_H = 34;
const STEP_MS = 1000 / 60;

/** Take-off speed that peaks at exactly MOVE.jumpHeight. The first term makes up for moving in fixed steps. */
const PER_STEP = (MOVE.gravity * STEP_MS) / 2000;
const JUMP_SPEED = PER_STEP + Math.sqrt(PER_STEP ** 2 + 2 * MOVE.gravity * MOVE.jumpHeight);

/**
 * The stick man. An invisible box moves through the physics world at a fixed 60 steps per second,
 * and the drawing follows it, blended between the last two steps so it is smooth on any screen.
 */
export class Player {
  /** Everything you see of him, with the feet at its position. Flipped as a whole to face left. */
  readonly view: Phaser.GameObjects.Container;
  readonly box: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;

  /** 1 = right, -1 = left. */
  facing = 1;

  private figure: Phaser.GameObjects.Sprite;
  private sword: Phaser.GameObjects.Image;
  private swoosh: Phaser.GameObjects.Image;
  private keys: Record<'left' | 'right' | 'jump' | 'down' | 'verb', Phaser.Input.Keyboard.Key[]>;
  private coyote = 0;
  private buffer = 0;
  private dropping = 0;
  private landing = 0;
  private swinging = 0;
  private sliding = 0;
  private slideBuffer = 0;
  private slideRest = 0;
  private slideWay = 1;
  private low = false;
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

    this.sword = scene.add.image(0, 0, '__WHITE').setVisible(false);
    this.swoosh = scene.add.image(0, 0, '__WHITE').setVisible(false);
    this.figure = scene.add
      .sprite(0, 0, STICKMAN_KEY)
      .setOrigin(STICKMAN_ORIGIN.x, STICKMAN_ORIGIN.y)
      .setScale(1 / RES);
    this.view = scene.add.container(x, feetY, [this.sword, this.figure, this.swoosh]);
    this.holdNoun();
    words.on('change', this.holdNoun, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => words.off('change', this.holdNoun, this));

    const keyboard = scene.input.keyboard!;
    const add = (...codes: string[]) => codes.map((code) => keyboard.addKey(code));
    this.keys = {
      left: add('LEFT', 'A'),
      right: add('RIGHT', 'D'),
      jump: add('SPACE', 'UP', 'W'),
      down: add('DOWN', 'S'),
      verb: add('SHIFT'),
    };
    for (const key of this.keys.jump) {
      key.on('down', () => {
        this.buffer = MOVE.jumpBuffer;
      });
    }
    for (const key of this.keys.down) key.on('down', () => this.dropThroughRuler());
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.useNoun();
    });
    for (const key of this.keys.verb) {
      key.on('down', () => {
        this.slideBuffer = MOVE.jumpBuffer;
      });
    }

    scene.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.step, this);
    this.placeAt(x, feetY);
  }

  /** Whether a ruler should hold him up: only when he comes from above and is not dropping. */
  landsOnRuler(tileTop: number): boolean {
    return this.dropping <= 0 && this.body.prev.y + this.body.height <= tileTop + 1;
  }

  placeAt(x: number, feetY: number): void {
    this.setLow(false);
    this.body.reset(x, feetY - BODY_H / 2);
    this.now.set(x, feetY);
    this.before.copy(this.now);
    this.coyote = this.buffer = this.dropping = this.landing = this.airSpeed = 0;
    this.sliding = this.slideBuffer = this.slideRest = this.swinging = 0;
    this.jumping = false;
    this.view.setPosition(x, feetY);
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

    this.swinging -= dt;

    const direction = this.direction();
    if (!this.slide(dt, direction)) this.run(dt, direction);

    // Jumping.
    if (this.buffer > 0 && this.coyote > 0 && this.hasHeadroom()) {
      this.stopSlide();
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

  private run(dt: number, direction: number): void {
    const vx = this.body.velocity.x;
    let rate: number;
    if (direction === 0) rate = this.grounded ? MOVE.groundFriction : MOVE.airFriction;
    // Coming out of a slide faster than he can run: lose the extra speed slowly.
    else if (vx * direction > MOVE.runSpeed) rate = this.grounded ? MOVE.groundFriction : MOVE.airFriction;
    else if (this.grounded) rate = vx * direction < 0 ? MOVE.turnAccel : MOVE.groundAccel;
    else rate = MOVE.airAccel;
    this.body.setVelocityX(approach(vx, direction * MOVE.runSpeed, rate * dt));
  }

  /** The verb "slide". Returns whether he is sliding now. */
  private slide(dt: number, direction: number): boolean {
    this.slideBuffer -= dt;
    this.slideRest -= dt;
    // Standing against a wall does not count: once he is low, he may fit under it.
    const hitWall = this.low && (this.body.blocked.left || this.body.blocked.right);
    if (!this.low) {
      const start = this.slideBuffer > 0 && this.slideRest <= 0 && this.grounded && words.has('slide');
      if (!start) return false;
      this.slideBuffer = this.landing = this.swinging = 0;
      this.sliding = SLIDE.time;
      this.slideWay = this.facing;
      this.setLow(true);
    }

    this.sliding -= dt;
    const headroom = this.hasHeadroom();
    if (headroom && (this.sliding <= 0 || !this.grounded || hitWall)) {
      this.stopSlide();
      return false;
    }
    // Under a low ceiling he keeps going, and can turn around, until he can stand up again.
    if (!headroom && direction !== 0) this.slideWay = direction;
    const top = SLIDE.speed * (words.has('quickly') ? SLIDE.quickly : 1);
    const eased = Phaser.Math.Linear(MOVE.runSpeed, top, Math.max(0, this.sliding / SLIDE.time));
    this.body.setVelocityX(this.slideWay * (headroom || this.sliding > 0 ? eased : SLIDE.underCeiling));
    return true;
  }

  private stopSlide(): void {
    if (!this.low) return;
    this.setLow(false);
    this.sliding = 0;
    this.slideRest = SLIDE.rest;
  }

  /** Changes how tall the body is while the feet stay where they are. */
  private setLow(low: boolean): void {
    if (low === this.low) return;
    this.low = low;
    const { body } = this;
    const shift = low ? BODY_H - SLIDE_H : SLIDE_H - BODY_H;
    body.setSize(BODY_W, low ? SLIDE_H : BODY_H, false);
    body.offset.y += shift;
    // All three move together, so the engine does not see this as movement.
    body.position.y += shift;
    body.prev.y += shift;
    body.prevFrame.y += shift;
  }

  /** Whether there is room to stand up straight here. */
  private hasHeadroom(): boolean {
    if (!this.low) return true;
    const feet = this.body.bottom;
    for (const x of [this.body.x + 0.5, this.body.right - 0.5]) {
      for (const y of [feet - BODY_H + 1, feet - SLIDE_H]) {
        if (cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#') return false;
      }
    }
    return true;
  }

  /** Left mouse button. A sword is the only noun so far. */
  private useNoun(): void {
    if (!words.has('sword') || this.swinging > 0 || this.low) return;
    this.swinging = SWORD.swingTime;
    this.landing = 0;
  }

  /** Puts the equipped noun in his hand, in the size the adjective asks for. */
  private holdNoun(): void {
    this.sword.setVisible(words.has('sword'));
    if (!words.has('sword')) return;
    const size = words.has('big') ? 'big' : 'plain';
    const blade: Blade = SWORD[size];
    const back = handleLength(blade) + 8;
    const width = back + blade.length + 8;
    const height = blade.width * 2 + 26;
    const { scene } = this.view;
    const sword = drawnTexture(scene, `sword-${size}`, width, height, (pencil, ctx) => {
      ctx.translate(back, height / 2);
      drawSword(pencil, blade);
    });
    this.sword.setTexture(sword).setOrigin(back / width, 0.5).setScale(1 / RES);

    const reach = blade.length + 26;
    const swoosh = drawnTexture(scene, `swoosh-${size}`, reach * 2, reach * 2, (pencil, ctx) => {
      ctx.translate(reach, reach);
      drawSwoosh(pencil, blade);
    });
    this.swoosh.setTexture(swoosh).setPosition(4, -42).setScale(1 / RES);
  }

  /** Runs once per drawn frame. */
  update(delta: number): void {
    this.sinceStep += delta;
    const t = Phaser.Math.Clamp(this.sinceStep / STEP_MS, 0, 1);
    this.view.setPosition(
      Phaser.Math.Linear(this.before.x, this.now.x, t),
      Phaser.Math.Linear(this.before.y, this.now.y, t),
    );

    const direction = this.direction();
    if (this.low) this.facing = this.slideWay;
    else if (direction !== 0 && this.swinging <= 0) this.facing = direction;
    this.view.setScale(this.facing, 1);

    const anim = this.pickAnim(direction);
    const { anims } = this.figure;
    if (anim === 'swing' || anim === 'airSwing') {
      // The swing is shown by how far along it is, so it always ends on time.
      const frames = this.view.scene.anims.get(anim)!.frames;
      anims.stop();
      this.figure.setFrame(frames[Math.min(frames.length - 1, Math.floor(this.swingProgress() * frames.length))].textureFrame);
    } else {
      this.figure.play(anim, true);
      anims.timeScale = anim === 'run' ? Math.max(0.5, Math.abs(this.body.velocity.x) / MOVE.runSpeed) : 1;
    }

    const grip = GRIPS[Number(this.figure.frame.name)];
    this.sword.setPosition(grip.x, grip.y).setAngle(grip.angle);
    const progress = this.swingProgress();
    this.swoosh.setVisible(progress > 0.4 && progress < 1);
  }

  /** 0 at the start of a swing, 1 at the end or when not swinging. */
  private swingProgress(): number {
    return Phaser.Math.Clamp(1 - this.swinging / SWORD.swingTime, 0, 1);
  }

  private pickAnim(direction: number): StickAnim {
    const { x: vx, y: vy } = this.body.velocity;
    if (this.low) return 'slide';
    if (this.swinging > 0) return this.grounded ? 'swing' : 'airSwing';
    if (!this.grounded && this.coyote <= 0) return vy < 0 ? 'jump' : 'fall';
    if (vy < 0) return 'jump';
    if (direction !== 0 && vx * direction < -40) return 'skid';
    if (Math.abs(vx) > 25) return 'run';
    return this.landing > 0 ? 'land' : 'idle';
  }

  private dropThroughRuler(): void {
    if (!this.grounded || this.low) return;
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
