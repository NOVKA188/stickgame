import type Phaser from 'phaser';
import { RES, TERRAIN, TILE } from './config';
import { level } from './level';
import type { Player } from './Player';
import { sound } from './sound';
import { drawnTexture } from './ui';

/** A platform that comes off soon after he steps on it. After a while there is a new one. */
export class StickyNote {
  private image: Phaser.GameObjects.Image;
  /** Seconds since he stepped on it, or since it came off. */
  private time = 0;
  private state: 'there' | 'loose' | 'gone' = 'there';
  private readonly x: number;
  private readonly y: number;

  constructor(
    private scene: Phaser.Scene,
    private col: number,
    private row: number,
    /** How many tiles it is wide. */
    private long: number,
    private rulers: Phaser.Tilemaps.TilemapLayer,
  ) {
    this.x = col * TILE;
    this.y = row * TILE;
    this.image = scene.add.image(this.x - 4, this.y - 4, noteTexture(scene, long)).setOrigin(0).setScale(1 / RES);
  }

  step(dt: number, player: Player): void {
    const { state, x, y, long } = this;
    if (state === 'there') {
      const on = player.body.blocked.down && Math.abs(player.y - y) < 3 && player.x > x - 10 && player.x < x + long * TILE + 10;
      if (!on) return;
      this.state = 'loose';
      this.time = 0;
      sound.play('peel');
      return;
    }
    this.time += dt;
    if (state === 'loose') {
      this.image.setAngle(Math.sin(this.time * 46) * (0.6 + this.time * 2));
      if (this.time > TERRAIN.noteTime) this.fall();
    } else if (this.time > TERRAIN.noteBack && !player.touches(x, y - 2, x + long * TILE, y + 20)) this.comeBack();
  }

  private put(there: boolean): void {
    for (let i = 0; i < this.long; i++) {
      level.setNote(this.col + i, this.row, there);
      if (there) this.rulers.putTileAt(0, this.col + i, this.row)?.setCollision(false, false, true, false);
      else this.rulers.removeTileAt(this.col + i, this.row);
    }
  }

  private fall(): void {
    const { scene, image, x, y } = this;
    this.state = 'gone';
    this.time = 0;
    this.put(false);
    sound.play('page');
    // It sails down like a leaf.
    scene.tweens.add({ targets: image, x: x + 26, angle: 24, duration: 260, yoyo: true, ease: 'Sine.inOut' });
    scene.tweens.add({ targets: image, y: y + 190, alpha: 0, duration: 760, ease: 'Quad.in' });
  }

  private comeBack(): void {
    const { scene, image, x, y } = this;
    this.state = 'there';
    this.put(true);
    scene.tweens.killTweensOf(image);
    image.setPosition(x - 4, y - 4).setAngle(0).setAlpha(0);
    scene.tweens.add({ targets: image, alpha: 1, duration: 160 });
  }
}

function noteTexture(scene: Phaser.Scene, long: number): string {
  const width = long * TILE;
  return drawnTexture(scene, `note:${long}`, width + 8, 42, (pencil, ctx) => {
    ctx.translate(4, 4);
    const line = { width: 2.2, dark: 1.15, wobble: 0.5, taper: false };
    const sheet = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width - 1, y: 24 }, { x: width - 14, y: 33 }, { x: 1, y: 31 }];
    ctx.fillStyle = '#f6ecb4';
    ctx.beginPath();
    for (const { x, y } of sheet) ctx.lineTo(x, y);
    ctx.fill();
    sheet.forEach((point, i) => pencil.stroke([point, sheet[(i + 1) % sheet.length]], line));
    pencil.stroke([{ x: 0, y: 0 }, { x: width, y: 0 }], { ...line, width: 3 });
    // The strip of glue at the top, something scribbled below it, and a corner that curls up.
    pencil.stroke([{ x: 3, y: 7 }, { x: width - 3, y: 7 }], { width: 1.4, dark: 0.6, wobble: 0.3 });
    for (const [y, end] of [[15, 0.72], [22, 0.5]]) pencil.stroke(Array.from({ length: 14 }, (_, i) => ({ x: 9 + (i / 13) * (width * end - 9), y: y + (i % 2 ? 2 : -2) })), { width: 1.5, dark: 0.8, wobble: 0.4 });
    pencil.stroke([{ x: width - 14, y: 33 }, { x: width - 12, y: 22 }, { x: width - 1, y: 24 }], { ...line, width: 1.7 });
  });
}
