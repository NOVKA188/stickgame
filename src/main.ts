import '@fontsource/caveat/latin-600.css';
import Phaser from 'phaser';
import { COLORS, MOVE, RES, VIEW_H, VIEW_W } from './config';
import { mobBook } from './mobs';
import { BootScene } from './scenes/BootScene';
import { EquipScene } from './scenes/EquipScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { MenuScene } from './scenes/MenuScene';
import { TurnScene } from './scenes/TurnScene';
import { sound } from './sound';
import { words } from './words';

// All text is drawn into pictures once, so the handwriting font has to be ready first.
// If it fails to load, the game still starts with the browser's default font.
await document.fonts.load('600 40px Caveat').catch(() => undefined);

// The right mouse button is the parry, so it must not open the browser's menu.
window.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('keydown', (event) => event.code === 'KeyM' && !event.repeat && sound.toggle());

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
  // Later scenes are drawn on top of earlier ones.
  scene: [BootScene, GameScene, HudScene, EquipScene, TurnScene, MenuScene],
});

// Lets you inspect the running game from the browser console while developing.
if (import.meta.env.DEV) Object.assign(window, { game, words, mobBook, sound });
