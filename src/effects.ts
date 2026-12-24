import Phaser from 'phaser';
import { RES } from './config';
import { drawClover } from './nounArt';
import { curve, Pencil, seeded, type Pt } from './pencil';
import { drawnTexture, handwriting } from './ui';
import type { Word } from './words';

/** Some people get sick when the screen shakes, and tell their computer so. */
const STEADY = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shakes the page. `power` is about how many pixels. With a direction it is a push that way instead. */
export function shake(scene: Phaser.Scene, power: number, time = 120, way?: Pt): void {
  if (STEADY) return;
  const { main } = scene.cameras;
  const [x, y] = way ? [Math.abs(way.x) + 0.2, Math.abs(way.y) + 0.2] : [1, 1];
  main.shake(time, new Phaser.Math.Vector2((power * x * main.zoom) / main.width, (power * y * main.zoom) / main.height), true);
}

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
export function speedLine(scene: Phaser.Scene, x: number, y: number, upright = false): void {
  const key = drawnTexture(scene, 'speed-line', 44, 10, (pencil) =>
    pencil.stroke([{ x: 4, y: 5 }, { x: 40, y: 5 }], { width: 1.8, dark: 0.9, wobble: 0.6 }),
  );
  const image = scene.add.image(x, y, key).setScale(1 / RES).setAlpha(0.8).setAngle(upright ? 90 : 0);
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

/** A ragged star, like in a comic, where something is hit. It points where the hit goes. */
export function impact(scene: Phaser.Scene, x: number, y: number, way: Pt, size = 1): void {
  const key = drawnTexture(scene, 'impact', 130, 90, (pencil) => {
    const points = Array.from({ length: 19 }, (_, i) => {
      const angle = (i / 18) * Math.PI * 2;
      const far = i % 2 ? 0.42 : i % 4 ? 0.82 : 1;
      return { x: 52 + Math.cos(angle) * far * (Math.cos(angle) > 0 ? 58 : 32), y: 45 + Math.sin(angle) * far * 32 };
    });
    pencil.fillShape(points);
    pencil.stroke(points, { width: 3, dark: 1.7, wobble: 0.4, taper: false });
  });
  const image = scene.add.image(x, y, key).setOrigin(0.4, 0.5).setRotation(Math.atan2(way.y, way.x)).setScale((0.45 * size) / RES);
  scene.tweens.add({ targets: image, scale: size / RES, duration: 70, ease: 'Cubic.out' });
  scene.tweens.add({ targets: image, alpha: 0, delay: 90, duration: 90, onComplete: () => image.destroy() });
}

/** Scraps of paper that fly off, mostly `away` to this side, and flutter down. */
export function scraps(scene: Phaser.Scene, x: number, y: number, count: number, away = 0): void {
  for (let i = 0; i < count; i++) {
    const key = drawnTexture(scene, `scrap:${i % 5}`, 26, 26, (pencil, _ctx, rnd) => {
      const points = Array.from({ length: 5 }, (_, k) => {
        const angle = (k / 5) * Math.PI * 2 + rnd() * 0.6;
        const far = 5 + rnd() * 5;
        return { x: 13 + Math.cos(angle) * far, y: 13 + Math.sin(angle) * far };
      });
      pencil.fillShape(points);
      pencil.stroke([...points, points[0]], { width: 1.7, dark: 1.2, wobble: 0.4, taper: false });
      pencil.stroke([points[0], points[2]], { width: 1.4, dark: 0.7, wobble: 0.6 });
    });
    const image = scene.add.image(x, y, key).setScale((0.7 + Math.random() * 0.6) / RES).setRotation(Math.random() * 6);
    const far = (Math.random() - 0.5) * 170 + away * (50 + Math.random() * 90);
    const up = 30 + Math.random() * 80;
    const time = 700 + Math.random() * 400;
    scene.tweens.add({ targets: image, x: x + far, rotation: image.rotation + far / 14, duration: time, ease: 'Quad.out' });
    scene.tweens.add({ targets: image, y: y - up, duration: time * 0.35, ease: 'Quad.out' });
    scene.tweens.add({ targets: image, y: y + 50 + Math.random() * 30, delay: time * 0.35, duration: time * 0.65, ease: 'Sine.in' });
    scene.tweens.add({ targets: image, alpha: 0, delay: time * 0.75, duration: time * 0.25, onComplete: () => image.destroy() });
  }
}

/** Two hard strokes: crossed out. */
export function crossOut(scene: Phaser.Scene, x: number, y: number, width: number, height: number): void {
  [1, -1].forEach((lean, i) => {
    const key = drawnTexture(scene, `cross:${lean}`, 120, 120, (pencil) => {
      const line = [{ x: 8, y: 60 - lean * 46 }, { x: 60, y: 62 }, { x: 112, y: 60 + lean * 46 }];
      for (const shift of [-2.5, 0, 2.5]) pencil.stroke(line.map((p) => ({ x: p.x, y: p.y + shift })), { width: 5, dark: 1.9, wobble: 1.4 });
    });
    const image = scene.add.image(x, y, key).setScale((width * 1.25) / 120 / RES, (height * 1.25) / 120 / RES).setVisible(false);
    scene.time.delayedCall(i * 55, () => image.setVisible(true));
    scene.tweens.add({ targets: image, alpha: 0, delay: 230, duration: 200, onComplete: () => image.destroy() });
  });
}

/** One half of a picture, ripped from top to bottom. */
function rippedHalf(scene: Phaser.Scene, key: string, side: -1 | 1): string {
  const name = `${key}:ripped:${side}`;
  if (scene.textures.exists(name)) return name;
  const source = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  const texture = scene.textures.createCanvas(name, source.width, source.height)!;
  const { context: ctx } = texture;
  const [width, height] = [source.width / RES, source.height / RES];
  ctx.scale(RES, RES);
  const edge = Array.from({ length: 12 }, (_, i) => ({ x: width / 2 + (i % 2 ? 5 : -5), y: (i / 11) * height }));
  ctx.beginPath();
  for (const { x, y } of edge) ctx.lineTo(x, y);
  ctx.lineTo(side < 0 ? 0 : width, height);
  ctx.lineTo(side < 0 ? 0 : width, 0);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(source, 0, 0, width, height);
  // Only where there is something to rip.
  ctx.globalCompositeOperation = 'source-atop';
  new Pencil(ctx, seeded(5)).stroke(edge, { width: 3, dark: 1.3, wobble: 0.3, taper: false });
  texture.refresh();
  return name;
}

/** Pictures that are done for fly off after `wait` milliseconds, turn over and fall. A single one is ripped in two first. */
export function breakApart(scene: Phaser.Scene, images: Phaser.GameObjects.Image[], away = 0, wait = 0): void {
  const rip = images.length === 1;
  for (const image of images) {
    const { translateX, translateY, rotation, scaleX, scaleY } = image.getWorldTransformMatrix().decomposeMatrix() as Record<string, number>;
    for (const side of rip ? ([-1, 1] as const) : [Math.random() < 0.5 ? (-1 as const) : (1 as const)]) {
      const key = rip ? rippedHalf(scene, image.texture.key, side) : image.texture.key;
      const piece = scene.add.image(translateX, translateY, key).setOrigin(image.originX, image.originY).setRotation(rotation).setScale(scaleX, scaleY);
      // A picture that looks left is mirrored, and so are its halves.
      const way = rip && scaleX * scaleY < 0 ? -side : side;
      const [far, up] = [rip ? 24 + Math.random() * 26 : 60 + Math.random() * 90, rip ? 34 + Math.random() * 24 : 70 + Math.random() * 50];
      const time = rip ? 620 : 1300;
      scene.tweens.add({ targets: piece, x: piece.x + way * far + away * 46, rotation: rotation + way * (rip ? 1.1 : 2), delay: wait, duration: time });
      scene.tweens.add({ targets: piece, y: piece.y - up, delay: wait, duration: time * 0.32, ease: 'Quad.out' });
      scene.tweens.add({ targets: piece, y: piece.y + (rip ? 60 : 160), alpha: 0, delay: wait + time * 0.32, duration: time * 0.68, ease: 'Quad.in', onComplete: () => piece.destroy() });
    }
  }
}

/** A ring that jumps outwards when he blocks something. */
export function parryRing(scene: Phaser.Scene, x: number, y: number): void {
  const key = drawnTexture(scene, 'parry-ring', 150, 150, (pencil) => {
    for (const [radius, dark] of [[66, 1.6], [58, 0.9]]) {
      const points = Array.from({ length: 41 }, (_, i) => ({ x: 75 + Math.cos((i / 40) * Math.PI * 2) * radius, y: 75 + Math.sin((i / 40) * Math.PI * 2) * radius }));
      pencil.stroke(points, { width: 3.4, dark, wobble: 1.6, taper: false });
    }
  });
  const image = scene.add.image(x, y, key).setScale(0.5 / RES);
  scene.tweens.add({ targets: image, scale: 1.35 / RES, duration: 260, ease: 'Cubic.out' });
  scene.tweens.add({ targets: image, alpha: 0, delay: 90, duration: 170, onComplete: () => image.destroy() });
}

/** The lines of his guard drop: it blocked nothing. `key` is the picture of the whole guard. */
export function brokenGuard(scene: Phaser.Scene, x: number, y: number, key: string): void {
  for (const [col, row] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const image = scene.add.image(x, y, key).setScale(1 / RES);
    image.setCrop((col * image.width) / 2, (row * image.height) / 2, image.width / 2, image.height / 2);
    const side = col ? 1 : -1;
    scene.tweens.add({ targets: image, x: x + side * 16, angle: side * 24, duration: 330 });
    scene.tweens.add({ targets: image, y: y + 42, alpha: 0, duration: 330, ease: 'Quad.in', onComplete: () => image.destroy() });
  }
}

/** Something goes off: a big ragged star, then rings and smoke. `reach` is how far it hurts. */
export function blast(scene: Phaser.Scene, x: number, y: number, reach: number): void {
  const key = drawnTexture(scene, 'blast', 260, 260, (pencil) => {
    for (const [size, dark, spikes] of [[122, 1.8, 15], [76, 1.4, 11]] as const) {
      const points = Array.from({ length: spikes * 2 + 1 }, (_, i) => {
        const angle = (i / (spikes * 2)) * Math.PI * 2;
        const far = size * (i % 2 ? 0.62 : i % 4 ? 0.86 : 1);
        return { x: 130 + Math.cos(angle) * far, y: 130 + Math.sin(angle) * far };
      });
      pencil.fillShape(points);
      pencil.stroke(points, { width: 4.2, dark, wobble: 0.7, taper: false });
    }
  });
  const star = scene.add.image(x, y, key).setScale((reach / 122 / RES) * 0.4).setRotation(Math.random() * 6);
  scene.tweens.add({ targets: star, scale: (reach / 122 / RES) * 1.05, duration: 90, ease: 'Cubic.out' });
  scene.tweens.add({ targets: star, alpha: 0, delay: 130, duration: 140, onComplete: () => star.destroy() });
  const puff = drawnTexture(scene, 'puff', 50, 50, (pencil) => {
    const points = Array.from({ length: 60 }, (_, i) => ({ x: 25 + Math.cos(i * 0.62) * (4 + i * 0.27), y: 25 + Math.sin(i * 0.62) * (4 + i * 0.27) }));
    pencil.stroke(points, { width: 2.2, dark: 0.85, wobble: 0.8 });
  });
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + Math.random() * 0.6;
    const image = scene.add.image(x + Math.cos(angle) * reach * 0.4, y + Math.sin(angle) * reach * 0.4, puff).setScale(0.5 / RES).setAlpha(0);
    scene.tweens.add({ targets: image, alpha: 0.9, delay: 90, duration: 40 });
    scene.tweens.add({ targets: image, x: x + Math.cos(angle) * reach * 0.95, y: y + Math.sin(angle) * reach * 0.8 - 26, scale: (0.9 + Math.random() * 0.5) / RES, rotation: 2, delay: 90, duration: 620, ease: 'Cubic.out' });
    scene.tweens.add({ targets: image, alpha: 0, delay: 330, duration: 400, onComplete: () => image.destroy() });
  }
}

/** He is rubbed out: an eraser smear in his shape, and crumbs. */
export function erase(scene: Phaser.Scene, x: number, y: number): void {
  const key = drawnTexture(scene, 'smear', 70, 90, (pencil) => {
    for (let i = 0; i < 9; i++) pencil.stroke([{ x: 12 + (i % 2) * 6, y: 12 + i * 8 }, { x: 56 - (i % 3) * 5, y: 6 + i * 8 }], { width: 9, dark: 0.13, wobble: 2 });
  });
  const image = scene.add.image(x, y, key).setScale(1 / RES);
  scene.tweens.add({ targets: image, alpha: 0, delay: 160, duration: 380, onComplete: () => image.destroy() });
  dust(scene, x, y, 6);
}

/** He is drawn again: pencil lines come together where he is. */
export function redraw(scene: Phaser.Scene, x: number, y: number): void {
  const key = drawnTexture(scene, 'redraw', 110, 110, (pencil) => {
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + 0.13;
      const at = (far: number): Pt => ({ x: 55 + Math.cos(angle) * far * 0.75, y: 55 + Math.sin(angle) * far });
      pencil.stroke([at(34), at(i % 2 ? 45 : 52)], { width: 2.3, dark: 1.4, wobble: 0.3 });
    }
  });
  const image = scene.add.image(x, y, key).setScale(1.25 / RES);
  scene.tweens.add({ targets: image, scale: 0.6 / RES, alpha: 0, duration: 230, ease: 'Quad.in', onComplete: () => image.destroy() });
}

/** Bubbles that go up in the ink. */
export function bubbles(scene: Phaser.Scene, x: number, y: number, count: number): void {
  const key = drawnTexture(scene, 'bubble', 18, 18, (pencil) => pencil.loop(9, 9, 5.5, { width: 1.8, dark: 1.2 }));
  for (let i = 0; i < count; i++) {
    const image = scene.add.image(x + (Math.random() - 0.5) * 22, y - Math.random() * 14, key).setScale((0.5 + Math.random() * 0.6) / RES);
    scene.tweens.add({ targets: image, x: image.x + (Math.random() - 0.5) * 20, y: y - 40 - Math.random() * 40, alpha: 0, duration: 600 + Math.random() * 300, onComplete: () => image.destroy() });
  }
}

/** What a bow, a slingshot or a throw leaves in the air: lines that fly ahead, and a ring that opens. */
export function release(scene: Phaser.Scene, x: number, y: number, way: Pt, size = 1): void {
  const key = drawnTexture(scene, 'release', 90, 80, (pencil) => {
    pencil.stroke(curve([{ x: 26, y: 8 }, { x: 38, y: 24 }, { x: 41, y: 40 }, { x: 38, y: 56 }, { x: 26, y: 72 }], 6), { width: 2.8, dark: 1.6, wobble: 0.3 });
    pencil.stroke(curve([{ x: 15, y: 18 }, { x: 23, y: 29 }, { x: 25, y: 40 }, { x: 23, y: 51 }, { x: 15, y: 62 }], 6), { width: 2, dark: 1.1, wobble: 0.3 });
    for (const [line, from, to] of [[24, 50, 72], [32, 54, 86], [40, 52, 78], [48, 54, 88], [56, 50, 70]]) pencil.stroke([{ x: from, y: line }, { x: to, y: line + (line - 40) * 0.25 }], { width: 2.2, dark: 1.4, wobble: 0.2 });
  });
  const image = scene.add.image(x, y, key).setOrigin(0.3, 0.5).setRotation(Math.atan2(way.y, way.x)).setScale((0.55 * size) / RES);
  scene.tweens.add({ targets: image, x: x + way.x * 26 * size, y: y + way.y * 26 * size, scale: size / RES, duration: 150, ease: 'Cubic.out' });
  scene.tweens.add({ targets: image, alpha: 0, delay: 70, duration: 110, onComplete: () => image.destroy() });
}

/** The page cracks where something heavy lands on it. The cracks close again after a while. */
export function crack(scene: Phaser.Scene, x: number, y: number, size = 1): void {
  const key = drawnTexture(scene, 'crack', 130, 46, (pencil) => {
    const line = { width: 2.6, dark: 1.8, wobble: 0.3 };
    for (const side of [-1, 1]) {
      const at = (far: number, down: number): Pt => ({ x: 65 + side * far, y: 8 + down });
      pencil.stroke([at(3, 0), at(14, 5), at(22, 2), at(36, 9), at(46, 6), at(60, 11)], line);
      pencil.stroke([at(14, 5), at(18, 15), at(29, 20), at(32, 30)], { ...line, width: 2.1 });
      pencil.stroke([at(36, 9), at(43, 19)], { ...line, width: 1.8 });
    }
    pencil.stroke([{ x: 65, y: 7 }, { x: 62, y: 18 }, { x: 69, y: 26 }, { x: 65, y: 40 }], line);
  });
  const image = scene.add.image(x, y - 3, key).setOrigin(0.5, 0.17).setScale((0.3 * size) / RES, size / RES);
  scene.tweens.add({ targets: image, scaleX: size / RES, duration: 70, ease: 'Cubic.out' });
  scene.tweens.add({ targets: image, alpha: 0, delay: 420, duration: 380, onComplete: () => image.destroy() });
}

const BOLT = 120;

/** Lightning from here to there. */
export function bolt(scene: Phaser.Scene, from: Pt, to: Pt): void {
  const kind = Math.floor(Math.random() * 4);
  const key = drawnTexture(scene, `bolt:${kind}`, BOLT, 44, (pencil, _ctx, rnd) => {
    const points = Array.from({ length: 9 }, (_, i) => ({ x: (i / 8) * BOLT, y: 22 + (i % 8 ? (i % 2 ? 1 : -1) * (6 + rnd() * 9) : 0) }));
    pencil.stroke(points, { width: 3, dark: 1.9, wobble: 0.2, taper: false });
    for (const i of [2, 5]) pencil.stroke([points[i], { x: points[i].x + 9, y: points[i].y - 8 }, { x: points[i].x + 14, y: points[i].y - 3 }], { width: 1.8, dark: 1.4, wobble: 0.1 });
  });
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  const image = scene.add.image(from.x, from.y, key).setOrigin(0, 0.5).setRotation(Math.atan2(to.y - from.y, to.x - from.x)).setScale(long / BOLT / RES, 1 / RES);
  scene.tweens.add({ targets: image, scaleY: { from: 1.3 / RES, to: -1 / RES }, duration: 120, ease: 'Stepped', easeParams: [3] });
  scene.tweens.add({ targets: image, alpha: 0, delay: 100, duration: 110, onComplete: () => image.destroy() });
}

/** The dashes that a paper plane leaves behind it, like on a drawing of one. */
export function dash(scene: Phaser.Scene, x: number, y: number, angle: number): void {
  const key = drawnTexture(scene, 'dash', 18, 8, (pencil) => pencil.stroke([{ x: 3, y: 4 }, { x: 15, y: 4 }], { width: 2, dark: 1.2, wobble: 0.3 }));
  const image = scene.add.image(x, y, key).setScale(1 / RES).setRotation(angle);
  scene.tweens.add({ targets: image, alpha: 0, delay: 380, duration: 420, onComplete: () => image.destroy() });
}

/** A faint drawing of him that stays where he was. */
export function afterImage(scene: Phaser.Scene, figure: Phaser.GameObjects.Sprite, x: number, y: number, facing: number, depth: Phaser.GameObjects.GameObject): void {
  const image = scene.add.image(x, y, figure.texture, figure.frame.name).setOrigin(figure.originX, figure.originY).setScale(facing / RES, 1 / RES).setAlpha(0.32);
  scene.children.moveBelow(image, depth);
  scene.tweens.add({ targets: image, alpha: 0, duration: 420, onComplete: () => image.destroy() });
}

/** A lucky hit: a clover jumps up. */
export function cloverUp(scene: Phaser.Scene, x: number, y: number): void {
  const key = drawnTexture(scene, 'clover', 40, 44, (pencil) => drawClover(pencil, 20, 18, 1.6));
  const image = scene.add.image(x, y, key).setScale(0.3 / RES).setAngle(-25);
  scene.tweens.add({ targets: image, scale: 1 / RES, angle: 8, y: y - 34, duration: 220, ease: 'Back.out' });
  scene.tweens.add({ targets: image, alpha: 0, delay: 420, duration: 260, onComplete: () => image.destroy() });
}
