import Phaser from 'phaser';
import { RES } from './config';
import { dust, scraps, shake, spark } from './effects';
import type { Pencil, Pt } from './pencil';
import type { Player } from './Player';
import { sound } from './sound';
import { drawnTexture } from './ui';

/** Half as wide, and as high as it is. */
const HALF = 23;
const HEIGHT = 36;

/** A box with a noun in it. It rattles when he comes near, and opens when he touches or hits it. */
export class Box {
  private image: Phaser.GameObjects.Image;
  private rattling = 0;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
    /** The ground it stands on. */
    readonly y: number,
    private empty: boolean,
    private onOpen: () => void,
  ) {
    this.image = scene.add.image(x, y, boxTexture(scene, empty ? 'open' : 'shut')).setOrigin(0.5, 62 / 68).setScale(1 / RES);
  }

  update(delta: number, player: Player): void {
    if (this.empty || !player.alive) return;
    const { x, y } = this;
    const far = Math.hypot(player.x - x, player.y - y);
    this.rattling -= delta;
    if (far < 170 && this.rattling <= 0) {
      this.rattling = 1300;
      sound.play('rattle');
      this.scene.tweens.add({ targets: this.image, angle: { from: -5, to: 5 }, duration: 55, yoyo: true, repeat: 3, onComplete: () => this.image.setAngle(0) });
      this.scene.tweens.add({ targets: this.image, y: y - 5, duration: 90, yoyo: true, repeat: 1 });
    }
    const [left, top, right, bottom] = [x - HALF, y - HEIGHT, x + HALF, y];
    const hit = player.strikes.some((strike) => {
      const hits = strike.left < right && strike.right > left && strike.top < bottom && strike.bottom > top;
      if (hits) strike.landed?.();
      return hits;
    });
    if (hit || (!player.erased && player.touches(left, top, right, bottom))) this.open();
  }

  /** It jumps once, then the lid flies off and the word comes out. */
  private open(): void {
    const { scene, image, x, y } = this;
    this.empty = true;
    scene.tweens.killTweensOf(image);
    image.setAngle(0).setY(y);
    sound.play('rattle');
    scene.tweens.add({ targets: image, scaleY: 0.72 / RES, scaleX: 1.16 / RES, duration: 110, ease: 'Quad.out', yoyo: true });
    scene.time.delayedCall(230, () => {
      sound.play('open');
      image.setTexture(boxTexture(scene, 'open'));
      const lid = scene.add.image(x, y - HEIGHT, boxTexture(scene, 'lid')).setScale(1 / RES);
      const side = Math.random() < 0.5 ? -1 : 1;
      scene.tweens.add({ targets: lid, x: x + side * 70, angle: side * 260, duration: 800 });
      scene.tweens.add({ targets: lid, y: y - HEIGHT - 95, duration: 300, ease: 'Quad.out' });
      scene.tweens.add({ targets: lid, y: y + 20, alpha: 0, delay: 300, duration: 500, ease: 'Quad.in', onComplete: () => lid.destroy() });
      spark(scene, x, y - HEIGHT, 1.6);
      scraps(scene, x, y - HEIGHT, 9);
      dust(scene, x, y - HEIGHT, 8);
      shake(scene, 3, 120);
      this.onOpen();
    });
  }
}

const LINE = { width: 2.4, dark: 1.3, wobble: 0.5, taper: false };

function shape(pencil: Pencil, points: Pt[]): void {
  pencil.fillShape([...points, points[0]]);
  points.forEach((point, i) => pencil.stroke([point, points[(i + 1) % points.length]], LINE));
}

/** A parcel. The ground is at the line 62 of the picture. */
function boxTexture(scene: Phaser.Scene, part: 'shut' | 'open' | 'lid'): string {
  if (part === 'lid') {
    return drawnTexture(scene, 'box:lid', 70, 24, (pencil) => {
      shape(pencil, [{ x: 9, y: 6 }, { x: 61, y: 6 }, { x: 61, y: 17 }, { x: 9, y: 17 }]);
      for (const x of [30, 40]) pencil.stroke([{ x, y: 6 }, { x, y: 17 }], { ...LINE, width: 1.8 });
    });
  }
  return drawnTexture(scene, `box:${part}`, 90, 68, (pencil) => {
    const floor = 62;
    const [left, right, top] = [45 - 21, 45 + 21, floor - (part === 'shut' ? 25 : 27)];
    if (part === 'open') {
      // The dark inside, and the flaps.
      shape(pencil, [{ x: left, y: top }, { x: left + 7, y: top - 8 }, { x: right - 7, y: top - 8 }, { x: right, y: top }]);
      for (let x = left + 7; x < right - 5; x += 3) pencil.stroke([{ x, y: top - 7 }, { x: x - 1, y: top - 1 }], { width: 2.2, dark: 1.3, wobble: 0.1 });
    }
    shape(pencil, [{ x: left, y: top }, { x: right, y: top }, { x: right, y: floor }, { x: left, y: floor }]);
    for (let x = left + 4; x < left + 15; x += 4) pencil.stroke([{ x: x + 3, y: top + 4 }, { x, y: floor - 3 }], { width: 1.5, dark: 0.7, wobble: 0.3 });
    for (const x of [40, 50]) pencil.stroke([{ x, y: top }, { x, y: floor }], { ...LINE, width: 1.8 });
    if (part === 'open') {
      shape(pencil, [{ x: left, y: top }, { x: left - 13, y: top - 7 }, { x: left - 10, y: top + 3 }]);
      shape(pencil, [{ x: right, y: top }, { x: right + 13, y: top - 7 }, { x: right + 10, y: top + 3 }]);
      return;
    }
    shape(pencil, [{ x: left - 5, y: top - 10 }, { x: right + 5, y: top - 10 }, { x: right + 5, y: top }, { x: left - 5, y: top }]);
    for (const x of [40, 50]) pencil.stroke([{ x, y: top - 10 }, { x, y: top }], { ...LINE, width: 1.8 });
    // A bow on top.
    for (const side of [-1, 1]) {
      const bow = [{ x: 45, y: top - 11 }, { x: 45 + side * 8, y: top - 22 }, { x: 45 + side * 16, y: top - 19 }, { x: 45 + side * 13, y: top - 12 }];
      shape(pencil, bow);
    }
    pencil.loop(45, top - 13, 3, { width: 2.4, dark: 1.6 });
  });
}
