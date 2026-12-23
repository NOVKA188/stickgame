import Phaser from 'phaser';
import { PAGE_COLS } from '../config';
import { COLS } from '../level';
import { createStickman } from '../stickman';
import { pageTexture } from './GameScene';

/** Draws the slow things before the menu opens, so pressing Play starts right away. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    createStickman(this);
    for (let page = 0; page < COLS / PAGE_COLS; page++) pageTexture(this, page);
    document.getElementById('loading')?.remove();
    this.scene.start('menu');
  }
}
