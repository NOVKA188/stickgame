import Phaser from 'phaser';
import { Actor, STEP_MS } from './Actor';
import { Boomerang } from './Boomerang';
import { ADJECTIVES, BOOMERANG, BOUNCE_HEIGHT, FLOAT, HEALTH, MOVE, NOUNS, PARRY, RES, SLAM, SLIDE, TILE, WORN, type NounKind, type NounSize } from './config';
import { brokenGuard, dust, parryRing, shake, spark, speedLine } from './effects';
import { cellAt } from './level';
import { drawFlyingBoomerang, drawGlue, drawNoun, drawOpenUmbrella, drawSpikes, drawSwoosh, nounBox, OPEN, type NounId } from './nounArt';
import type { Pt } from './pencil';
import { GRIPS, STICKMAN_KEY, STICKMAN_ORIGIN, type StickAnim } from './stickman';
import { sound } from './sound';
import { newSwing, type Aim, type Strike } from './strike';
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
const BOUNCE_SPEED = speedFor(BOUNCE_HEIGHT);
const HIGH_BOUNCE_SPEED = speedFor(ADJECTIVES.bouncyHeight);
const LAUNCH_SPEED = speedFor(PARRY.launchHeight);

/** The stick man. */
export class Player extends Actor {
  /** Letters left in the health word. */
  health = HEALTH.word.length;

  private figure: Phaser.GameObjects.Sprite;
  /** The noun in his hand. */
  private held: Phaser.GameObjects.Image;
  private holding = '';
  private openUmbrella: Phaser.GameObjects.Image;
  private spikes: Phaser.GameObjects.Image;
  private swoosh: Phaser.GameObjects.Image;
  private guard: Phaser.GameObjects.Image;
  private glue: Phaser.GameObjects.Image;
  private keys: Record<'left' | 'right' | 'up' | 'down' | 'jump' | 'verb', Phaser.Input.Keyboard.Key[]>;

  // All of these are seconds left.
  private coyote = 0;
  private buffer = 0;
  private dropping = 0;
  private landing = 0;
  private swinging = 0;
  private strikeBuffer = 0;
  private sliding = 0;
  private slideBuffer = 0;
  private slideRest = 0;
  private parrying = 0;
  private parryBuffer = 0;
  /** After a parry that blocked nothing: until he can attack, and until he can parry again. */
  private parryRest = 0;
  private parryCooldown = 0;
  /** Holds the parry pose for a moment after a block. */
  private blocked = 0;
  private wallCoyote = 0;
  /** Keeps flying `lockWay`, whatever keys are held. */
  private lock = 0;
  /** A wall was hit this short ago with `wallSpeed`. */
  private wallHit = 0;
  private knocked = 0;
  private safe = 0;
  /** Glue from a sticky enemy holds his feet. */
  private stuck = 0;
  /** How high he is drawn right now: flat after a landing, long in a jump. It springs back. */
  private press = 1;

  /** The number of the swing he is in. */
  private swing = 0;
  /** How long this swing takes. */
  private swingTime = 1;
  /** This strike down goes on until it hits something: a hammer that slams, or something bouncy. */
  private plunging = false;
  /** The boomerang while it is on its way. */
  thrown?: Boomerang;
  private released = true;
  /** What the hammer does to the ground around him. */
  private shock?: { swing: number; left: number };
  private floating = false;
  private strikeAim: Aim = 'side';
  /** Where the last hit came from that he blocked. */
  private blockedFrom: Pt = { x: 0, y: 0 };
  private lockWay = 1;
  private wallSpeed = 0;
  /** The speed he had when this step began. */
  private lastSpeed = 0;
  private diving = false;
  /** One dive per jump. The ground, a wall, a bounce or a parry gives it back. */
  private canDive = true;
  private sinceLine = 0;
  private slideWay = 1;
  private slideSpeed = SLIDE.speed;
  /** The adverb this slide started with. */
  private slideHow?: string;
  private slideSwing = 0;
  /** Seconds he keeps going up, with "upwards". */
  private rising = 0;
  /** Seconds since the slide started. */
  private slid = 0;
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

    this.held = scene.add.image(0, 0, '__WHITE').setVisible(false);
    this.openUmbrella = scene.add.image(0, 0, '__WHITE').setOrigin(OPEN.handX / OPEN.width, OPEN.handY / OPEN.height).setScale(1 / RES).setVisible(false);
    this.spikes = scene.add.image(0, 0, spikesTexture(scene)).setOrigin(20 / 80, 50 / 60).setScale(1 / RES).setVisible(false);
    this.swoosh = scene.add.image(0, 0, '__WHITE').setVisible(false);
    this.figure = scene.add
      .sprite(0, 0, STICKMAN_KEY)
      .setOrigin(STICKMAN_ORIGIN.x, STICKMAN_ORIGIN.y)
      .setScale(1 / RES);
    this.guard = scene.add.image(0, -38, guardTexture(scene)).setScale(1 / RES).setVisible(false);
    const glue = drawnTexture(scene, 'glue:feet', 70, 34, (pencil, ctx) => {
      ctx.translate(35, 28);
      drawGlue(pencil, 15);
    });
    this.glue = scene.add.image(0, 0, glue).setOrigin(0.5, 28 / 34).setScale(1 / RES).setVisible(false);
    this.view.add([this.held, this.openUmbrella, this.figure, this.swoosh, this.guard, this.spikes, this.glue]);
    this.holdNoun();
    words.on('change', this.holdNoun, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => words.off('change', this.holdNoun, this));

    const keyboard = scene.input.keyboard!;
    const add = (...codes: string[]) => codes.map((code) => keyboard.addKey(code));
    this.keys = {
      left: add('LEFT', 'A'),
      right: add('RIGHT', 'D'),
      up: add('UP', 'W'),
      down: add('DOWN', 'S'),
      jump: add('SPACE'),
      verb: add('SHIFT'),
    };
    for (const key of this.keys.jump) {
      key.on('down', () => {
        this.buffer = MOVE.jumpBuffer;
      });
    }
    for (const key of this.keys.verb) {
      key.on('down', () => {
        this.slideBuffer = MOVE.jumpBuffer;
      });
    }
    const onPress = (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.strikeBuffer = MOVE.jumpBuffer;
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
    this.sliding = this.slideBuffer = this.slideRest = this.swinging = this.strikeBuffer = 0;
    this.parrying = this.parryBuffer = this.parryRest = this.parryCooldown = this.blocked = this.stuck = 0;
    this.wallCoyote = this.lock = this.wallHit = this.lastSpeed = this.knocked = 0;
    this.jumping = this.clinging = this.diving = this.plunging = this.floating = false;
    this.rising = 0;
    this.shock = undefined;
    this.catchBoomerang();
    this.canDive = true;
  }

  get alive(): boolean {
    return this.health > 0;
  }

  /** Everything of his that hurts right now. */
  get strikes(): Strike[] {
    return [this.strike, this.thrown?.strike, this.shockStrike(), this.slideStrike()].filter((strike) => strike !== undefined);
  }

  /** What the noun in his hand hits, if he is in the middle of a swing. */
  get strike(): Strike | undefined {
    const noun = this.noun();
    const progress = this.swingProgress();
    // A boomerang only hits once it has left his hand.
    if (!noun || noun === 'boomerang' || this.swinging <= 0) return undefined;
    const [from, to] = NOUNS[noun].hits;
    if (progress < from || progress > to) return undefined;
    const { length, damage } = this.size(noun);
    const aim = this.strikeAim;
    const { x, y, facing } = this;
    const reach = length + 24;
    const area = {
      side: { left: x - (facing > 0 ? 8 : reach), right: x + (facing > 0 ? reach : 8), top: y - 60 - length * 0.7, bottom: y },
      up: { left: x - 30, right: x + 30, top: y - 66 - length, bottom: y - 40 },
      down: { left: x - 26, right: x + 26, top: y - 24, bottom: y + length + 8 },
    }[aim];
    return { swing: this.swing, damage, aim, fromX: x, push: this.push(noun), sticky: words.has('sticky'), carries: true, ...area };
  }

  private shockStrike(): Strike | undefined {
    if (!this.shock) return undefined;
    const { x, y } = this;
    const reach = words.has('big') ? SLAM.bigReach : SLAM.reach;
    const { damage } = this.size('hammer');
    const area = { left: x - reach, right: x + reach, top: y - 26, bottom: y + 5 };
    return { swing: this.shock.swing, damage, aim: 'side', fromX: x, push: this.push('hammer'), sticky: words.has('sticky'), carries: false, ...area };
  }

  /** "slide dangerously". */
  private slideStrike(): Strike | undefined {
    if (!this.low || this.slideHow !== 'dangerously') return undefined;
    const { x, y, slideWay: way } = this;
    const area = { left: x - (way > 0 ? 18 : 44), right: x + (way > 0 ? 44 : 18), top: y - SLIDE_H - 6, bottom: y + 4 };
    return { swing: this.slideSwing, damage: SLIDE.damage, aim: 'side', fromX: x - way * 40, push: 1.2, sticky: false, carries: false, ...area };
  }

  /** Middle of his body, where shots are aimed at. */
  get middle(): Pt {
    return { x: this.x, y: this.y - 38 };
  }

  /** The spot where his guard stopped the last hit, for the sparks. */
  get guardPoint(): Pt {
    const { x, y } = this.middle;
    const [dx, dy] = [this.blockedFrom.x - x, this.blockedFrom.y - y];
    const distance = Math.hypot(dx, dy) || 1;
    return { x: x + (dx / distance) * 30, y: y + (dy / distance) * 34 };
  }

  private wayOf(aim: Aim): Pt {
    return { side: { x: this.facing, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } }[aim];
  }

  /** Something hits him from this spot. Tells whether he parried it, his umbrella kept it off, he was hurt, or could not be hurt. */
  takeHit(from: Pt, letters = 1): 'parried' | 'blocked' | 'hurt' | 'safe' {
    if (!this.alive || this.safe > 0) return 'safe';
    if (this.floating && this.isAbove(from)) {
      this.staySafe(0.3, false);
      sound.play('knock');
      spark(this.scene, this.x, this.y - 125, 0.7);
      return 'blocked';
    }
    if (this.parrying > 0) {
      this.parrying = 0;
      this.blocked = 0.2;
      this.blockedFrom = from;
      // He looks at what he blocked, unless he is told to look the other way.
      if (this.direction() === 0 && Math.abs(from.x - this.x) > 6) this.facing = from.x < this.x ? -1 : 1;
      this.staySafe(PARRY.safeTime, false);
      if (!this.grounded) this.throwUp(LAUNCH_SPEED);
      sound.play('parry');
      shake(this.scene, 3, 110);
      parryRing(this.scene, this.middle.x, this.middle.y);
      spark(this.scene, this.guardPoint.x, this.guardPoint.y, 1.3);
      return 'parried';
    }
    this.loseLetter(letters);
    shake(this.scene, 5 + letters * 2, 240);
    const side = from.x < this.x ? -1 : 1;
    this.facing = side;
    this.knocked = HEALTH.knockTime;
    this.lock = 0;
    // Under a low ceiling he cannot be thrown back, he just keeps sliding.
    if (this.hasHeadroom()) {
      this.stopSlide();
      this.body.setVelocity(-side * 260, -300);
      this.jumping = false;
    }
    return 'hurt';
  }

  /** Whether his open umbrella is between him and this spot. */
  private isAbove(from: Pt): boolean {
    const dx = from.x - this.middle.x;
    const dy = from.y - this.middle.y;
    return -dy / (Math.hypot(dx, dy) || 1) >= Math.cos(Phaser.Math.DegToRad(FLOAT.covers));
  }

  /** His strike down hit something that can carry him. */
  bounce(): void {
    sound.play('bounce');
    this.press = 1.2;
    this.body.setVelocityY(words.has('bouncy') ? -HIGH_BOUNCE_SPEED : -BOUNCE_SPEED);
    this.jumping = this.plunging = false;
    this.swinging = Math.min(this.swinging, this.swingTime * 0.3);
    this.canDive = true;
    this.staySafe(Math.max(this.safe, 0.1), this.blinking);
  }

  /** Something throws him high up. */
  throwUp(speed: number): void {
    this.body.setVelocityY(-speed);
    this.jumping = false;
    this.canDive = true;
  }

  /** For a moment he keeps flying this way, so holding the other way does not cancel a throw. */
  private holdCourse(way: number): void {
    this.lock = MOVE.wallJumpLock;
    this.lockWay = way;
  }

  /** His whole health word is written again. */
  heal(): void {
    this.health = HEALTH.word.length;
    this.showHealth();
  }

  /** He can hardly move for this long. */
  stick(time: number): void {
    this.stuck = time;
  }

  loseLetter(count = 1): void {
    if (!this.alive) return;
    this.health = Math.max(0, this.health - count);
    sound.play('hurt');
    if (!this.alive) sound.play('lose');
    this.press = 0.72;
    this.swinging = this.parrying = this.blocked = 0;
    this.plunging = false;
    this.staySafe(HEALTH.safeTime, true);
    this.showHealth();
  }

  private staySafe(time: number, blinking: boolean): void {
    this.safe = time;
    this.blinking = blinking;
  }

  /** The health word on the screen listens to this. */
  private showHealth(): void {
    this.scene.registry.set('health', this.health);
  }

  protected step(dt: number): void {
    const { body } = this;
    const wasGrounded = this.grounded;
    this.grounded = body.blocked.down;
    if (this.grounded && !wasGrounded) {
      if (this.airSpeed > 480) this.landing = 0.11;
      if (this.airSpeed > 260) {
        sound.play('land');
        this.press = 1 - Math.min(0.26, this.airSpeed / 3400);
        if (this.airSpeed > 600) for (const side of [-1, 1]) dust(this.scene, this.x + side * 10, this.y, 2);
      }
    }
    this.airSpeed = body.velocity.y;

    this.coyote = this.grounded ? MOVE.coyoteTime : this.coyote - dt;
    this.buffer -= dt;
    this.dropping -= dt;
    this.landing -= dt;
    this.swinging -= dt;
    this.blocked -= dt;
    this.lock -= dt;
    this.wallHit -= dt;
    this.strikeBuffer -= dt;
    this.knocked -= dt;
    this.safe -= dt;
    this.stuck -= dt;

    if (this.grounded) this.canDive = true;

    this.parry(dt);
    if (this.strikeBuffer > 0) this.useNoun();
    this.followStrike(dt);
    this.meetWall();
    const direction = this.direction();
    if (!this.slide(dt, direction)) this.run(dt, this.parrying > 0 && this.grounded ? 0 : direction);

    if (this.buffer > 0 && this.inControl()) {
      if (this.isDown('down') && this.dropThroughRuler()) this.buffer = 0;
      else if (this.coyote > 0 && this.hasHeadroom()) this.jump();
      else if (this.coyote <= 0 && this.wallCoyote > 0 && !this.nearGround()) this.wallJump();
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
    this.float(dt);
    this.slipCorner(dt);
    this.lastSpeed = body.velocity.x;

    this.sinceLine += dt;
    if (Math.abs(body.velocity.x) > MOVE.runSpeed * 1.2 && this.sinceLine > 0.05) {
      this.sinceLine = 0;
      speedLine(this.scene, this.x - Math.sign(body.velocity.x) * 16, this.y - 8 - Math.random() * (this.low ? 22 : 52));
    }
  }

  /** What goes on after a strike began: the throw, the slam and the high bounce. */
  private followStrike(dt: number): void {
    const progress = this.swingProgress();
    if (!this.released && progress > 0.4) this.throwBoomerang();
    this.thrown?.step(dt);
    if (this.thrown?.gone) this.catchBoomerang();
    if (this.shock && (this.shock.left -= dt) <= 0) this.shock = undefined;

    if (!this.plunging) return;
    const { body } = this;
    const hammer = words.has('hammer');
    if (this.low || this.knocked > 0 || this.parrying > 0 || (!hammer && !this.isDown('down'))) {
      this.plunging = false;
      return;
    }
    const [from] = NOUNS[this.noun() ?? 'sword'].hits;
    if (progress < from) return;
    // The strike lasts until it hits something.
    this.swinging = Math.max(this.swinging, this.swingTime * (0.98 - from));
    if (hammer) body.setVelocityY(MOVE.maxFallSpeed);
    if (!this.grounded) return;
    this.plunging = false;
    this.swinging = this.swingTime * 0.3;
    if (hammer) this.slam();
    if (words.has('bouncy')) {
      dust(this.scene, this.x, this.y, 5);
      this.bounce();
    }
  }

  /** The hammer hits the ground, and everyone standing close by feels it. */
  private slam(): void {
    this.shock = { swing: newSwing(), left: SLAM.time };
    const reach = words.has('big') ? SLAM.bigReach : SLAM.reach;
    for (const side of [-1, -0.5, 0.5, 1]) dust(this.scene, this.x + side * reach * 0.8, this.y, 3);
    shake(this.scene, words.has('big') ? 7 : 5, 150, { x: 0, y: 1 });
    sound.play('slam');
  }

  private throwBoomerang(): void {
    this.released = true;
    if (!words.has('boomerang')) return;
    const size = this.size('boomerang');
    const way = this.wayOf(this.strikeAim);
    const from = { x: this.x + way.x * 14, y: this.y - 36 + way.y * 20 };
    const adjective = words.inSlot('adjective')?.id;
    const side = size.length * 2.2;
    const texture = drawnTexture(this.scene, `flying-${adjective}`, side, side, (pencil, ctx) => {
      ctx.translate(side / 2, side / 2);
      drawFlyingBoomerang(pencil, size, adjective);
    });
    this.thrown = new Boomerang(this.scene, this, from, way, this.strikeAim, texture, {
      damage: size.damage,
      half: size.length * 0.55,
      range: words.has('big') ? BOOMERANG.bigRange : BOOMERANG.range,
      haste: words.has('light') ? 1 / ADJECTIVES.lightTime : 1,
      bouncy: words.has('bouncy'),
      sticky: words.has('sticky'),
      push: this.push('boomerang'),
    });
  }

  private catchBoomerang(): void {
    if (this.thrown && !this.thrown.gone) this.thrown.remove();
    this.thrown = undefined;
    this.released = true;
  }

  /** Holding jump with the umbrella: it opens and he comes down slowly. */
  private float(dt: number): void {
    const { body } = this;
    const busy = this.swinging > 0 || this.parrying > 0 || this.low || this.clinging || this.grounded;
    this.floating = words.has('umbrella') && !busy && this.inControl() && this.isDown('jump') && body.velocity.y > 0;
    if (!this.floating) return;
    const speed = words.has('big') ? FLOAT.big : words.has('light') ? FLOAT.light : FLOAT.speed;
    if (body.velocity.y > speed) body.setVelocityY(approach(body.velocity.y, speed, 4200 * dt));
  }

  /** Out of a slide it is a long jump, with all the speed of the slide. */
  private jump(): void {
    if (this.low && this.sliding > 0) {
      this.body.setVelocityX(this.slideWay * Math.min(MOVE.topSpeed, this.slideSpeed + SLIDE.jumpBoost));
      if (this.sliding <= SLIDE.freeJumpTime) {
        words.mend('slide');
        dust(this.scene, this.x, this.y, 6);
      }
    }
    this.stopSlide();
    this.takeOff(JUMP_SPEED);
  }

  /** Jumping off right after hitting the wall throws him back as fast as he came. */
  private wallJump(): void {
    this.takeOff(WALL_JUMP_SPEED);
    const speed = this.wallHit > 0 ? Math.max(MOVE.wallJumpPush, this.wallSpeed) : MOVE.wallJumpPush;
    if (speed > MOVE.runSpeed * 1.2) dust(this.scene, this.x + this.wall * 12, this.y - 20, 5);
    this.body.setVelocityX(-this.wall * speed);
    this.wallHit = 0;
    this.holdCourse(-this.wall);
  }

  /** Remembers how fast he hit a wall. If the wall ends right after, he gets that speed back. */
  private meetWall(): void {
    const { body } = this;
    const side = body.blocked.right ? 1 : body.blocked.left ? -1 : 0;
    if (side !== 0 && this.lastSpeed * side > MOVE.runSpeed * 0.9 && !this.low) {
      this.wallSpeed = Math.min(MOVE.topSpeed, Math.abs(this.lastSpeed));
      this.wallHit = MOVE.wallKickTime;
      this.wall = side;
    } else if (side === 0 && this.wallHit > MOVE.wallKickTime - MOVE.wallKeepTime && this.direction() === this.wall && !this.blockedAhead()) {
      body.setVelocityX(this.wall * this.wallSpeed);
      this.wallHit = 0;
    }
  }

  /** Whether anything solid is right in front of the wall side of his body. */
  private blockedAhead(): boolean {
    const col = Math.floor((this.now.x + this.wall * (BODY_W / 2 + 3)) / TILE);
    return [1, BODY_H / 2, BODY_H - 1].some((up) => cellAt(col, Math.floor((this.now.y - up) / TILE)) === '#');
  }

  /** Rising into the very corner of a ceiling moves him around it instead of stopping the jump. */
  private slipCorner(dt: number): void {
    const { body } = this;
    if (body.velocity.y >= 0 || this.low) return;
    const row = Math.floor((body.y + body.velocity.y * dt) / TILE);
    if (row === Math.floor(body.y / TILE)) return;
    const left = Math.floor((body.x + 0.01) / TILE);
    const right = Math.floor((body.right - 0.01) / TILE);
    if (left === right || (cellAt(left, row) === '#') === (cellAt(right, row) === '#')) return;
    const edge = right * TILE;
    const shift = cellAt(left, row) === '#' ? edge - body.x : edge - body.right;
    if (Math.abs(shift) > MOVE.cornerSlip) return;
    body.position.x += shift;
    body.prev.x += shift;
    body.prevFrame.x += shift;
  }

  private takeOff(speed: number): void {
    sound.play('jump');
    this.press = 1.16;
    this.body.setVelocityY(-speed * (this.stuck > 0 ? 0.72 : 1));
    this.buffer = this.coyote = this.wallCoyote = this.landing = 0;
    this.jumping = true;
  }

  /** Remembers the wall next to him, and lets him slide down it slowly while he holds towards it. */
  private touchWall(dt: number): void {
    this.wallCoyote -= dt;
    this.clinging = false;
    if (this.grounded || this.low || this.lock > 0) return;
    const side = [1, -1].find((way) => this.wallAt(way));
    if (!side) return;
    this.wall = side;
    this.wallCoyote = MOVE.coyoteTime;
    this.canDive = true;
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

  /** Right mouse button. It blocks everything around him, only the moment has to be right. */
  private parry(dt: number): void {
    this.parryBuffer -= dt;
    this.parryRest -= dt;
    this.parryCooldown -= dt;
    if (this.parrying > 0) {
      this.parrying -= dt;
      if (this.parrying <= 0) this.missParry();
    }
    if (this.parryBuffer <= 0 || this.parrying > 0 || this.parryCooldown > 0 || this.low || !this.inControl()) return;
    this.parryBuffer = this.swinging = this.landing = 0;
    this.parrying = PARRY.window;
    sound.play('guard');
    this.turnToAim();
  }

  /** Nothing hit him in time: his guard falls apart, and he needs a while before the next one. */
  private missParry(): void {
    this.parrying = 0;
    this.parryRest = PARRY.rest;
    this.parryCooldown = PARRY.cooldown;
    sound.play('miss');
    brokenGuard(this.scene, this.middle.x, this.middle.y, guardTexture(this.scene));
  }

  private run(dt: number, direction: number): void {
    const vx = this.body.velocity.x;
    const topSpeed = MOVE.runSpeed * (this.stuck > 0 ? WORN.stickySpeed : 1);
    let rate: number;
    if (direction === 0) rate = this.grounded ? MOVE.groundFriction : MOVE.airFriction;
    else if (vx * direction > topSpeed) rate = this.grounded ? MOVE.speedLossGround * (this.stuck > 0 ? 3 : 1) : MOVE.speedLossAir;
    else if (this.grounded) rate = vx * direction < 0 ? MOVE.turnAccel : MOVE.groundAccel;
    else rate = MOVE.airAccel;
    this.body.setVelocityX(approach(vx, direction * topSpeed, rate * dt));
  }

  /** The verb "slide", and the dive it turns into in the air. Returns whether he is doing it now. */
  private slide(dt: number, direction: number): boolean {
    this.slideBuffer -= dt;
    this.slideRest -= dt;
    // Standing against a wall does not count: once he is low, he may fit under it.
    const hitWall = this.low && (this.body.blocked.left || this.body.blocked.right);
    if (!this.low) {
      const ready = this.slideBuffer > 0 && this.slideRest <= 0 && this.stuck <= 0 && this.inControl() && words.has('slide');
      if (!ready || !(this.grounded || (this.coyote <= 0 && this.canDive && !this.nearGround()))) return false;
      // Sliding out of a guard does not save him from the cooldown.
      if (this.parrying > 0) this.missParry();
      sound.play('slide');
      this.slideBuffer = this.landing = this.swinging = this.lock = 0;
      this.sliding = SLIDE.time;
      this.slideWay = direction || this.facing;
      // Read before the verb wears: its last use breaks it, but this slide still goes all the way.
      this.slideHow = words.has(words.inSlot('adverb')?.id ?? '') ? words.inSlot('adverb')?.id : undefined;
      const own = SLIDE.speed * (this.slideHow === 'quickly' ? SLIDE.quickly : 1);
      const already = this.body.velocity.x * this.slideWay;
      this.slideSpeed = Math.min(MOVE.topSpeed, Math.max(own, already));
      this.diving = !this.grounded;
      this.rising = this.diving && this.slideHow === 'upwards' ? SLIDE.riseTime : 0;
      this.slid = 0;
      this.slideSwing = newSwing();
      this.canDive = false;
      this.jumping = this.plunging = false;
      this.setLow(true);
      words.wear('slide');
    }

    this.slid += dt;
    if (this.slideHow === 'upwards' && this.rise(dt, hitWall)) return this.low;
    if (this.diving && !this.grounded) {
      if (!hitWall) {
        this.body.setVelocity(this.slideWay * this.slideSpeed, SLIDE.diveSpeed);
        return true;
      }
      this.stopSlide();
      return false;
    }
    // Landing from a dive: a whole slide follows.
    if (this.diving) dust(this.scene, this.x, this.y, 5);
    this.diving = false;

    const forever = this.slideHow === 'forever';
    if (!forever) this.sliding -= dt;
    const headroom = this.hasHeadroom();
    const enough = forever ? this.slideBuffer > 0 && this.slid > 0.15 : this.sliding <= 0 || !this.grounded;
    if (headroom && (enough || hitWall)) {
      this.slideBuffer = 0;
      this.stopSlide();
      return false;
    }
    // Under a low ceiling he keeps going, and can turn around, until he can stand up again.
    if ((!headroom || forever) && direction !== 0) this.slideWay = direction;
    const eased = Phaser.Math.Linear(MOVE.runSpeed, this.slideSpeed, Math.max(0, this.sliding / SLIDE.time));
    this.body.setVelocityX(this.slideWay * (headroom || this.sliding > 0 ? eased : SLIDE.underCeiling));
    return true;
  }

  /** "slide upwards": out of the air he shoots up, and a wall takes him up too. Returns whether it decides where he goes. */
  private rise(dt: number, hitWall: boolean): boolean {
    const { body } = this;
    if (this.rising <= 0) {
      if (!hitWall || this.sliding <= 0 || this.hasLowGap()) return false;
      this.rising = SLIDE.climbTime;
      this.diving = false;
      dust(this.scene, this.x + this.slideWay * 10, this.y, 4);
    }
    this.rising -= dt;
    if (this.rising > 0 && !body.blocked.up) {
      body.setVelocity(this.slideWay * Math.min(this.slideSpeed, 340), -SLIDE.riseSpeed);
      return true;
    }
    this.rising = 0;
    this.sliding = 0;
    this.diving = false;
    // With no room to stand up he comes down again, still low.
    if (!this.hasHeadroom()) return false;
    body.setVelocityY(body.blocked.up ? 0 : -SLIDE.riseEnd);
    this.stopSlide();
    return true;
  }

  /** Whether the wall in front of him has a gap he fits through while he is low. */
  private hasLowGap(): boolean {
    const col = Math.floor((this.now.x + this.slideWay * (BODY_W / 2 + 3)) / TILE);
    return cellAt(col, Math.floor((this.now.y - 5) / TILE)) !== '#';
  }

  private stopSlide(): void {
    if (!this.low) return;
    this.setLow(false);
    this.diving = false;
    this.rising = 0;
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

  /** Left mouse button, aimed with W and S. */
  private useNoun(): void {
    const noun = this.noun();
    if (!noun || this.thrown || this.swinging > 0 || this.low || !this.inControl()) return;
    if (this.parrying > 0 || this.parryRest > 0) return;
    this.strikeBuffer = 0;
    this.swinging = this.swingTime = NOUNS[noun].time * (words.has('light') ? ADJECTIVES.lightTime : 1);
    this.swing = newSwing();
    sound.play(noun === 'hammer' || words.has('big') ? 'heavySwing' : 'swing');
    const aim = this.aim();
    this.strikeAim = aim === 'down' && this.grounded ? 'side' : aim;
    this.released = noun !== 'boomerang';
    this.plunging = this.strikeAim === 'down' && (noun === 'hammer' || (words.has('bouncy') && noun !== 'boomerang'));
    // Lifting the hammer takes a moment, he hangs in the air for it.
    if (this.plunging && noun === 'hammer') this.body.setVelocityY(Math.min(this.body.velocity.y, -90));
    this.turnToAim();
    this.blocked = 0;
    this.landing = 0;
  }

  /** W and S aim up and down. Without them he aims the way he faces. */
  private aim(): Aim {
    if (this.isDown('up')) return 'up';
    return this.isDown('down') ? 'down' : 'side';
  }

  /** A and D turn him. Hanging on a wall he turns away from it, nothing can come out of the wall. */
  private turnToAim(): void {
    if (this.clinging) this.facing = -this.wall;
    else if (this.direction() !== 0) this.facing = this.direction();
  }

  /** What he holds, if that is anything. */
  private noun(): NounId | undefined {
    return words.inSlot('noun')?.id as NounId | undefined;
  }

  private size(noun: NounId): NounSize {
    return words.has('big') ? NOUNS[noun].big : NOUNS[noun].plain;
  }

  private push(noun: NounId): number {
    const kind: NounKind = NOUNS[noun];
    return kind.push * (words.has('bouncy') ? ADJECTIVES.bouncyPush : 1);
  }

  /** Puts the equipped noun in his hand, changed by the adjective. */
  private holdNoun(): void {
    const noun = this.noun();
    const adjective = words.inSlot('adjective')?.id;
    // Words change for other reasons too, like a verb that wears.
    const holding = `${noun}-${adjective}`;
    if (holding === this.holding) return;
    this.holding = holding;
    this.plunging = false;
    this.swinging = 0;
    this.catchBoomerang();
    if (!noun) return;
    const { scene } = this;
    const size = this.size(noun);
    const { back, up, front } = nounBox(size);
    const held = drawnTexture(scene, `noun-${noun}-${adjective}`, back + front, up * 2, (pencil, ctx) => {
      ctx.translate(back, up);
      drawNoun(pencil, ctx, noun, size, adjective);
    });
    this.held.setTexture(held).setOrigin(back / (back + front), 0.5).setScale(1 / RES);

    const reach = size.length + 26;
    const swoosh = drawnTexture(scene, `swoosh-${size.length}-${size.width}`, reach * 2, reach * 2, (pencil, ctx) => {
      ctx.translate(reach, reach);
      drawSwoosh(pencil, size);
    });
    this.swoosh.setTexture(swoosh).setPosition(4, -42).setScale(1 / RES);

    if (noun !== 'umbrella') return;
    const big = words.has('big');
    const open = drawnTexture(scene, `open-umbrella-${big}`, OPEN.width, OPEN.height, (pencil, ctx) => {
      ctx.translate(OPEN.handX, OPEN.handY);
      drawOpenUmbrella(pencil, big);
    });
    this.openUmbrella.setTexture(open);
  }

  update(delta: number): void {
    const direction = this.direction();
    if (this.low) this.facing = this.slideWay;
    else if (direction !== 0 && this.swinging <= 0 && this.parrying <= 0 && this.blocked <= 0) this.facing = direction;
    super.update(delta);
    if (!this.scene.physics.world.isPaused) this.press = Phaser.Math.Linear(1, this.press, Math.exp(-delta / 70));
    this.view.setScale(this.facing * (2 - this.press), this.press);
    this.glue.setVisible(this.stuck > 0 && this.grounded);
    // Shooting up he flies feet first, and along a wall he lies against it.
    const steep = this.rising <= 0 ? 0 : this.body.blocked.left || this.body.blocked.right ? 90 : 48;
    this.view.setAngle(-steep * this.facing);
    if (steep > 0) this.view.setPosition(this.view.x + this.facing * 10, this.view.y - 6);
    const blink = this.alive && this.blinking && this.safe > 0 && Math.floor(this.safe * 12) % 2 === 1;
    this.view.setAlpha(blink ? 0.3 : 1);

    const anim = this.pickAnim(direction);
    const { anims } = this.figure;
    if (this.swinging > 0 && SWINGS.has(anim)) {
      // The swing is shown by how far along it is, so it always ends on time.
      const frames = this.scene.anims.get(anim)!.frames;
      anims.stop();
      this.figure.setFrame(frames[Math.min(frames.length - 1, Math.floor(this.swingProgress() * frames.length))].textureFrame);
    } else {
      this.figure.play(anim, true);
      anims.timeScale = anim === 'run' ? Math.max(0.5, Math.abs(this.body.velocity.x) / MOVE.runSpeed) : 1;
    }

    const grip = GRIPS[Number(this.figure.frame.name)];
    this.held.setPosition(grip.x, grip.y).setAngle(grip.angle).setVisible(this.noun() !== undefined && !this.thrown && !this.floating);
    this.openUmbrella.setPosition(grip.x, grip.y).setVisible(this.floating);
    this.spikes.setVisible(this.low && this.slideHow === 'dangerously');
    this.thrown?.update(this.blend);
    const progress = this.swingProgress();
    // It sweeps along with the swing, grows, and fades at the end.
    const sweep = Phaser.Math.Clamp((progress - 0.18) / 0.5, 0, 1);
    this.swoosh
      .setVisible(progress > 0.2 && progress < 1 && this.noun() !== 'boomerang')
      .setAngle({ side: 0, up: -57, down: 123 }[this.strikeAim] - 74 * (1 - sweep) ** 2)
      .setScale((0.88 + sweep * 0.2) / RES)
      .setAlpha(progress < 0.7 ? 1 : (1 - progress) / 0.3);
    this.guard.setVisible(this.parrying > 0).setRotation(this.scene.time.now / 90);
  }

  /** 0 at the start of a swing, 1 at the end or when not swinging. */
  private swingProgress(): number {
    return Phaser.Math.Clamp(1 - this.swinging / this.swingTime, 0, 1);
  }

  private pickAnim(direction: number): StickAnim {
    const { x: vx, y: vy } = this.body.velocity;
    if (!this.alive) return this.grounded ? 'dead' : 'hurt';
    if (this.low) return 'slide';
    if (this.knocked > 0) return 'hurt';
    if (this.parrying > 0 || this.blocked > 0) return 'parry';
    if (this.swinging > 0) {
      if (this.strikeAim === 'down') return 'swingDown';
      if (this.strikeAim === 'up') return this.grounded ? 'swingUp' : 'airSwingUp';
      return this.grounded ? 'swing' : 'airSwing';
    }
    if (this.floating) return 'float';
    if (this.clinging) return 'wall';
    if (!this.grounded && this.coyote <= 0) return vy < 0 ? 'jump' : 'fall';
    if (vy < 0) return 'jump';
    if (direction !== 0 && vx * direction < -40) return 'skid';
    if (Math.abs(vx) > 25) return 'run';
    return this.landing > 0 ? 'land' : 'idle';
  }

  /** S and jump together, standing on a ruler. Returns whether he drops. */
  private dropThroughRuler(): boolean {
    if (!this.grounded || this.low) return false;
    const row = Math.round(this.now.y / TILE);
    const left = cellAt(Math.floor((this.now.x - BODY_W / 2) / TILE), row);
    const right = cellAt(Math.floor((this.now.x + BODY_W / 2 - 0.01) / TILE), row);
    if (left === '#' || right === '#') return false;
    this.dropping = MOVE.dropTime;
    this.coyote = 0;
    return true;
  }

  /** Not while a hit throws him back, and not when his health is gone. */
  private inControl(): boolean {
    return this.alive && this.knocked <= 0;
  }

  private direction(): number {
    if (!this.inControl()) return 0;
    if (this.lock > 0) return this.lockWay;
    return Number(this.isDown('right')) - Number(this.isDown('left'));
  }

  private isDown(action: keyof Player['keys']): boolean {
    return this.keys[action].some((key) => key.isDown);
  }
}

function approach(value: number, target: number, amount: number): number {
  return value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);
}

const SWINGS = new Set<StickAnim>(['swing', 'airSwing', 'swingUp', 'airSwingUp', 'swingDown']);

function spikesTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'spikes', 80, 60, (pencil, ctx) => {
    ctx.translate(20, 50);
    drawSpikes(pencil);
  });
}

/** Bent pencil lines all around him while he guards. */
function guardTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'guard', 120, 120, (pencil) => {
    for (let k = 0; k < 4; k++) {
      for (const [radius, dark] of [[45, 1.3], [51, 0.8]]) {
        const points = Array.from({ length: 13 }, (_, i) => {
          const angle = (k + 0.5) * (Math.PI / 2) + ((i - 6) / 6) * 0.6;
          return { x: 60 + Math.cos(angle) * radius, y: 60 + Math.sin(angle) * radius };
        });
        pencil.stroke(points, { width: 2.2, dark, wobble: 0.5 });
      }
    }
  });
}
