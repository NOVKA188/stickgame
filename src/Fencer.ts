import type Phaser from 'phaser';
import { DUEL, RES } from './config';
import type { Controls } from './controls';
import { Player } from './Player';
import { HEAD } from './stickman';
import { drawnTexture } from './ui';
import { WordBook } from './words';

/** As many letters as his own health word has. */
const NAME = 'fencer';

/** A stick man with a sword who moves himself. He lunges with every swing, and has learned to fight by himself (see Head.ts). */
export class Fencer extends Player {
  private mask: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    x: number,
    feetY: number,
    controls: Controls,
    fury: number,
  ) {
    super(scene, x, feetY, controls, new WordBook(['sword']));
    this.warns = furious(DUEL.warns, fury);
    this.rests = furious(DUEL.rests, fury);
    this.mask = scene.add.image(0, 0, maskTexture(scene)).setScale(1 / RES);
    this.view.addAt(this.mask, this.view.getIndex(this.figure) + 1);
  }

  /** His name is his health, at the bottom of the screen. */
  protected showHealth(): void {
    this.scene.registry.set('boss', { name: NAME, left: this.health });
  }

  /** It is not him who holds the page. */
  protected jolt(): void {}

  update(delta: number): void {
    super.update(delta);
    const { x, y, angle } = this.headPlace;
    this.mask.setPosition(x, y).setAngle(angle);
  }
}

/** One of his times, when he is this furious. */
export const furious = ([calm, wild]: number[], fury: number): number => calm + (wild - calm) * fury;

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
