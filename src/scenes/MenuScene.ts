import Phaser from 'phaser';
import { RES, VIEW_H, VIEW_W } from '../config';
import { drawPaper } from '../paper';
import { letteringWidth, textWidth, type Pencil } from '../pencil';
import { Choices, drawnTexture, handwriting, useViewCoordinates, wordImage } from '../ui';
import { colorOf, words, WORD_TYPES, WORDS, type WordType } from '../words';

type Page = 'contents' | 'how' | 'words' | 'mobs';

const LEFT = 104;
/** Middle of the paper to the right of the margin line. */
const MIDDLE = 439;
const ENTRY_SIZE = 44;
/** The line each button of the main menu is written on. */
const entryY = (index: number) => 203 + index * 60;
const FLIP_MS = 380;

/** The main menu: the first pages of the notebook. Every button turns a page. */
export class MenuScene extends Phaser.Scene {
  private page!: Phaser.GameObjects.Container;
  private choices!: Choices;
  private showing: Page = 'contents';
  private flipping = false;

  constructor() {
    super('menu');
  }

  /** `overGame` turns the menu page over the running game, then closes the game. */
  create({ overGame = false }: { overGame?: boolean }): void {
    useViewCoordinates(this);
    this.flipping = false;
    this.open('contents');
    if (overGame) {
      this.flip(this.page, 'in', () => {
        this.scene.stop('hud');
        this.scene.stop('game');
      });
    }
    this.input.keyboard!.on('keydown-ESC', () => this.showing !== 'contents' && this.turnTo('contents'));
  }

  private open(page: Page): void {
    this.showing = page;
    this.page = this.add.container(0, 0);
    this.page.add(this.add.image(0, 0, this.background(page)).setOrigin(0).setScale(1 / RES));
    this.choices = new Choices(this, this.page);
    if (page === 'contents') this.contents();
    else this.backButton();
    if (page === 'words') this.collectedWords();
  }

  private turnTo(page: Page): void {
    if (this.flipping) return;
    const old = this.page;
    this.choices.enabled = false;
    this.open(page);
    if (page === 'contents') {
      this.flip(this.page, 'in', () => old.destroy());
    } else {
      this.children.bringToTop(old);
      this.flip(old, 'out', () => old.destroy());
    }
  }

  private play(): void {
    if (this.flipping) return;
    this.choices.enabled = false;
    this.scene.launch('game');
    this.flip(this.page, 'out', () => this.scene.stop());
  }

  /** Turns a page around the binding on the left. */
  private flip(page: Phaser.GameObjects.Container, direction: 'in' | 'out', done: () => void): void {
    this.flipping = true;
    page.setScale(direction === 'in' ? 0 : 1, 1);
    this.tweens.add({
      targets: page,
      scaleX: direction === 'in' ? 1 : 0,
      duration: FLIP_MS,
      ease: direction === 'in' ? 'Cubic.out' : 'Cubic.in',
      onComplete: () => {
        this.flipping = false;
        done();
      },
    });
  }

  private contents(): void {
    const entries: [string, () => void][] = [
      ['Play', () => this.play()],
      ['How to play', () => this.turnTo('how')],
      ['Collected words', () => this.turnTo('words')],
      ['Mobs', () => this.turnTo('mobs')],
    ];
    entries.forEach(([text, pick], i) => {
      this.page.add(handwriting(this, MIDDLE, entryY(i), text, ENTRY_SIZE, { align: 'center' }));
      const width = textWidth(text, ENTRY_SIZE) + 56;
      this.choices.add({ x: MIDDLE - width / 2, y: entryY(i) - 38, width, height: 52, pick });
    });
    this.choices.focusOn(0);
  }

  private backButton(): void {
    this.page.add(handwriting(this, LEFT, 414, '< back', 28));
    this.choices.add({ x: LEFT - 12, y: 387, width: 92, height: 38, pick: () => this.turnTo('contents') });
    this.choices.focusOn(0);
  }

  private collectedWords(): void {
    const total = WORDS.length;
    const found = WORDS.filter((word) => words.isFound(word)).length;
    this.page.add(handwriting(this, 560, 74, `${found} of ${total} found`, 28, { dark: 0.8 }));

    let row = 0;
    for (const { type } of WORD_TYPES) {
      for (const word of WORDS.filter((w) => w.type === type)) {
        const y = 144 + row * 60;
        const known = words.isFound(word);
        this.page.add(handwriting(this, LEFT, y, type, 22, { dark: 0.75 }));
        if (known) this.page.add([wordImage(this, 210, y, word, 34), handwriting(this, 340, y, word.about, 26)]);
        else this.page.add(handwriting(this, 210, y, '?  ?  ?', 34, { dark: 0.7 }));
        row++;
      }
    }

    if (found === 0) return;
    // Erasing asks once more before it does anything.
    let sure = false;
    let label = handwriting(this, 600, 414, 'erase all words', 24, { dark: 0.8 });
    this.page.add(label);
    this.choices.add({
      x: 588,
      y: 390,
      width: 150,
      height: 34,
      pick: () => {
        if (sure) {
          words.eraseAll();
          this.page.destroy();
          this.open('words');
          return;
        }
        sure = true;
        label.destroy();
        label = handwriting(this, 600, 414, 'sure? click again', 24);
        this.page.add(label);
      },
    });
  }

  private background(page: Page): string {
    return drawnTexture(this, `menu-${page}`, VIEW_W, VIEW_H, (pencil, ctx, rnd) => {
      drawPaper(ctx, rnd, {
        width: VIEW_W,
        height: VIEW_H,
        lineGap: 30,
        firstLine: 90,
        marginX: 78,
        holes: { x: 40, ys: [80, VIEW_H / 2, VIEW_H - 80], radius: 10 },
      });
      if (page === 'contents') drawTitle(pencil);
      else pencil.write({ how: 'How to play', words: 'Collected words', mobs: 'Mobs' }[page], LEFT, 74, 48);
      if (page === 'how') drawHowTo(pencil);
      if (page === 'mobs') drawMobs(pencil);
    });
  }
}

function drawTitle(pencil: Pencil): void {
  const [text, height, gap] = ['STICKGAME', 84, 15] as const;
  const width = letteringWidth(text, height, gap);
  const x = MIDDLE - width / 2;
  pencil.lettering(text, x, 32, height, gap);
  pencil.sketchLine({ x: x - 6, y: 135 }, { x: x + width + 6, y: 132 }, { width: 2.4, dark: 1 });
}

function drawHowTo(pencil: Pencil): void {
  const keys: [string[], string][] = [
    [['A', 'D'], 'run (or arrow keys)'],
    [['Space'], 'jump, hold to go higher'],
    [['S'], 'drop through a ruler'],
    [['Click'], 'use your noun (left button)'],
    [['Shift'], 'use your verb'],
    [['B'], 'open your words'],
    [['R'], 'back to the start'],
    [['Esc'], 'back to this menu'],
  ];
  keys.forEach(([caps, text], i) => {
    const y = 114 + i * 30;
    let x = LEFT;
    for (const cap of caps) {
      const width = cap.length === 1 ? 26 : cap.length * 9 + 16;
      pencil.box(x, y - 17, width, 21, { width: 1.6, dark: 0.9, wobble: 0.4 });
      pencil.write(cap, x + width / 2, y, 21, { align: 'center' });
      x += width + 7;
    }
    pencil.write(text, LEFT + 78, y, 26);
  });

  const x = 446;
  pencil.write('Find words, then put them together:', x, 114, 26);
  WORD_TYPES.forEach(({ type, color, about }, i) => {
    const y = 144 + i * 30;
    pencil.mark(type, x, y, 25, color);
    pencil.write(about, x + 92, y, 25);
  });
  const example = (y: number, before: [string, WordType], after: [string, WordType][]) => {
    let at = pencil.mark(before[0], x, y, 36, colorOf(before[1]));
    pencil.arrow([{ x: at + 8, y: y - 10 }, { x: at + 40, y: y - 10 }], { width: 2 });
    at += 58;
    for (const [text, type] of after) at = pencil.mark(text, at, y, 36, colorOf(type)) + 14;
  };
  example(294, ['sword', 'noun'], [['BIG', 'adjective'], ['sword', 'noun']]);
  example(354, ['slide', 'verb'], [['slide', 'verb'], ['quickly', 'adverb']]);
}

/** There are no mobs in the game yet, so this page only has empty frames. */
function drawMobs(pencil: Pencil): void {
  pencil.write('No mobs yet. The ones you meet will be drawn here.', LEFT, 114, 28);
  for (let i = 0; i < 3; i++) {
    const x = LEFT + 10 + i * 214;
    pencil.box(x, 142, 184, 190, { width: 2.2, dark: 0.9 });
    pencil.write('?', x + 92, 268, 100, { align: 'center', dark: 0.75 });
    pencil.sketchLine({ x: x + 24, y: 360 }, { x: x + 160, y: 360 }, { width: 1.6, dark: 0.6 });
  }
}
