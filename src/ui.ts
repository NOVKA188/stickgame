import Phaser from 'phaser';
import { RES } from './config';
import { cursor } from './cursor';
import { Pencil, seeded, tallyWidth, textWidth } from './pencil';
import { words, type Word } from './words';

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
  options: { dark?: number; align?: 'left' | 'center'; crossed?: boolean } = {},
): Phaser.GameObjects.Image {
  const { dark = 0.95, align = 'left', crossed = false } = options;
  const pad = size * 0.45;
  const width = textWidth(text, size);
  const height = size * 1.75;
  const key = drawnTexture(scene, `text:${size}:${dark}:${crossed ? 'x' : ''}:${text}`, width + pad * 2, height, (pencil) => {
    pencil.write(text, pad, size * 1.1, size, { dark });
    if (!crossed) return;
    const line = { width: 2, dark: 1, wobble: 1.5 };
    pencil.stroke([{ x: pad * 0.4, y: size }, { x: width + pad * 1.5, y: size * 0.72 }], line);
    pencil.stroke([{ x: width + pad * 1.4, y: size * 0.95 }, { x: pad * 0.5, y: size * 0.75 }], line);
  });
  return scene.add
    .image(align === 'center' ? x - width / 2 - pad : x - pad, y - size * 1.1, key)
    .setOrigin(0)
    .setScale(1 / RES);
}

/** A word, crossed out if it is broken. */
export function wordImage(
  scene: Phaser.Scene,
  x: number,
  y: number,
  word: Word,
  size: number,
  align: 'left' | 'center' = 'left',
): Phaser.GameObjects.Image {
  return handwriting(scene, x, y, word.text, size, { align, crossed: words.isBroken(word) });
}

/** How often a verb can still be used, as counting marks. */
export function tallyImage(scene: Phaser.Scene, x: number, y: number, count: number, size: number): Phaser.GameObjects.Image {
  const pad = 6;
  const key = drawnTexture(scene, `tally:${size}:${count}`, tallyWidth(count, size) + pad * 2, size + pad * 2, (pencil) =>
    pencil.tally(count, pad, pad + size, size),
  );
  return scene.add.image(x - pad, y - size - pad, key).setOrigin(0).setScale(1 / RES);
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
  pick?: () => void;
  /** Runs when it gets the pencil circle. */
  point?: () => void;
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
    const onMove = () => this.enabled && this.focusOn(this.under());
    const onPress = () => this.enabled && this.list[this.under()]?.choice.pick?.();
    scene.input.keyboard!.on('keydown', onKey);
    cursor.on('move', onMove);
    cursor.on('press', onPress);
    parent.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.input.keyboard?.off('keydown', onKey);
      cursor.off('move', onMove);
      cursor.off('press', onPress);
    });
  }

  /** The choice the drawn cursor is on. The last one is on top. */
  private under(): number {
    const [x, y] = [cursor.x - this.parent.x, cursor.y - this.parent.y];
    let found = -1;
    this.list.forEach(({ choice: c }, i) => {
      if (x >= c.x && x <= c.x + c.width && y >= c.y && y <= c.y + c.height) found = i;
    });
    return found;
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
    // While the game keeps the real cursor, it stands still somewhere.
    zone.on('pointerover', () => this.enabled && !cursor.locked && this.focusOn(index));
    zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.enabled || cursor.locked || pointer.button !== 0) return;
      this.focusOn(index);
      choice.pick?.();
    });
    this.parent.add([ring, zone]);
    this.list.push({ choice, ring });
  }

  focusOn(index: number): void {
    if (index === this.current || !this.list[index]) return;
    this.list[this.current]?.ring.setVisible(false);
    this.current = index;
    const { ring, choice } = this.list[index];
    choice.point?.();
    // Uncover the circle from left to right, as if it is being drawn.
    const drawn = { width: 0 };
    ring.setVisible(true).setCrop(0, 0, 0, ring.height);
    this.scene.tweens.add({
      targets: drawn,
      width: ring.width,
      duration: 170,
      onUpdate: () => ring.active && ring.setCrop(0, 0, drawn.width, ring.height),
    });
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
    else if (event.code === 'Enter' || event.code === 'Space') this.list[this.current]?.choice.pick?.();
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
