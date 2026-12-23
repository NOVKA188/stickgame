import Phaser from 'phaser';
import { RES, VIEW_H, VIEW_W } from '../config';
import { MOB_ORIGIN, mobTexture } from '../mobArt';
import { mobBook, MOBS } from '../mobs';
import { drawPaper } from '../paper';
import { letteringWidth, textWidth, type Pencil } from '../pencil';
import { Choices, drawnTexture, handwriting, useViewCoordinates, wordImage } from '../ui';
import { PHRASE_ORDER, words, WORD_TYPES, WORDS } from '../words';

type Page = 'contents' | 'how' | 'words' | 'mobs';

const LEFT = 104;
/** Middle of the paper to the right of the margin line. */
const MIDDLE = 439;
const ENTRY_SIZE = 44;
/** The line each button of the main menu is written on. */
const entryY = (index: number) => 203 + index * 60;
const FLIP_MS = 380;

/** The Mobs page has a frame for each kind, five in a row. */
const FRAME = { width: 122, height: 104 };
const frameOf = (index: number) => ({ x: LEFT + 2 + (index % 5) * 134, y: 98 + Math.floor(index / 5) * 150 });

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
    if (page === 'mobs') this.mobs();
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
    this.scene.launch('game', {});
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

    // Four columns, one for each type. The word that is pointed at tells what it does.
    let about: Phaser.GameObjects.Image | undefined;
    const tell = (text: string) => {
      about?.destroy();
      about = handwriting(this, MIDDLE, 354, text, 27, { align: 'center' });
      this.page.add(about);
    };
    PHRASE_ORDER.forEach((type, column) => {
      const middle = LEFT + 84 + column * 168;
      WORDS.filter((word) => word.type === type).forEach((word, i) => {
        const y = 174 + i * 40;
        if (!words.isFound(word)) {
          this.page.add(handwriting(this, middle, y, '?', 32, { align: 'center', dark: 0.75 }));
          return;
        }
        // A broken word is crossed out until it is found again.
        this.page.add(wordImage(this, middle, y, word, 32, 'center'));
        const width = textWidth(word.text, 32) + 26;
        this.choices.add({ x: middle - width / 2, y: y - 28, width, height: 38, point: () => tell(word.about) });
      });
    });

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

  /** The ones he has beaten are drawn in their frame. */
  private mobs(): void {
    MOBS.forEach(({ id, name }, i) => {
      const { x, y } = frameOf(i);
      const middle = x + FRAME.width / 2;
      if (mobBook.isBeaten(id)) {
        const picture = this.add.image(middle, y + FRAME.height - 9, mobTexture(this, id, 'walk0', 1.1));
        this.page.add(picture.setOrigin(MOB_ORIGIN.x, MOB_ORIGIN.y).setScale(1 / RES));
        this.page.add(handwriting(this, middle, y + FRAME.height + 26, name, 24, { align: 'center' }));
      } else {
        this.page.add(handwriting(this, middle, y + 78, '?', 70, { align: 'center', dark: 0.75 }));
      }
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
      });
      if (page === 'contents') drawTitle(pencil);
      else pencil.write({ how: 'How to play', words: 'Collected words', mobs: 'Mobs' }[page], LEFT, 74, 48);
      if (page === 'how') drawHowTo(pencil);
      if (page === 'words') drawWordTypes(pencil);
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
    [['Space'], 'jump, also off walls'],
    [['left mouse'], 'use your noun'],
    [['right mouse'], 'parry'],
    [['W', 'S'], 'hold to aim up or down'],
    [['Shift'], 'use your verb, or dive'],
    [['S', 'Space'], 'drop through a ruler'],
    [['B'], 'open your words'],
    [['R'], 'start again'],
    [['Esc'], 'back to this menu'],
  ];
  keys.forEach(([caps, text], i) => {
    const y = 114 + i * 30;
    let x = LEFT;
    for (const cap of caps) {
      if (cap.endsWith('mouse')) {
        drawMouse(pencil, x + 13, y - 9, cap.startsWith('left') ? -1 : 1);
        continue;
      }
      const width = cap.length === 1 ? 26 : cap.length * 9 + 16;
      pencil.box(x, y - 17, width, 21, { width: 1.6, dark: 0.9, wobble: 0.4 });
      pencil.write(cap, x + width / 2, y, 21, { align: 'center' });
      x += width + 7;
    }
    pencil.write(text, Math.max(LEFT + 84, x + 6), y, 25);
  });

  const x = 456;
  WORD_TYPES.forEach(({ type, about }, i) => {
    const y = 114 + i * 30;
    pencil.write(type, x, y, 26);
    pencil.sketchLine({ x, y: y + 4 }, { x: x + textWidth(type, 26), y: y + 4 }, { width: 1.6, dark: 0.7 });
    pencil.write(about, x + 94, y, 26);
  });
  const example = (y: number, before: string, after: string) => {
    const end = x + textWidth(before, 29);
    pencil.write(before, x, y, 29);
    pencil.arrow([{ x: end + 12, y: y - 8 }, { x: end + 42, y: y - 8 }], { width: 2 });
    pencil.write(after, end + 56, y, 29);
  };
  example(237, 'sword', 'BIG sword');
  example(267, 'slide', 'slide quickly');

  const tips = ['A verb breaks when its marks run out.', 'Strike down in the air to bounce.', 'Jump out of a slide to fly far.', 'Parry in the air to get thrown.', 'Walk off the last page to turn it.'];
  tips.forEach((tip, i) => pencil.write(tip, x, 300 + i * 28.5, 25));
}

/** A computer mouse with one button shaded. */
function drawMouse(pencil: Pencil, x: number, y: number, button: -1 | 1): void {
  const line = { width: 1.6, dark: 1, wobble: 0.3 };
  for (let i = 0; i < 3; i++) {
    pencil.stroke([{ x: x + button * (2 + i * 2.2), y: y - 9 + i }, { x: x + button * (2 + i * 2.2), y: y - 2 }], { width: 2.4, dark: 1.4, wobble: 0 });
  }
  pencil.circleAround(x - 9, y - 12, 18, 25, line);
  pencil.stroke([{ x: x - 8, y: y - 1 }, { x: x + 8, y: y - 1 }], line);
  pencil.stroke([{ x, y: y - 11 }, { x, y: y - 1 }], line);
}

function drawWordTypes(pencil: Pencil): void {
  PHRASE_ORDER.forEach((type, column) => {
    const middle = LEFT + 84 + column * 168;
    const { plural } = WORD_TYPES.find((t) => t.type === type)!;
    pencil.write(plural, middle, 124, 26, { align: 'center', dark: 0.75 });
    const half = textWidth(plural, 26) / 2 + 6;
    pencil.sketchLine({ x: middle - half, y: 130 }, { x: middle + half, y: 130 }, { width: 1.8, dark: 0.7 });
  });
}

function drawMobs(pencil: Pencil): void {
  MOBS.forEach((_, i) => {
    const { x, y } = frameOf(i);
    pencil.box(x, y, FRAME.width, FRAME.height, { width: 2.2, dark: 0.9 });
  });
}
