import Phaser from 'phaser';
import { cursor } from '../cursor';
import { mobTexture, MOB_POSES } from '../mobArt';
import { isBoss, MOBS } from '../mobs';
import { pageCount, pageTexture } from '../pages';
import { createStickman } from '../stickman';

/** Draws the slow things before the menu opens, so pressing Play starts right away. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    cursor.use(this.game.canvas);
    createStickman(this);
    for (let page = 0; page < pageCount(); page++) pageTexture(this, page);
    for (const { id } of MOBS) for (const pose of MOB_POSES) if (!isBoss(id)) mobTexture(this, id, pose);
    document.getElementById('loading')?.remove();
    this.scene.start('menu');
  }
}
