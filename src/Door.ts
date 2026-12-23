import type Phaser from 'phaser';
import { RES, TILE } from './config';
import { dust } from './effects';
import { level, placesOf, type DoorLetter } from './level';
import { sound } from './sound';
import { drawnTexture } from './ui';

const WIDTH = 34;

/** An upright ruler in a doorway. It drops down to shut it, and slides up into the wall to open it. */
export class Door {
  private image: Phaser.GameObjects.Image;
  private cells: { x: number; y: number }[];
  private top: number;
  private height: number;
  /** How far it is down, from 0 to 1. */
  private down: number;

  constructor(
    private scene: Phaser.Scene,
    private letter: DoorLetter,
    private solid: Phaser.Tilemaps.TilemapLayer,
  ) {
    this.cells = placesOf(letter);
    this.height = this.cells.length * TILE;
    this.top = this.cells[0].y - TILE;
    this.down = level.isShut(letter) ? 1 : 0;
    this.image = scene.add.image(this.cells[0].x - WIDTH / 2, this.top, rulerTexture(scene, this.height)).setOrigin(0).setScale(1 / RES);
    this.show();
  }

  move(shut: boolean): void {
    if (level.isShut(this.letter) === shut) return;
    level.setDoor(this.letter, shut);
    sound.play('door');
    for (const { x, y } of this.cells) {
      const [col, row] = [Math.floor(x / TILE), y / TILE - 1];
      if (shut) this.solid.putTileAt(0, col, row);
      else this.solid.removeTileAt(col, row);
    }
    this.scene.tweens.add({
      targets: this,
      down: shut ? 1 : 0,
      duration: shut ? 170 : 500,
      ease: shut ? 'Quad.in' : 'Sine.inOut',
      onUpdate: () => this.show(),
      onComplete: () => shut && dust(this.scene, this.cells[0].x, this.top + this.height, 8),
    });
  }

  /** The part that is still in the wall above is not drawn. */
  private show(): void {
    const hidden = this.height * (1 - this.down);
    this.image.setY(this.top - hidden).setCrop(0, hidden * RES, WIDTH * RES, (this.height - hidden) * RES);
  }
}

function rulerTexture(scene: Phaser.Scene, height: number): string {
  return drawnTexture(scene, `door:${height}`, WIDTH, height, (pencil) => {
    pencil.fillPaper(3, 0, WIDTH - 6, height);
    pencil.box(3, 2, WIDTH - 6, height - 5, { width: 2.4, dark: 1 });
    for (let y = 10, i = 1; y < height - 6; y += 8, i++) {
      pencil.stroke([{ x: 5, y }, { x: i % 5 === 0 ? 20 : 12, y }], { width: 1.4, dark: 0.8, wobble: 0.4, taper: false });
    }
  });
}
