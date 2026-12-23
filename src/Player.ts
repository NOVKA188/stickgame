import Phaser from 'phaser';
import { Actor, STEP_MS } from './Actor';
import { HEALTH, MOVE, PARRY, RES, SLIDE, SWORD, TILE } from './config';
import { cellAt } from './level';
import { GRIPS, STICKMAN_KEY, STICKMAN_ORIGIN, type StickAnim } from './stickman';
import { drawSword, drawSwoosh, handleLength, type Blade } from './sword';
import { drawnTexture } from './ui';
import { words } from './words';

const BODY_W = 22;
const BODY_H = 66;
/** Height while sliding: fits under a ceiling one tile high. */
const SLIDE_H = 34;

/** Take-off speed that peaks at exactly this height. The first term makes up for moving in fixed steps. */
const PER_STEP = (MOVE.gravity * STEP_MS) / 2000;
const speedFor = (height: number) => PER_STEP + Math.sqrt(PER_STEP ** 2 + 2 * MOVE.gravity * height);
const JUMP_SPEED = speedFor(MOVE.jumpHeight);
const WALL_JUMP_SPEED = speedFor(MOVE.wallJumpHeight);

/** The area a sword swing hits. Every swing has its own number, so it hits each enemy once. */
export interface Strike {
  swing: number;
  damage: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The stick man. */
export class Player extends Actor {
  health = HEALTH.hearts;

  private figure: Phaser.GameObjects.Sprite;
  private sword: Phaser.GameObjects.Image;
  private swoosh: Phaser.GameObjects.Image;
  private keys: Record<'left' | 'right' | 'jump' | 'down' | 'verb', Phaser.Input.Keyboard.Key[]>;

  // All of these are seconds left.
  private coyote = 0;
  private buffer = 0;
  private dropping = 0;
  private landing = 0;
  private swinging = 0;
  private sliding = 0;
  private slideBuffer = 0;
  private slideRest = 0;
  private parrying = 0;
  private parryBuffer = 0;
  private parryRest = 0;
  /** Holds the parry pose for a moment after a block. */
  private blocked = 0;
  private wallCoyote = 0;
  private wallLock = 0;
  private knocked = 0;
  private safe = 0;

  private swings = 0;
  private slideWay = 1;
  private slideSpeed = SLIDE.speed;
  private low = false;
  private jumping = false;
  private grounded = false;
  private airSpeed = 0;
  /** The side of the last wall he touched: 1 = right, -1 = left. */
  private wall = 1;
  private clinging = false;
  private blinking = false;

  constructor(scene: Phaser.Scene, x: number, feetY: number) {
    super(scene, x, feetY, BODY_W, BODY_H);

    this.sword = scene.add.image(0, 0, '__WHITE').setVisible(false);
    this.swoosh = scene.add.image(0, 0, '__WHITE').setVisible(false);
    this.figure = scene.add
      .sprite(0, 0, STICKMAN_KEY)
      .setOrigin(STICKMAN_ORIGIN.x, STICKMAN_ORIGIN.y)
      .setScale(1 / RES);
    this.view.add([this.sword, this.figure, this.swoosh]);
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
    for (const key of this.keys.verb) {
      key.on('down', () => {
        this.slideBuffer = MOVE.jumpBuffer;
      });
    }
    const onPress = (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.useNoun();
      if (pointer.button === 2) this.parryBuffer = MOVE.jumpBuffer;
    };
    // Clicks on the empty space around the game count too.
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, onPress);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN_OUTSIDE, onPress);

    this.placeAt(x, feetY);
    this.showHealth();
  }

  landsOnRuler(tileTop: number): boolean {
    return this.dropping <= 0 && super.landsOnRuler(tileTop);
  }

  placeAt(x: number, feetY: number): void {
    this.setLow(false);
    super.placeAt(x, feetY);
    this.coyote = this.buffer = this.dropping = this.landing = this.airSpeed = 0;
    this.sliding = this.slideBuffer = this.slideRest = this.swinging = 0;
    this.parrying = this.parryBuffer = this.parryRest = this.blocked = 0;
    this.wallCoyote = this.wallLock = this.knocked = 0;
    this.jumping = this.clinging = false;
  }

  get alive(): boolean {
    return this.health > 0;
  }

  /** What his sword hits right now, if he is in the middle of a swing. */
  get strike(): Strike | undefined {
    const progress = this.swingProgress();
    if (progress < 0.25 || progress > 0.8) return undefined;
    const { length, damage } = this.blade();
    const reach = length + 24;
    return {
      swing: this.swings,
      damage,
      left: this.x - (this.facing > 0 ? 8 : reach),
      right: this.x + (this.facing > 0 ? reach : 8),
      top: this.y - 60 - length,
      bottom: this.y,
    };
  }

  /** Something hits him from this side. Tells whether he blocked it, was hurt, or could not be hurt. */
  takeHit(fromX: number): 'parried' | 'hurt' | 'safe' {
    if (!this.alive || this.safe > 0) return 'safe';
    const side = fromX < this.x ? -1 : 1;
    if (this.parrying > 0) {
      this.parrying = 0;
      this.blocked = 0.2;
      this.facing = side;
      this.staySafe(PARRY.safeTime, false);
      return 'parried';
    }
    this.loseHeart();
    this.facing = side;
    this.knocked = HEALTH.knockTime;
    // Under a low ceiling he cannot be thrown back, he just keeps sliding.
    if (this.hasHeadroom()) {
      this.stopSlide();
      this.body.setVelocity(-side * 260, -300);
      this.jumping = false;
    }
    return 'hurt';
  }

  loseHeart(): void {
    if (!this.alive) return;
    this.health--;
    this.swinging = this.parrying = this.blocked = 0;
    this.staySafe(HEALTH.safeTime, true);
    this.showHealth();
  }

  private staySafe(time: number, blinking: boolean): void {
    this.safe = time;
    this.blinking = blinking;
  }

  /** The hearts on the screen listen to this. */
  private showHealth(): void {
    this.scene.registry.set('health', this.health);
  }

  protected step(dt: number): void {
    const { body } = this;
    const wasGrounded = this.grounded;
    this.grounded = body.blocked.down;
    if (this.grounded && !wasGrounded && this.airSpeed > 480) this.landing = 0.11;
    this.airSpeed = body.velocity.y;

    this.coyote = this.grounded ? MOVE.coyoteTime : this.coyote - dt;
    this.buffer -= dt;
    this.dropping -= dt;
    this.landing -= dt;
    this.swinging -= dt;
    this.blocked -= dt;
    this.wallLock -= dt;
    this.knocked -= dt;
    this.safe -= dt;

    this.parry(dt);
    const direction = this.direction();
    if (!this.slide(dt, direction)) this.run(dt, this.parrying > 0 && this.grounded ? 0 : direction);

    if (this.buffer > 0 && this.inControl()) {
      if (this.coyote > 0 && this.hasHeadroom()) {
        this.stopSlide();
        this.takeOff(JUMP_SPEED);
      } else if (this.coyote <= 0 && this.wallCoyote > 0 && !this.nearGround()) {
        this.takeOff(WALL_JUMP_SPEED);
        body.setVelocityX(-this.wall * MOVE.wallJumpPush);
        this.wallLock = MOVE.wallJumpLock;
      }
    }
    if (this.jumping && body.velocity.y >= 0) {
      this.jumping = false;
    } else if (this.jumping && !this.isDown('jump')) {
      body.setVelocityY(body.velocity.y * MOVE.jumpCut);
      this.jumping = false;
    }

    this.touchWall(dt);
    // The world already pulls with MOVE.gravity, this is what comes on top.
    body.setGravityY(body.velocity.y > 0 && !this.grounded ? MOVE.fallGravity - MOVE.gravity : 0);
    const maxFall = this.clinging ? MOVE.wallSlideSpeed : MOVE.maxFallSpeed;
    if (body.velocity.y > maxFall) body.setVelocityY(maxFall);
  }

  private takeOff(speed: number): void {
    this.body.setVelocityY(-speed);
    this.buffer = this.coyote = this.wallCoyote = this.landing = 0;
    this.jumping = true;
  }

  /** Remembers the wall next to him, and lets him slide down it slowly while he holds towards it. */
  private touchWall(dt: number): void {
    this.wallCoyote -= dt;
    this.clinging = false;
    if (this.grounded || this.low || this.wallLock > 0) return;
    const side = [1, -1].find((way) => this.wallAt(way));
    if (!side) return;
    this.wall = side;
    this.wallCoyote = MOVE.coyoteTime;
    this.clinging = this.direction() === side && this.body.velocity.y > 0 && this.swinging <= 0;
  }

  /** Whether there is a solid wall right next to his chest and his feet. */
  private wallAt(way: number): boolean {
    const col = Math.floor((this.now.x + way * (BODY_W / 2 + 3)) / TILE);
    return [10, 40].every((up) => cellAt(col, Math.floor((this.now.y - up) / TILE)) === '#');
  }

  /** About to land: a jump pressed now should wait for the ground instead of using the wall. */
  private nearGround(): boolean {
    if (this.body.velocity.y < 0) return false;
    const row = Math.floor((this.now.y + 22) / TILE);
    return [-1, 1].some((way) => cellAt(Math.floor((this.now.x + way * (BODY_W / 2 - 1)) / TILE), row) !== '.');
  }

  /** Right mouse button. */
  private parry(dt: number): void {
    this.parryBuffer -= dt;
    this.parryRest -= dt;
    if (this.parrying > 0) {
      this.parrying -= dt;
      if (this.parrying <= 0) this.parryRest = PARRY.rest;
    }
    if (this.parryBuffer <= 0 || this.parrying > 0 || this.parryRest > 0 || this.low || !this.inControl()) return;
    this.parryBuffer = this.swinging = this.landing = 0;
    this.parrying = PARRY.window;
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
      const start = this.slideBuffer > 0 && this.slideRest <= 0 && this.grounded && this.inControl() && words.has('slide');
      if (!start) return false;
      this.slideBuffer = this.landing = this.swinging = this.parrying = 0;
      this.sliding = SLIDE.time;
      this.slideWay = this.facing;
      // Read before the verb wears: its last use breaks it, but this slide still goes all the way.
      this.slideSpeed = SLIDE.speed * (words.has('quickly') ? SLIDE.quickly : 1);
      this.setLow(true);
      words.wear('slide');
    }

    this.sliding -= dt;
    const headroom = this.hasHeadroom();
    if (headroom && (this.sliding <= 0 || !this.grounded || hitWall)) {
      this.stopSlide();
      return false;
    }
    // Under a low ceiling he keeps going, and can turn around, until he can stand up again.
    if (!headroom && direction !== 0) this.slideWay = direction;
    const eased = Phaser.Math.Linear(MOVE.runSpeed, this.slideSpeed, Math.max(0, this.sliding / SLIDE.time));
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
    if (!words.has('sword') || this.swinging > 0 || this.low || !this.inControl()) return;
    if (this.parrying > 0 || this.parryRest > 0) return;
    this.swinging = SWORD.swingTime;
    this.swings++;
    this.blocked = 0;
    this.landing = 0;
  }

  private blade(): Blade & { damage: number } {
    return words.has('big') ? SWORD.big : SWORD.plain;
  }

  /** Puts the equipped noun in his hand, in the size the adjective asks for. */
  private holdNoun(): void {
    this.sword.setVisible(words.has('sword'));
    if (!words.has('sword')) return;
    const size = words.has('big') ? 'big' : 'plain';
    const blade = this.blade();
    const back = handleLength(blade) + 8;
    const width = back + blade.length + 8;
    const height = blade.width * 2 + 26;
    const { scene } = this;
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

  update(delta: number): void {
    const direction = this.direction();
    if (this.low) this.facing = this.slideWay;
    else if (direction !== 0 && this.swinging <= 0 && this.parrying <= 0 && this.blocked <= 0) this.facing = direction;
    super.update(delta);
    const blink = this.alive && this.blinking && this.safe > 0 && Math.floor(this.safe * 12) % 2 === 1;
    this.view.setAlpha(blink ? 0.3 : 1);

    const anim = this.pickAnim(direction);
    const { anims } = this.figure;
    if (anim === 'swing' || anim === 'airSwing') {
      // The swing is shown by how far along it is, so it always ends on time.
      const frames = this.scene.anims.get(anim)!.frames;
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
    if (!this.alive) return this.grounded ? 'dead' : 'hurt';
    if (this.low) return 'slide';
    if (this.knocked > 0) return 'hurt';
    if (this.parrying > 0 || this.blocked > 0) return 'parry';
    if (this.swinging > 0) return this.grounded ? 'swing' : 'airSwing';
    if (this.clinging) return 'wall';
    if (!this.grounded && this.coyote <= 0) return vy < 0 ? 'jump' : 'fall';
    if (vy < 0) return 'jump';
    if (direction !== 0 && vx * direction < -40) return 'skid';
    if (Math.abs(vx) > 25) return 'run';
    return this.landing > 0 ? 'land' : 'idle';
  }

  private dropThroughRuler(): void {
    if (!this.grounded || this.low || !this.inControl()) return;
    const row = Math.round(this.now.y / TILE);
    const left = cellAt(Math.floor((this.now.x - BODY_W / 2) / TILE), row);
    const right = cellAt(Math.floor((this.now.x + BODY_W / 2 - 0.01) / TILE), row);
    if (left === '#' || right === '#') return;
    this.dropping = MOVE.dropTime;
    this.coyote = 0;
  }

  /** Not while a hit throws him back, and not when he has no hearts left. */
  private inControl(): boolean {
    return this.alive && this.knocked <= 0;
  }

  private direction(): number {
    if (!this.inControl()) return 0;
    if (this.wallLock > 0) return -this.wall;
    return Number(this.isDown('right')) - Number(this.isDown('left'));
  }

  private isDown(action: keyof Player['keys']): boolean {
    return this.keys[action].some((key) => key.isDown);
  }
}

function approach(value: number, target: number, amount: number): number {
  return value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);
}
