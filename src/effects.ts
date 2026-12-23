import type Phaser from 'phaser';
import { RES } from './config';
import { curve, type Pt } from './pencil';
import { drawnTexture, handwriting } from './ui';
import type { Word } from './words';

/** A burst of pencil lines where a hit lands or is blocked. */
export function spark(scene: Phaser.Scene, x: number, y: number, size = 1): void {
  const key = drawnTexture(scene, 'spark', 80, 80, (pencil) => {
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + 0.2;
      const far = i % 2 ? 24 : 36;
      const at = (r: number): Pt => ({ x: 40 + Math.cos(angle) * r, y: 40 + Math.sin(angle) * r });
      pencil.stroke([at(12), at(far)], { width: 2.8, dark: 1.6, wobble: 0.3 });
    }
  });
  const image = scene.add.image(x, y, key).setScale((0.5 * size) / RES);
  scene.tweens.add({ targets: image, scale: size / RES, alpha: 0, duration: 260, ease: 'Cubic.out', onComplete: () => image.destroy() });
}

/** Pencil dust that flies off and falls. */
export function dust(scene: Phaser.Scene, x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const key = drawnTexture(scene, `dust:${i % 4}`, 16, 16, (pencil, _ctx, rnd) => {
      const points = Array.from({ length: 4 }, () => ({ x: 3 + rnd() * 10, y: 3 + rnd() * 10 }));
      pencil.stroke(curve(points, 4), { width: 2, dark: 1.3, wobble: 0.2 });
    });
    const image = scene.add.image(x, y, key).setScale(1 / RES).setRotation(Math.random() * 6);
    const away = (Math.random() - 0.5) * 130;
    const up = 15 + Math.random() * 50;
    const time = 420 + Math.random() * 200;
    scene.tweens.add({ targets: image, x: x + away, rotation: image.rotation + away / 20, duration: time });
    scene.tweens.add({ targets: image, y: y - up, duration: time * 0.4, ease: 'Quad.out' });
    scene.tweens.add({ targets: image, y: y + 45, alpha: 0, delay: time * 0.4, duration: time * 0.6, ease: 'Quad.in', onComplete: () => image.destroy() });
  }
}

/** A pencil line that stays behind for a moment when he is faster than he can run. */
export function speedLine(scene: Phaser.Scene, x: number, y: number): void {
  const key = drawnTexture(scene, 'speed-line', 44, 10, (pencil) =>
    pencil.stroke([{ x: 4, y: 5 }, { x: 40, y: 5 }], { width: 1.8, dark: 0.9, wobble: 0.6 }),
  );
  const image = scene.add.image(x, y, key).setScale(1 / RES).setAlpha(0.8);
  scene.tweens.add({ targets: image, alpha: 0, scaleX: 0.3 / RES, duration: 260, onComplete: () => image.destroy() });
}

/** A short stroke that a pencil leaves on the page. It fades after a while. */
export function pencilMark(scene: Phaser.Scene, x: number, y: number, angle: number): void {
  const key = drawnTexture(scene, 'pencil-mark', 26, 10, (pencil) =>
    pencil.stroke([{ x: 3, y: 5 }, { x: 23, y: 5 }], { width: 2.4, dark: 1.3, wobble: 0.5, taper: false }),
  );
  const image = scene.add.image(x, y, key).setScale(1 / RES).setRotation(angle);
  scene.tweens.add({ targets: image, alpha: 0, delay: 450, duration: 600, onComplete: () => image.destroy() });
}

/** A worn out verb snaps in two, and the halves drop. */
export function snapWord(scene: Phaser.Scene, x: number, y: number, word: Word): void {
  for (const side of [-1, 1]) {
    const half = handwriting(scene, x, y, word.text, 32, { align: 'center' });
    const middle = half.width / 2;
    half.setCrop(side < 0 ? 0 : middle, 0, middle, half.height);
    // Turn around the middle of the word, where it snaps.
    half.setPosition(half.x + half.displayWidth / 2, half.y + half.displayHeight / 2).setOrigin(0.5);
    scene.tweens.add({ targets: half, angle: side * 38, x: half.x + side * 26, duration: 800, ease: 'Quad.out' });
    scene.tweens.add({ targets: half, y: half.y + 70, alpha: 0, delay: 180, duration: 620, ease: 'Quad.in', onComplete: () => half.destroy() });
  }
}
