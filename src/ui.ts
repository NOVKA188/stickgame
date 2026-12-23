import Phaser from 'phaser';
import { RES } from './config';
import { Pencil, seeded, textWidth } from './pencil';
import { colorOf, type Word } from './words';

/** Makes a menu scene use the same 800 x 450 coordinates on every screen. */
export function useViewCoordinates(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(RES);
}

/** Draws something once and remembers it under `key`. Returns the key. */
export function drawnTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (pencil: Pencil, ctx: CanvasRenderingContext2D, rnd: () => number) => void,
): string {
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, Math.ceil(width * RES), Math.ceil(height * RES))!;
    const rnd = seeded([...key].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) | 0, 7));
    texture.context.scale(RES, RES);
    draw(new Pencil(texture.context, rnd), texture.context, rnd);
    texture.refresh();
  }
  return key;
}

/** Handwriting as an image. x is the left edge (or the middle), y the line it stands on. */
export function handwriting(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  options: { highlight?: string; dark?: number; align?: 'left' | 'center' } = {},
): Phaser.GameObjects.Image {
  const { highlight, dark = 0.95, align = 'left' } = options;
  const pad = size * 0.45;
  const width = textWidth(text, size);
  const height = size * 1.75;
  const key = drawnTexture(scene, `text:${size}:${dark}:${highlight ?? ''}:${text}`, width + pad * 2, height, (pencil) => {
    if (highlight) pencil.highlight(pad * 0.45, size * 0.28, width + pad * 1.1, size * 1.05, highlight);
    pencil.write(text, pad, size * 1.1, size, { dark });
  });
  return scene.add
    .image(align === 'center' ? x - width / 2 - pad : x - pad, y - size * 1.1, key)
    .setOrigin(0)
    .setScale(1 / RES);
}

/** A word with the highlighter color of its type. */
export function wordImage(
  scene: Phaser.Scene,
  x: number,
  y: number,
  word: Word,
  size: number,
  align: 'left' | 'center' = 'left',
): Phaser.GameObjects.Image {
  return handwriting(scene, x, y, word.text, size, { highlight: colorOf(word.type), align });
}

/** A cut-out piece of paper, so text on top of the game stays readable. */
export function paperSlip(scene: Phaser.Scene, x: number, y: number, width: number, height: number): Phaser.GameObjects.Image {
  const w = Math.round(width);
  const pad = 8;
  const key = drawnTexture(scene, `slip:${w}x${height}`, w + pad * 2, height + pad * 2, (pencil, ctx) => {
    ctx.save();
    ctx.shadowColor = 'rgba(40,30,15,0.35)';
    ctx.shadowBlur = 4 * RES;
    ctx.shadowOffsetY = 1.5 * RES;
    pencil.fillPaper(pad, pad, w, height);
    ctx.restore();
    pencil.box(pad, pad, w, height, { width: 1.6, dark: 0.9, wobble: 0.6 });
  });
  return scene.add.image(x - pad, y - pad, key).setOrigin(0).setScale(1 / RES);
}

export interface Choice {
  x: number;
  y: number;
  width: number;
  height: number;
  pick: () => void;
  /** Called when the mouse or keyboard lands on this choice. */
  focus?: () => void;
}

/** Things you can click. The one you point at, with mouse or arrow keys, gets a pencil circle. */
export class Choices {
  enabled = true;
  private list: { choice: Choice; ring: Phaser.GameObjects.Image }[] = [];
  private current = -1;

  constructor(
    private scene: Phaser.Scene,
    private parent: Phaser.GameObjects.Container,
  ) {
    const onKey = (event: KeyboardEvent) => this.onKey(event);
    scene.input.keyboard!.on('keydown', onKey);
    parent.once(Phaser.GameObjects.Events.DESTROY, () => scene.input.keyboard?.off('keydown', onKey));
  }

  add(choice: Choice): void {
    const { x, y, width, height } = choice;
    const pad = 8;
    const key = drawnTexture(this.scene, `ring:${Math.round(width)}x${Math.round(height)}`, width + pad * 2, height + pad * 2, (pencil) =>
      pencil.circleAround(pad, pad, width, height),
    );
    const ring = this.scene.add.image(x - pad, y - pad, key).setOrigin(0).setScale(1 / RES).setVisible(false);
    const zone = this.scene.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
    const index = this.list.length;
    zone.on('pointerover', () => this.enabled && this.focusOn(index));
    zone.on('pointerdown', () => {
      if (!this.enabled) return;
      this.focusOn(index);
      choice.pick();
    });
    this.parent.add([ring, zone]);
    this.list.push({ choice, ring });
  }

  focusOn(index: number): void {
    if (index === this.current || !this.list[index]) return;
    this.list[this.current]?.ring.setVisible(false);
    this.current = index;
    const { ring, choice } = this.list[index];
    // Uncover the circle from left to right, as if it is being drawn.
    const drawn = { width: 0 };
    ring.setVisible(true).setCrop(0, 0, 0, ring.height);
    this.scene.tweens.add({
      targets: drawn,
      width: ring.width,
      duration: 170,
      onUpdate: () => ring.active && ring.setCrop(0, 0, drawn.width, ring.height),
    });
    choice.focus?.();
  }

  private onKey(event: KeyboardEvent): void {
    if (!this.enabled || event.repeat) return;
    const [dx, dy] = {
      ArrowUp: [0, -1], KeyW: [0, -1],
      ArrowDown: [0, 1], KeyS: [0, 1],
      ArrowLeft: [-1, 0], KeyA: [-1, 0],
      ArrowRight: [1, 0], KeyD: [1, 0],
    }[event.code] ?? [0, 0];
    if (dx || dy) this.move(dx, dy);
    else if (event.code === 'Enter' || event.code === 'Space') this.list[this.current]?.choice.pick();
  }

  /** Goes to the nearest choice in that direction. */
  private move(dx: number, dy: number): void {
    if (this.current < 0) return this.focusOn(0);
    const middle = (c: Choice) => ({ x: c.x + c.width / 2, y: c.y + c.height / 2 });
    const from = middle(this.list[this.current].choice);
    let best = -1;
    let bestScore = Infinity;
    this.list.forEach(({ choice }, i) => {
      const to = middle(choice);
      const ahead = (to.x - from.x) * dx + (to.y - from.y) * dy;
      const aside = Math.abs((to.x - from.x) * dy) + Math.abs((to.y - from.y) * dx);
      const score = ahead + aside * 2;
      if (i !== this.current && ahead > 4 && score < bestScore) {
        best = i;
        bestScore = score;
      }
    });
    if (best >= 0) this.focusOn(best);
  }
}
