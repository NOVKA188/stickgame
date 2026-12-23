import Phaser from 'phaser';
import { RES, VIEW_H, VIEW_W } from './config';
import type { Pt } from './pencil';
import { drawnTexture } from './ui';

/** How long after the browser let the mouse go it is clear why it did. */
const DECIDE_MS = 60;

/**
 * Keeps the mouse inside the game while he plays, so a click never lands next to it. Only Esc lets it out.
 * The browser hides the real cursor then, so menus on top of the game draw their own, at `x` and `y`.
 * What he throws and shoots flies to it too.
 *
 * Emits 'escape' when Esc let it out, 'away' when he went to another window,
 * and 'move' and 'press' for the drawn cursor.
 */
class Cursor extends Phaser.Events.EventEmitter {
  /** In the 800 x 450 coordinates of the menus. */
  x = VIEW_W / 2;
  y = VIEW_H / 2;
  private canvas?: HTMLCanvasElement;
  /** The game wants to keep it. */
  private wanted = false;

  /** Runs once, when the game has its canvas. */
  use(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    document.addEventListener('pointerlockchange', () => {
      if (this.locked || !this.wanted) return;
      setTimeout(() => {
        // Perhaps the key Esc already did what it does, or he clicked again.
        if (this.wanted && !this.locked) this.emit(document.hasFocus() && !document.hidden ? 'escape' : 'away');
      }, DECIDE_MS);
    });
    document.addEventListener('mousemove', (event) => {
      const { left, top, width } = canvas.getBoundingClientRect();
      const scale = VIEW_W / width;
      const { locked } = this;
      // Out of the game it is where the real one is.
      this.x = Phaser.Math.Clamp(locked ? this.x + event.movementX * scale : (event.clientX - left) * scale, 0, VIEW_W);
      this.y = Phaser.Math.Clamp(locked ? this.y + event.movementY * scale : (event.clientY - top) * scale, 0, VIEW_H);
      if (locked) this.emit('move');
    });
    document.addEventListener('mousedown', (event) => this.locked && event.button === 0 && this.emit('press'));
  }

  get locked(): boolean {
    return this.canvas !== undefined && document.pointerLockElement === this.canvas;
  }

  /** The spot in the level that it points at. */
  inWorld({ worldView }: Phaser.Cameras.Scene2D.Camera): Pt {
    return { x: worldView.x + this.x, y: worldView.y + this.y };
  }

  /** Browsers only allow this right after a click or a key. If they refuse, the next click in the game asks again. */
  lock(): void {
    this.wanted = true;
    if (this.locked || !this.canvas?.requestPointerLock) return;
    try {
      // Older browsers answer with nothing instead of a promise.
      const answer = this.canvas.requestPointerLock() as Promise<void> | undefined;
      answer?.catch(() => undefined);
    } catch {
      // Not allowed here: he plays with a free cursor.
    }
  }

  free(): void {
    this.wanted = false;
    if (this.locked) document.exitPointerLock();
  }
}

export const cursor = new Cursor();

/** The drawn cursor, on top of a menu. Nobody sees it while the real one is there. */
export function drawCursor(scene: Phaser.Scene): void {
  const image = scene.add.image(cursor.x, cursor.y, pencilTexture(scene)).setOrigin(4 / 34, 4 / 34).setScale(1 / RES).setDepth(10);
  const show = () => image.setPosition(cursor.x, cursor.y).setVisible(cursor.locked);
  show();
  scene.events.on(Phaser.Scenes.Events.UPDATE, show);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, show));
}

/** Where he aims, while he plays. */
export function crosshairTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'crosshair', 34, 34, (pencil) => {
    pencil.circleAround(9, 9, 16, 16, { width: 1.7, dark: 1.3, wobble: 0.4 });
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      pencil.stroke([{ x: 17 + x * 5, y: 17 + y * 5 }, { x: 17 + x * 14, y: 17 + y * 14 }], { width: 1.9, dark: 1.5, wobble: 0.2, taper: false });
    }
  });
}

/** A short pencil. Its point is at 4,4. */
function pencilTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'cursor', 34, 34, (pencil, ctx) => {
    ctx.translate(4, 4);
    ctx.rotate(Math.PI / 4);
    const line = { width: 2, dark: 1.6, wobble: 0.1, taper: false };
    const outline = [{ x: 0, y: 0 }, { x: 10, y: -5 }, { x: 34, y: -5 }, { x: 34, y: 5 }, { x: 10, y: 5 }];
    pencil.fillShape(outline);
    outline.forEach((point, i) => pencil.stroke([point, outline[(i + 1) % outline.length]], line));
    pencil.stroke([{ x: 10, y: -5 }, { x: 10, y: 5 }], { ...line, width: 1.6 });
    pencil.stroke([{ x: 11, y: 0 }, { x: 33, y: 0 }], { ...line, width: 1.4, dark: 1 });
    for (const y of [-1, 0, 1]) pencil.stroke([{ x: 0, y: 0 }, { x: 4, y }], { ...line, width: 2.4 });
  });
}
