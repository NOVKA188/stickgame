import Phaser from 'phaser';
import { PAGE_COLS, RES, TILE, VIEW_H, VIEW_W } from '../config';
import { COLS, gridOf, placesOf, RESPAWNS, WORLD_H, WORLD_W } from '../level';
import { drawNotes, drawPaper, PAGE_W } from '../paper';
import { Player } from '../Player';
import { drawTerrain } from '../terrain';
import { drawnTexture, wordImage } from '../ui';
import { words, WORDS, type Word } from '../words';
import type { HudScene } from './HudScene';

/** How far the camera looks ahead of him in the direction he faces. */
const LOOK_AHEAD = 70;

interface Pickup {
  word: Word;
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
}

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private respawn = RESPAWNS[0];
  private pickups: Pickup[] = [];
  private lookAhead = 0;

  constructor() {
    super('game');
  }

  create(): void {
    this.respawn = RESPAWNS[0];
    this.lookAhead = LOOK_AHEAD;
    for (let page = 0; page < COLS / PAGE_COLS; page++) {
      this.add.image(page * PAGE_W, 0, pageTexture(this, page)).setOrigin(0).setScale(1 / RES);
    }
    this.placeWords();

    // Walls on the left and right only: he can jump above the page and fall off the bottom.
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H, true, true, false, false);

    this.player = new Player(this, this.respawn.x, this.respawn.y);
    this.physics.add.collider(this.player.box, this.collisionLayer('#'));
    this.physics.add.collider(this.player.box, this.collisionLayer('-'), undefined, (_box, tile) =>
      this.player.landsOnRuler((tile as Phaser.Tilemaps.Tile).pixelY),
    );

    this.cameras.main
      .setBounds(0, 0, WORLD_W, WORLD_H)
      .setZoom(RES)
      .startFollow(this.player.view, false, 0.14, 0.12, -this.lookAhead, VIEW_H * 0.12)
      .setDeadzone(VIEW_W * 0.04, VIEW_H * 0.12);

    const keyboard = this.input.keyboard!;
    keyboard.on('keydown-R', () => this.sendBack(RESPAWNS[0]));
    keyboard.on('keydown-B', () => {
      this.scene.pause();
      this.scene.launch('equip');
    });
    keyboard.on('keydown-ESC', () => {
      this.scene.pause();
      this.scene.launch('menu', { overGame: true });
    });
    this.scene.launch('hud');
  }

  update(_time: number, delta: number): void {
    this.player.update(delta);

    const { x, y } = this.player.view;
    for (const point of RESPAWNS) if (point.x <= x && point.x > this.respawn.x) this.respawn = point;
    if (y > WORLD_H + 3 * TILE) this.sendBack(this.respawn);

    const near = this.pickups.find((p) => Math.abs(p.x - x) < p.image.displayWidth / 2 && p.y > y - 74 && p.y < y + 14);
    if (near) this.pickUp(near);

    this.lookAhead = Phaser.Math.Linear(this.lookAhead, LOOK_AHEAD * this.player.facing, 1 - Math.exp(-delta / 350));
    this.cameras.main.followOffset.x = -this.lookAhead;
  }

  /** Words that were already found do not come back. */
  private placeWords(): void {
    this.pickups = [];
    for (const word of WORDS) {
      if (words.isFound(word)) continue;
      for (const place of placesOf(word.letter)) {
        const y = place.y - 18;
        const image = wordImage(this, place.x, y, word, 32, 'center');
        this.tweens.add({ targets: image, y: image.y - 7, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        this.pickups.push({ word, image, x: place.x, y });
      }
    }
  }

  private pickUp({ word }: Pickup): void {
    for (const pickup of this.pickups.filter((p) => p.word === word)) {
      this.tweens.killTweensOf(pickup.image);
      pickup.image.destroy();
    }
    this.pickups = this.pickups.filter((p) => p.word !== word);
    words.collect(word);
    (this.scene.get('hud') as HudScene).announce(word);
  }

  private sendBack(point: { x: number; y: number }): void {
    this.respawn = point;
    this.player.placeAt(point.x, point.y);
    this.cameras.main.fadeIn(260, 251, 247, 236);
  }

  /** An invisible tile layer that only exists for the physics engine. */
  private collisionLayer(kind: string): Phaser.Tilemaps.TilemapLayer {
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

/** Paper, notes and platforms never move, so each page is drawn once into a single picture. */
export function pageTexture(scene: Phaser.Scene, page: number): string {
  return drawnTexture(scene, `page-${page}`, PAGE_W, WORLD_H, (pencil, ctx, rnd) => {
    drawPaper(ctx, rnd);
    drawNotes(pencil, page);
    drawTerrain(pencil, page);
  });
}
