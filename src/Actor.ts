import Phaser from 'phaser';

export const STEP_MS = 1000 / 60;

/**
 * Something alive. An invisible box moves through the physics world at a fixed 60 steps per second,
 * and the drawing follows it, blended between the last two steps so it is smooth on any screen.
 */
export abstract class Actor {
  /** Everything you see, with the feet at its position. Flipped as a whole to face left. */
  readonly view: Phaser.GameObjects.Container;
  readonly box: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;

  /** 1 = right, -1 = left. */
  facing = 1;

  private before = new Phaser.Math.Vector2();
  /** Middle of the feet after the last physics step. */
  protected now = new Phaser.Math.Vector2();
  private sinceStep = 0;

  constructor(
    protected scene: Phaser.Scene,
    x: number,
    feetY: number,
    protected bodyW: number,
    protected bodyH: number,
  ) {
    this.view = scene.add.container(x, feetY);
    this.box = scene.add.zone(x, feetY - bodyH / 2, bodyW, bodyH);
    scene.physics.add.existing(this.box);
    this.body = this.box.body as Phaser.Physics.Arcade.Body;
    this.body.setCollideWorldBounds(true);
    scene.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.afterStep, this);
  }

  /** Runs after every physics step: reads what was touched and sets the speed for the next step. */
  protected abstract step(dt: number): void;

  /** Middle of the feet. */
  get x(): number {
    return this.now.x;
  }

  get y(): number {
    return this.now.y;
  }

  private afterStep(dt: number): void {
    this.sinceStep -= STEP_MS;
    this.before.copy(this.now);
    this.now.set(this.body.x + this.bodyW / 2, this.body.bottom);
    this.step(dt);
  }

  placeAt(x: number, feetY: number): void {
    this.body.reset(x, feetY - this.bodyH / 2);
    this.now.set(x, feetY);
    this.before.copy(this.now);
    this.view.setPosition(x, feetY);
  }

  /** Moves it a little without stopping it, and the drawing follows smoothly. */
  nudgeTo(x: number, feetY: number): void {
    const { body } = this;
    body.position.set(x - this.bodyW / 2, feetY - body.height);
    this.now.set(x, feetY);
  }

  /** Whether a ruler with its top here should hold it up: only when it comes from above. */
  landsOnRuler(tileTop: number): boolean {
    return this.body.prev.y + this.body.height <= tileTop + 1;
  }

  /** Whether the box overlaps this rectangle. */
  touches(left: number, top: number, right: number, bottom: number): boolean {
    const { body } = this;
    return body.x < right && body.right > left && body.y < bottom && body.bottom > top;
  }

  /** Runs once per drawn frame. */
  update(delta: number): void {
    if (!this.scene.physics.world.isPaused) this.sinceStep += delta;
    const t = this.blend;
    this.view.setPosition(
      Phaser.Math.Linear(this.before.x, this.now.x, t),
      Phaser.Math.Linear(this.before.y, this.now.y, t),
    );
    this.view.setScale(this.facing, 1);
  }

  /** How far the drawing is between the last two steps, from 0 to 1. */
  protected get blend(): number {
    return Phaser.Math.Clamp(this.sinceStep / STEP_MS, 0, 1);
  }

  destroy(): void {
    this.scene.physics.world.off(Phaser.Physics.Arcade.Events.WORLD_STEP, this.afterStep, this);
    this.box.destroy();
    this.view.destroy();
  }
}
