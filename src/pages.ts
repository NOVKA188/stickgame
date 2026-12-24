import type Phaser from 'phaser';
import { PAGE_COLS } from './config';
import { level, WORLD_H } from './level';
import { LEVELS } from './levels';
import { drawCurl, drawPaper, LEVEL_PAPER, PAGE_W } from './paper';
import { drawTerrain } from './terrain';
import { drawnTexture } from './ui';

const keyOf = (index: number | 'duel', page: number) => `page-${index}-${page}`;

export const pageCount = () => level.cols / PAGE_COLS;

/** Paper and platforms never move, so each page is drawn once into a single picture. */
export function pageTexture(scene: Phaser.Scene, page: number): string {
  return drawnTexture(scene, keyOf(level.duel ? 'duel' : level.index, page), PAGE_W, WORLD_H, (pencil, ctx, rnd) => {
    drawPaper(ctx, rnd, { ...LEVEL_PAPER, kind: level.plan.paper });
    drawTerrain(pencil, ctx, page);
    if (page === pageCount() - 1 && level.has(1)) drawCurl(pencil, ctx, LEVELS[level.index + 1].paper);
  });
}

/** The pictures of a whole level take a lot of memory, so only one level keeps them. */
export function forgetOtherPages(scene: Phaser.Scene): void {
  for (const key of scene.textures.getTextureKeys()) {
    if (key.startsWith('page-') && !key.startsWith(keyOf(level.duel ? 'duel' : level.index, 0).slice(0, -1))) scene.textures.remove(key);
  }
}
