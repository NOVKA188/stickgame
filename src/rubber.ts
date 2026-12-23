import Phaser from 'phaser';
import { RES } from './config';
import { sound } from './sound';
import { drawnTexture } from './ui';

/** An eraser rubs over a letter or a word that stands on this line, and crumbs fall down. */
export function rubAway(scene: Phaser.Scene, left: number, line: number, width: number, crumbs = 6): void {
  sound.play('rub');
  const eraser = scene.add.image(left, line - 14, eraserTexture(scene)).setScale(1 / RES).setAngle(-24);
  scene.tweens.add({
    targets: eraser,
    x: left + width,
    y: line - 20,
    duration: 75,
    yoyo: true,
    repeat: 2,
    onComplete: () => scene.tweens.add({ targets: eraser, alpha: 0, y: line - 34, duration: 130, onComplete: () => eraser.destroy() }),
  });
  for (let i = 0; i < crumbs; i++) {
    const crumb = scene.add.image(left + Math.random() * width, line - 8, crumbTexture(scene)).setScale(1 / RES).setAngle(Math.random() * 360);
    scene.tweens.add({
      targets: crumb,
      x: crumb.x + (Math.random() - 0.5) * 36,
      y: line + 16 + Math.random() * 22,
      angle: crumb.angle + 200,
      alpha: 0,
      delay: 60 + i * 35,
      duration: 480,
      ease: 'Quad.in',
      onComplete: () => crumb.destroy(),
    });
  }
}

function eraserTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'small-eraser', 34, 22, (pencil) => {
    const shape = [{ x: 4, y: 4 }, { x: 30, y: 4 }, { x: 30, y: 18 }, { x: 4, y: 18 }, { x: 4, y: 4 }];
    pencil.fillShape(shape);
    pencil.stroke(shape, { width: 2, dark: 1.4, wobble: 0.4, taper: false });
    pencil.stroke([{ x: 17, y: 4 }, { x: 17, y: 18 }], { width: 1.8, dark: 1.2, wobble: 0.3 });
  });
}

function crumbTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'crumb', 10, 8, (pencil) =>
    pencil.stroke([{ x: 2, y: 5 }, { x: 5, y: 3 }, { x: 8, y: 4 }], { width: 2.2, dark: 1.1, wobble: 0.3 }),
  );
}
