import type Phaser from 'phaser';
import { DUEL, RES } from './config';
import { Head } from './Head';
import { Player } from './Player';
import { HEAD } from './stickman';
import { drawnTexture } from './ui';
import { WordBook } from './words';

/** As many letters as his own health word has. */
const NAME = 'fencer';

/** A stick man with a sword who moves himself. He can do exactly what the player can do, and has learned to fight by himself (see Head.ts). */
export class Fencer extends Player {
  private mask: Phaser.GameObjects.Image;
  protected warns = DUEL.warns;

  constructor(
    scene: Phaser.Scene,
    x: number,
    feetY: number,
    private head = new Head(),
  ) {
    super(scene, x, feetY, head, new WordBook(['sword']));
    this.mask = scene.add.image(0, 0, maskTexture(scene)).setScale(1 / RES);
    this.view.addAt(this.mask, this.view.getIndex(this.figure) + 1);
  }

  protected step(dt: number): void {
    this.head.think(this);
    super.step(dt);
  }

  /** His name is his health, at the bottom of the screen. */
  protected showHealth(): void {
    this.scene.registry.set('boss', { name: NAME, left: this.health });
  }

  update(delta: number): void {
    super.update(delta);
    const { x, y, angle } = this.headPlace;
    this.mask.setPosition(x, y).setAngle(angle);
  }
}

/** The mesh in front of his face. */
function maskTexture(scene: Phaser.Scene): string {
  const side = HEAD * 2 + 14;
  return drawnTexture(scene, 'mask', side, side, (pencil) => {
    const middle = side / 2;
    const r = HEAD - 1;
    for (let d = -r + 3; d <= r - 2; d += 3.6) {
      const half = Math.sqrt(r * r - d * d);
      // Two sets of lines that cross.
      for (const way of [1, -1]) {
        const [ux, uy] = [Math.SQRT1_2, Math.SQRT1_2 * way];
        const at = (t: number) => ({ x: middle + ux * t - uy * d, y: middle + uy * t + ux * d });
        pencil.stroke([at(-half), at(half)], { width: 1.5, dark: 1.5, wobble: 0.15, taper: false });
      }
    }
    pencil.loop(middle, middle, HEAD + 0.6, { width: 2.4, dark: 2 });
  });
}
