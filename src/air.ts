import type Phaser from 'phaser';
import { RES, ROWS_OF_INK, TILE } from './config';
import { airAt, isSurface, level, ROWS } from './level';
import { drawnTexture } from './ui';

/** The surface of the ink, in front of everything, with waves that move. */
export class InkSurface {
  private pieces: Phaser.GameObjects.Image[] = [];

  constructor(private scene: Phaser.Scene) {
    for (let row = 1; row < ROWS; row++) {
      for (let col = 0; col < level.cols; col++) {
        const top = (c: number) => isSurface(c, row);
        if (!top(col) || top(col - 1)) continue;
        let end = col;
        while (top(end)) end++;
        const image = scene.add.image(col * TILE, row * TILE - 4, surfaceTexture(scene, end - col, 0)).setOrigin(0).setScale(1 / RES).setDepth(5);
        image.setData('long', end - col);
        this.pieces.push(image);
      }
    }
  }

  update(): void {
    const frame = Math.floor(this.scene.time.now / 260) % 3;
    for (const image of this.pieces) image.setTexture(surfaceTexture(this.scene, image.getData('long') as number, frame));
  }
}

/** A light wash over what is in the ink, and its waves on top. */
function surfaceTexture(scene: Phaser.Scene, long: number, frame: number): string {
  const width = long * TILE;
  return drawnTexture(scene, `ink:${long}:${frame}`, width, ROWS_OF_INK * TILE, (pencil, ctx) => {
    const wave = Array.from({ length: Math.round(width / 6) + 1 }, (_, i) => ({ x: i * 6, y: 13 + Math.sin(i * 0.62 + (frame / 3) * Math.PI * 2) * 3.2 + Math.sin(i * 0.23 + frame) * 1.5 }));
    wave[wave.length - 1].x = width;
    const wash = ctx.createLinearGradient(0, 10, 0, ROWS_OF_INK * TILE);
    wash.addColorStop(0, 'rgba(40,46,78,0.3)');
    wash.addColorStop(1, 'rgba(40,46,78,0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    for (const { x, y } of wave) ctx.lineTo(x, y);
    ctx.lineTo(width, ROWS_OF_INK * TILE);
    ctx.lineTo(0, ROWS_OF_INK * TILE);
    ctx.fill();
    pencil.stroke(wave, { width: 3, dark: 1.25, wobble: 0.4, taper: false });
    pencil.stroke(wave.slice(2, -2).map(({ x, y }) => ({ x, y: y + 7 })), { width: 1.6, dark: 0.6, wobble: 0.8 });
  });
}

/** Lines that rush up where the wind blows, near him. */
export class Wind {
  private rest = 0;
  private readonly blows: boolean;

  constructor(private scene: Phaser.Scene) {
    this.blows = level.plan.map.some((row) => row.includes('u'));
  }

  update(delta: number): void {
    if (!this.blows) return;
    this.rest -= delta;
    if (this.rest > 0) return;
    this.rest = 34;
    const { left, top, width, height } = this.scene.cameras.main.worldView;
    const [x, y] = [left + Math.random() * width, top + Math.random() * (height + 80)];
    const [col, row] = [Math.floor(x / TILE), Math.floor(y / TILE)];
    if (airAt(col, row) !== 'u') return;
    // It ends where the wind ends.
    let free = 0;
    while (free < 4 && airAt(col, row - free - 1) === 'u') free++;
    const image = this.scene.add.image(x, y, streakTexture(this.scene, Math.random() < 0.5 ? 0 : 1)).setScale(1 / RES).setAlpha(0);
    const far = 50 + free * TILE;
    const time = far * 3.4;
    this.scene.tweens.add({ targets: image, y: y - far, duration: time });
    this.scene.tweens.add({ targets: image, alpha: 0.75, duration: time / 2, yoyo: true, onComplete: () => image.destroy() });
  }
}

function streakTexture(scene: Phaser.Scene, kind: 0 | 1): string {
  return drawnTexture(scene, `streak:${kind}`, 16, 56, (pencil) => {
    pencil.stroke(Array.from({ length: 8 }, (_, i) => ({ x: 8 + Math.sin(i * 0.8 + kind * 2) * 2.6, y: 4 + i * 6.8 })), { width: 1.9, dark: 1, wobble: 0.3 });
  });
}
