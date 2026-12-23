import '@fontsource/caveat/latin-600.css';
import Phaser from 'phaser';
import { COLORS, MOVE, RES, VIEW_H, VIEW_W } from './config';
import { GameScene } from './GameScene';

// The notes are drawn into the paper once, so the handwriting font has to be ready first.
// If it fails to load, the game still starts with the browser's default font.
await document.fonts.load('600 40px Caveat').catch(() => undefined);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_W * RES,
  height: VIEW_H * RES,
  backgroundColor: COLORS.paper,
  banner: false,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: MOVE.gravity },
      // Add ?debug to the address to see the collision boxes.
      debug: new URLSearchParams(location.search).has('debug'),
    },
  },
  scene: GameScene,
});

// Lets you inspect the running game from the browser console while developing.
if (import.meta.env.DEV) Object.assign(window, { game });
