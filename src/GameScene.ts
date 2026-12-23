import Phaser from 'phaser';
import { PAGE_COLS, RES, TILE, VIEW_H, VIEW_W } from './config';
import { COLS, gridOf, RESPAWNS, WORLD_H, WORLD_W, type Cell } from './level';
import { drawNotes, drawPaper, PAGE_W } from './paper';
import { Pencil, seeded } from './pencil';
import { Player } from './Player';
import { createStickman } from './stickman';
import { drawTerrain } from './terrain';

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private respawn = RESPAWNS[0];

  constructor() {
    super('game');
  }

  create(): void {
    this.drawPages();
    createStickman(this);

    // Walls on the left and right only: he can jump above the page and fall off the bottom.
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H, true, true, false, false);

    this.textures.createCanvas('blank', TILE, TILE);
    this.player = new Player(this, this.respawn.x, this.respawn.y);
    this.physics.add.collider(this.player.box, this.collisionLayer('#'));
    this.physics.add.collider(this.player.box, this.collisionLayer('-'), undefined, (_box, tile) =>
      this.player.landsOnRuler((tile as Phaser.Tilemaps.Tile).pixelY),
    );

    const camera = this.cameras.main;
    camera.setBounds(0, 0, WORLD_W, WORLD_H);
    camera.setZoom(RES);
    camera.startFollow(this.player.sprite, false, 0.12, 0.1, 0, VIEW_H * 0.12);
    camera.setDeadzone(VIEW_W * 0.08, VIEW_H * 0.12);

    this.input.keyboard!.on('keydown-R', () => this.sendBack(RESPAWNS[0]));
  }

  update(_time: number, delta: number): void {
    this.player.update(delta);

    const { x, y } = this.player.sprite;
    for (const point of RESPAWNS) if (point.x <= x && point.x > this.respawn.x) this.respawn = point;
    if (y > WORLD_H + 3 * TILE) this.sendBack(this.respawn);
  }

  private sendBack(point: { x: number; y: number }): void {
    this.respawn = point;
    this.player.placeAt(point.x, point.y);
    this.cameras.main.fadeIn(260, 251, 247, 236);
  }

  /** Paper, notes and platforms never move, so each page is drawn once into a single picture. */
  private drawPages(): void {
    for (let page = 0; page < COLS / PAGE_COLS; page++) {
      const key = `page-${page}`;
      const texture = this.textures.createCanvas(key, PAGE_W * RES, WORLD_H * RES)!;
      const ctx = texture.context;
      const rnd = seeded(7 + page);
      const pencil = new Pencil(ctx, rnd);
      ctx.scale(RES, RES);
      drawPaper(ctx, rnd);
      drawNotes(pencil, page);
      drawTerrain(pencil, page);
      texture.refresh();
      this.add.image(page * PAGE_W, 0, key).setOrigin(0).setScale(1 / RES);
    }
  }

  /** An invisible tile layer that only exists for the physics engine. */
  private collisionLayer(kind: Cell): Phaser.Tilemaps.TilemapLayer {
    const map = this.make.tilemap({ data: gridOf(kind), tileWidth: TILE, tileHeight: TILE });
    const tiles = map.addTilesetImage('blank', 'blank', TILE, TILE)!;
    const layer = map.createLayer(0, tiles, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    layer.setVisible(false);
    if (kind === '-') layer.forEachTile((tile) => tile.index === 0 && tile.setCollision(false, false, true, false));
    else layer.setCollision(0);
    return layer;
  }
}
