import Phaser from 'phaser';
import type { Actor } from '../Actor';
import { Boss, BOSS_CLASSES } from '../Boss';
import { RES, TILE, VIEW_H, VIEW_W } from '../config';
import { Crack } from '../Crack';
import { dust, snapWord, spark } from '../effects';
import { Fight } from '../Fight';
import { gridOf, letterAt, level, placesOf, ROWS, WORLD_H } from '../level';
import { MOB_CLASSES, type Arena, type Mob } from '../Mob';
import { isBoss, MOBS } from '../mobs';
import { pageCount, pageTexture } from '../pages';
import { PAGE_W } from '../paper';
import { Player } from '../Player';
import { Shot, type ShotPlan } from '../Shot';
import { handwriting } from '../ui';
import { words, WORDS, type Word } from '../words';

/** How far the camera looks ahead of him in the direction he faces. */
const LOOK_AHEAD = 70;
/** Paper white, for fading out and in. */
const WHITE = [251, 247, 236] as const;

interface Pickup {
  word: Word;
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
}

export class GameScene extends Phaser.Scene implements Arena {
  player!: Player;
  mobs: Mob[] = [];
  private shots: Shot[] = [];
  /** Only in levels that end with a boss. */
  private fight?: Fight;
  /** Milliseconds that time still stands still. */
  private frozen = 0;
  private over = false;
  private leaving = false;
  private respawn = { x: 0, y: 0 };
  private cracks: Crack[] = [];
  private solid!: Phaser.Tilemaps.TilemapLayer;
  private pickups: Pickup[] = [];
  private lookAhead = 0;

  constructor() {
    super('game');
  }

  /**
   * `from` is -1 when he comes back from the next level: then he starts at the end of this one, and its boss is gone.
   * `atBoss` starts at the door of the boss.
   */
  create({ from = 1, atBoss = false }: { from?: number; atBoss?: boolean }): void {
    const { respawns, beforeBoss, arena } = level;
    this.respawn = from < 0 ? respawns[respawns.length - 1] : ((atBoss ? beforeBoss : undefined) ?? respawns[0]);
    this.lookAhead = LOOK_AHEAD * from;
    this.leaving = false;
    level.reset(from > 0);
    for (let page = 0; page < pageCount(); page++) {
      this.add.image(page * PAGE_W, 0, pageTexture(this, page)).setOrigin(0).setScale(1 / RES);
    }
    this.pickups = [];
    for (const word of WORDS) if (!words.isFound(word) || words.isBroken(word)) this.placeWord(word);
    words.on('break', this.onBreak, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => words.off('break', this.onBreak, this));

    // Walls on the left and right only: he can jump above the page and fall off the bottom.
    this.physics.world.setBounds(0, 0, level.width, WORLD_H, true, true, false, false);

    this.player = new Player(this, this.respawn.x, this.respawn.y);
    this.player.facing = from;
    this.shots = [];
    this.mobs = MOBS.filter(({ id }) => from > 0 || !isBoss(id)).flatMap((kind) => {
      const MobClass = isBoss(kind.id) ? BOSS_CLASSES[kind.id] : MOB_CLASSES[kind.id];
      return placesOf(kind.letter).map(({ x, y }) => new MobClass(this, kind, x, y));
    });
    this.standOnPlatforms([this.player, ...this.mobs]);
    const boss = this.mobs.find((mob) => mob instanceof Boss);
    this.fight = arena && new Fight(this, this.player, boss, this.solid, arena, () => this.followHim());
    this.cracks = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < level.cols; col++) if (letterAt(col, row) === 'x') this.cracks.push(new Crack(this, col, row));
    }
    this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.breakBlocks, this);
    this.frozen = 0;
    this.over = false;
    this.physics.world.resume();

    this.cameras.main.setBounds(0, 0, level.width, WORLD_H).setZoom(RES);
    this.followHim();

    const keyboard = this.input.keyboard!;
    keyboard.on('keydown-R', () => this.restart());
    keyboard.on('keydown-B', () => {
      this.scene.pause();
      this.scene.launch('equip');
    });
    keyboard.on('keydown-ESC', () => this.openMenu());
    if (!this.scene.isActive('hud')) this.scene.launch('hud');
  }

  private openMenu(): void {
    this.scene.pause();
    this.scene.launch('menu', { overGame: true });
  }

  private followHim(): void {
    this.cameras.main
      .startFollow(this.player.view, false, 0.14, 0.12, -this.lookAhead, VIEW_H * 0.12)
      .setDeadzone(VIEW_W * 0.04, VIEW_H * 0.12);
  }

  update(_time: number, delta: number): void {
    const { player } = this;
    player.update(delta);
    for (const mob of this.mobs) {
      mob.update(delta);
      if (mob.y > WORLD_H + 2 * TILE) mob.gone = true;
    }
    if (!this.physics.world.isPaused) this.moveShots(delta);
    this.fight?.update();
    for (const mob of this.mobs) if (mob.gone) mob.destroy();
    this.mobs = this.mobs.filter((mob) => !mob.gone);

    const { x, y } = player.view;
    for (const point of level.respawns) if (point.x <= x && point.x > this.respawn.x) this.respawn = point;
    if (y > WORLD_H + 3 * TILE && player.alive) this.fellOff();
    if (!player.alive && !this.over) this.lose();
    if (player.alive && !this.leaving) this.turnPage();

    const { thrown } = player;
    const near = this.pickups.find((p) => {
      const half = p.image.displayWidth / 2;
      if (thrown && Math.abs(p.x - thrown.x) < half + 12 && Math.abs(p.y - 8 - thrown.y) < 30) return true;
      return Math.abs(p.x - x) < half && p.y > y - 74 && p.y < y + 14;
    });
    if (near && player.alive) this.pickUp(near);

    this.lookAhead = Phaser.Math.Linear(this.lookAhead, LOOK_AHEAD * player.facing, 1 - Math.exp(-delta / 350));
    this.cameras.main.followOffset.x = -this.lookAhead;

    // Time stops and goes on at the end of a frame, so the drawing stays in step with the physics.
    if (this.frozen > 0) {
      if (this.physics.world.isPaused) this.frozen -= delta;
      else this.physics.world.pause();
    } else if (this.physics.world.isPaused) this.physics.world.resume();
  }

  freeze(ms: number): void {
    this.frozen = Math.max(this.frozen, ms);
  }

  shoot(from: Mob, plan: ShotPlan): void {
    this.shots.push(new Shot(this, from, plan));
  }

  private moveShots(delta: number): void {
    for (const shot of this.shots) {
      // Nothing of a beaten boss can hurt him any more.
      if (shot.shooter.gone && shot.shooter instanceof Boss) shot.splash();
      if (shot.gone) continue;
      const result = shot.update(delta, this.player, this.mobs);
      if (result) this.freeze({ parried: 90, hurt: 60, bounced: 45 }[result]);
      if (result === 'parried') spark(this, this.player.guardPoint.x, this.player.guardPoint.y);
    }
    this.shots = this.shots.filter((shot) => !shot.gone);
  }

  /** A fall off the page costs a letter. */
  private fellOff(): void {
    this.player.loseLetter();
    if (!this.player.alive) return;
    this.player.placeAt(this.respawn.x, this.respawn.y);
    this.cameras.main.fadeIn(260, ...WHITE);
  }

  /** No letters left: the page fades out and starts again. */
  private lose(): void {
    this.over = true;
    this.time.delayedCall(900, () => {
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.restart());
      this.cameras.main.fadeOut(350, ...WHITE);
    });
  }

  /** Once he has been at the door of the boss, he does not have to walk there again. */
  private restart(): void {
    const { beforeBoss } = level;
    this.scene.restart({ atBoss: beforeBoss !== undefined && this.respawn.x >= beforeBoss.x });
  }

  /** Walking off the edge of the last page, or the first, goes to the next level or the one before. After the last level comes the menu. */
  private turnPage(): void {
    const { x, body } = this.player;
    const way = x > level.width - 14 ? 1 : x < 14 ? -1 : 0;
    if (way === 0 || !(way > 0 ? body.blocked.right : body.blocked.left)) return;
    if (level.has(way)) this.scene.launch('turn', { way });
    else if (way > 0) this.openMenu();
    else return;
    this.leaving = true;
  }

  private breakBlocks(): void {
    const { player } = this;
    for (const strike of player.strikes) {
      const hit = this.cracks.filter((crack) => crack.hit(strike));
      if (!hit.length) continue;
      this.freeze(35);
      // It only carries him if it is still there.
      if (strike.carries && strike.aim === 'down' && hit.some((crack) => !crack.gone)) player.bounce();
    }
    for (const { gone, col, row } of this.cracks) {
      if (!gone) continue;
      level.breakBlock(col, row);
      this.solid.removeTileAt(col, row);
    }
    this.cracks = this.cracks.filter((crack) => !crack.gone);
  }

  /** The broken word can be found again where it was the first time. */
  private onBreak(word: Word): void {
    snapWord(this, this.player.x, this.player.y - 70, word);
    dust(this, this.player.x, this.player.y - 80, 8);
    this.placeWord(word);
  }

  private placeWord(word: Word): void {
    if (this.pickups.some((pickup) => pickup.word === word)) return;
    for (const place of placesOf(word.letter)) {
      const y = place.y - 18;
      // Drawn as whole, also when it is the broken one that comes back.
      const image = handwriting(this, place.x, y, word.text, 32, { align: 'center' });
      this.tweens.add({ targets: image, y: image.y - 7, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.pickups.push({ word, image, x: place.x, y });
    }
  }

  /** The word jumps up and fades away. */
  private pickUp(pickup: Pickup): void {
    const { word, image } = pickup;
    // The same word can wait in several places.
    for (const other of this.pickups) if (other.word === word && other !== pickup) other.image.destroy();
    this.pickups = this.pickups.filter((p) => p.word !== word);
    this.tweens.killTweensOf(image);
    this.tweens.add({
      targets: image,
      y: image.y - 60,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.out',
      onComplete: () => image.destroy(),
    });
    words.collect(word);
  }

  private standOnPlatforms(actors: Actor[]): void {
    const solid = this.collisionLayer('#');
    this.solid = solid;
    const rulers = this.collisionLayer('-');
    for (const actor of actors) {
      this.physics.add.collider(actor.box, solid);
      this.physics.add.collider(actor.box, rulers, undefined, (_box, tile) =>
        actor.landsOnRuler((tile as Phaser.Tilemaps.Tile).pixelY),
      );
    }
  }

  /** An invisible tile layer that only exists for the physics engine. */
  private collisionLayer(kind: '#' | '-'): Phaser.Tilemaps.TilemapLayer {
    const map = this.make.tilemap({ data: gridOf(kind), tileWidth: TILE, tileHeight: TILE });
    if (!this.textures.exists('blank')) this.textures.createCanvas('blank', TILE, TILE);
    const tiles = map.addTilesetImage('blank', 'blank', TILE, TILE)!;
    const layer = map.createLayer(0, tiles, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    layer.setVisible(false);
    if (kind === '-') layer.forEachTile((tile) => tile.index === 0 && tile.setCollision(false, false, true, false));
    else layer.setCollision(0);
    return layer;
  }
}
