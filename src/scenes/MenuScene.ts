import Phaser from 'phaser';
import { MAX_WORDS, RES, VIEW_H, VIEW_W } from '../config';
import { cursor } from '../cursor';
import type { Film } from '../film';
import { films } from '../films';
import { level } from '../level';
import { MOB_ORIGIN, mobTexture } from '../mobArt';
import { mobBook, MOBS } from '../mobs';
import { drawPaper } from '../paper';
import { letteringWidth, textWidth, type Pencil } from '../pencil';
import { sound } from '../sound';
import { Choices, drawnTexture, handwriting, useViewCoordinates, wordImage } from '../ui';
import { PHRASE_ORDER, words, WORD_TYPES, WORDS } from '../words';

type Page = 'contents' | 'duel' | 'films' | 'how' | 'words' | 'mobs';

const LEFT = 104;
/** Middle of the paper to the right of the margin line. */
const MIDDLE = 439;
const ENTRY_SIZE = 44;
/** The line each button of the main menu is written on. */
const entryY = (index: number) => 191 + index * 52;
const FLIP_MS = 380;

/** The Duel page: his nouns, two columns with so many below each other. */
const NOUNS_EACH = 7;

/** The Recorded duels page: so many lines, and where each part of a line begins. */
const FILMS = { lines: 9, y: 118, line: 30, size: 28, date: LEFT, noun: 306, result: 482, time: 588, letters: 684, right: 740 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The Mobs page has a frame for each kind, seven in a row. */
const FRAME = { width: 90, height: 102 };
const frameOf = (index: number) => ({ x: LEFT - 6 + (index % 7) * 98, y: 98 + Math.floor(index / 7) * 150 });

/** The Collected words page: so many words fit below each other. A type with more gets another column. */
const LIST = { words: 7, size: 29, right: 782 };
/** Every column is as wide as its longest word. What is left of the page goes between the types, and a third as much between the columns of one. */
const wordColumns = () => {
  const types = PHRASE_ORDER.map((type) => {
    const all = WORDS.filter((word) => word.type === type);
    const count = Math.ceil(all.length / LIST.words);
    const widths = Array.from({ length: count }, (_, i) => Math.max(...all.slice(i * LIST.words, (i + 1) * LIST.words).map(({ text }) => textWidth(text, LIST.size))));
    return { type, all, widths };
  });
  const thirds = types.reduce((sum, { widths }) => sum + widths.length - 1, (types.length - 1) * 3);
  const third = (LIST.right - LEFT - types.flatMap(({ widths }) => widths).reduce((sum, width) => sum + width, 0)) / thirds;
  let left = LEFT;
  return types.map(({ type, all, widths }) => {
    const from = left;
    const middles = widths.map((width) => {
      const middle = left + width / 2;
      left += width + third;
      return middle;
    });
    const middle = (from + left - third) / 2;
    left += third * 2;
    return { type, all, middles, middle };
  });
};

/** The main menu: the first pages of the notebook. Every button turns a page. */
export class MenuScene extends Phaser.Scene {
  private page!: Phaser.GameObjects.Container;
  private choices!: Choices;
  private showing: Page = 'contents';
  private flipping = false;
  /** Which of the recorded duels are on the page. */
  private sheet = 0;

  constructor() {
    super('menu');
  }

  /** `overGame` turns the menu page over what is on the screen, then closes that. */
  create({ overGame = false, page = 'contents' }: { overGame?: boolean; page?: Page }): void {
    useViewCoordinates(this);
    this.flipping = false;
    cursor.free();
    if (page === 'contents') this.sheet = 0;
    this.open(page);
    if (overGame) {
      this.flip(this.page, 'in', () => {
        for (const scene of ['hud', 'game', 'turn']) this.scene.stop(scene);
        // After a duel he has his own words again.
        level.duel = false;
        words.giveBack();
      });
    }
    this.input.keyboard!.on('keydown-ESC', () => this.showing !== 'contents' && this.turnTo(this.before));
  }

  private open(page: Page): void {
    this.showing = page;
    this.page = this.add.container(0, 0);
    this.page.add(this.add.image(0, 0, this.background(page)).setOrigin(0).setScale(1 / RES));
    this.choices = new Choices(this, this.page);
    if (page === 'contents') this.contents();
    else this.backButton();
    if (page === 'duel') this.duel();
    if (page === 'films') void this.films();
    if (page === 'words') this.collectedWords();
    if (page === 'mobs') this.mobs();
  }

  /** The page that Esc goes back to. */
  private get before(): Page {
    return this.showing === 'films' ? 'duel' : 'contents';
  }

  private turnTo(page: Page): void {
    if (this.flipping) return;
    const old = this.page;
    const back = page === this.before;
    this.choices.enabled = false;
    this.open(page);
    if (back) {
      this.flip(this.page, 'in', () => old.destroy());
    } else {
      this.children.bringToTop(old);
      this.flip(old, 'out', () => old.destroy());
    }
  }

  private play(film?: Film): void {
    if (this.flipping) return;
    this.choices.enabled = false;
    if (!film) cursor.lock();
    this.scene.launch('game', { film });
    this.flip(this.page, 'out', () => this.scene.stop());
  }

  /** Turns a page around the binding on the left. */
  private flip(page: Phaser.GameObjects.Container, direction: 'in' | 'out', done: () => void): void {
    this.flipping = true;
    sound.play('page');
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
      ['Duel', () => this.turnTo('duel')],
      ['How to play', () => this.turnTo('how')],
      ['Collected words', () => this.turnTo('words')],
      ['Mobs', () => this.turnTo('mobs')],
    ];
    entries.forEach(([text, pick], i) => {
      this.page.add(handwriting(this, MIDDLE, entryY(i), text, ENTRY_SIZE, { align: 'center' }));
      const width = textWidth(text, ENTRY_SIZE) + 56;
      this.choices.add({ x: MIDDLE - width / 2, y: entryY(i) - 37, width, height: 50, pick });
    });
    // A loudspeaker in the corner, silent or not.
    const speaker = this.add.image(752, 402, speakerTexture(this, sound.on)).setScale(1 / RES);
    this.page.add(speaker);
    this.choices.add({ x: 728, y: 380, width: 48, height: 44, pick: () => sound.toggle() });
    // M changes it too.
    const show = () => speaker.active && speaker.setTexture(speakerTexture(this, sound.on));
    this.events.on('update', show);
    speaker.once('destroy', () => this.events.off('update', show));
    this.choices.focusOn(0);
  }

  private backButton(): void {
    this.page.add(handwriting(this, LEFT, 414, '< back', 28));
    this.choices.add({ x: LEFT - 12, y: 387, width: 92, height: 38, pick: () => this.turnTo(this.before) });
    this.choices.focusOn(0);
  }

  /** Every noun he has ever had, and always the sword. The one he picks is his for the duel. */
  private duel(): void {
    const nouns = WORDS.filter(({ type }) => type === 'noun');
    nouns.forEach((word, i) => {
      const x = MIDDLE + (i < NOUNS_EACH ? -1 : 1) * 130;
      const y = 134 + (i % NOUNS_EACH) * 38;
      if (word.id !== 'sword' && !words.isKnown(word)) {
        this.page.add(handwriting(this, x, y, '?', 34, { align: 'center', dark: 0.75 }));
        return;
      }
      this.page.add(handwriting(this, x, y, word.text, 34, { align: 'center' }));
      const width = textWidth(word.text, 34) + 44;
      const pick = () => {
        if (this.flipping) return;
        words.lend([word.id]);
        level.duel = true;
        this.play();
      };
      this.choices.add({ x: x - width / 2, y: y - 28, width, height: 37, pick });
    });
    this.corner('recorded duels', () => this.turnTo('films'));
  }

  /** A button at the bottom right. */
  private corner(text: string, pick: () => void): void {
    const width = textWidth(text, 28);
    this.page.add(handwriting(this, FILMS.right - width, 414, text, 28));
    this.choices.add({ x: FILMS.right - width - 12, y: 387, width: width + 24, height: 38, pick });
  }

  /** Every duel he has fought, the newest first. The one he picks is shown again. */
  private async films(): Promise<void> {
    const { page, choices } = this;
    const all = await films.list();
    // Perhaps he has already turned the page.
    if (this.page !== page || !page.active || all.length === 0) return;
    const { lines, y: top, line, size } = FILMS;
    const last = Math.ceil(all.length / lines) - 1;
    this.sheet = Math.min(this.sheet, last);
    all.slice(this.sheet * lines, (this.sheet + 1) * lines).forEach((info, i) => {
      const y = top + i * line;
      const date = new Date(info.id);
      const two = (value: number) => String(value).padStart(2, '0');
      const seconds = Math.round(info.steps / 60);
      const write = (x: number, text: string, dark = 1) => page.add(handwriting(this, x, y, text, size, { dark }));
      write(FILMS.date, `${date.getDate()} ${MONTHS[date.getMonth()]}  ${date.getHours()}:${two(date.getMinutes())}`);
      write(FILMS.noun, WORDS.find(({ id }) => id === info.noun)?.text ?? '');
      write(FILMS.result, info.result, info.result === 'won' ? 1.3 : 0.8);
      write(FILMS.time, `${Math.floor(seconds / 60)}:${two(seconds % 60)}`);
      write(FILMS.letters, `${info.letters[0]} - ${info.letters[1]}`);
      const pick = async () => {
        const data = await films.data(info.id);
        if (!data || this.flipping || this.page !== page) return;
        words.lend([info.noun]);
        level.duel = true;
        this.play({ info, data });
      };
      choices.add({ x: LEFT - 10, y: y - 25, width: FILMS.right - LEFT + 20, height: line, pick: () => void pick() });
    });
    const turn = (x: number, text: string, way: number) => {
      page.add(handwriting(this, x, 414, text, 28));
      const pick = () => {
        this.sheet += way;
        page.destroy();
        this.open('films');
      };
      choices.add({ x: x - 12, y: 387, width: textWidth(text, 28) + 24, height: 38, pick });
    };
    if (this.sheet > 0) turn(300, '< newer', -1);
    if (this.sheet < last) turn(430, 'older >', 1);
    this.corner('save all', () => void saveFilms());
  }

  private collectedWords(): void {
    const total = WORDS.length;
    const found = WORDS.filter((word) => words.isKnown(word)).length;
    this.page.add(handwriting(this, 560, 74, `${found} of ${total} found`, 28, { dark: 0.8 }));

    // The word that is pointed at tells what it does.
    let about: Phaser.GameObjects.Image | undefined;
    const tell = (text: string) => {
      about?.destroy();
      about = handwriting(this, MIDDLE, 377, text, Math.min(27, Math.floor((27 * 660) / textWidth(text, 27))), { align: 'center' });
      this.page.add(about);
    };
    wordColumns().forEach(({ all, middles }) => {
      all.forEach((word, i) => {
        const middle = middles[Math.floor(i / LIST.words)];
        const y = 156 + (i % LIST.words) * 30;
        if (!words.isKnown(word)) {
          this.page.add(handwriting(this, middle, y, '?', 27, { align: 'center', dark: 0.75 }));
          return;
        }
        // A broken word is crossed out until it is found again.
        this.page.add(wordImage(this, middle, y, word, LIST.size, 'center'));
        const width = textWidth(word.text, LIST.size) + 16;
        this.choices.add({ x: middle - width / 2, y: y - 23, width, height: 30, point: () => tell(word.about) });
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
        const picture = this.add.image(middle, y + FRAME.height - 9, mobTexture(this, id, 'walk0'));
        this.page.add(picture.setOrigin(MOB_ORIGIN.x, MOB_ORIGIN.y).setScale(0.94 / RES));
        this.page.add(handwriting(this, middle, y + FRAME.height + 25, name, 21, { align: 'center' }));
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
      else pencil.write({ duel: 'Duel', films: 'Recorded duels', how: 'How to play', words: 'Collected words', mobs: 'Mobs' }[page], LEFT, 74, 48);
      if (page === 'how') drawHowTo(pencil);
      if (page === 'words') drawWordTypes(pencil);
      if (page === 'mobs') drawMobs(pencil);
    });
  }
}

/** Puts all of them into one file, in the folder for downloads. */
async function saveFilms(): Promise<void> {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await films.file());
  link.download = `stickgame-duels-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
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
    [['Space'], 'jump, also off walls, swim'],
    [['left mouse'], 'use your noun'],
    [['right mouse'], 'parry'],
    [['W', 'S'], 'hold to strike up or down'],
    [['Shift'], 'use your verb, or dive'],
    [['S', 'Space'], 'drop through a ruler'],
    [['1', '2', '3', '4'], 'change your noun'],
    [['B', 'R'], 'open your words, start again'],
    [['Esc', 'M'], 'this menu, sound on or off'],
  ];
  keys.forEach(([caps, text], i) => {
    const y = 113 + i * 29.2;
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
    const y = 113 + i * 29.2;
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
  example(234, 'sword', 'BIG sword');

  const tips = [
    `You can carry ${MAX_WORDS} words.`,
    'Enemies and boxes have words for you.',
    'Without letters, or with R, they are gone.',
    'Throws and shots go to the crosshair.',
    'A missed parry needs a moment.',
    'A swing just in time parries a noun.',
    'Parry in the air to fly up.',
    'Strike down in the air to bounce.',
    'Jump out of a slide to fly far.',
  ];
  tips.forEach((tip, i) => pencil.write(tip, x, 260 + i * 19.6, 20));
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
  wordColumns().forEach(({ type, middle }) => {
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

function speakerTexture(scene: Phaser.Scene, on: boolean): string {
  return drawnTexture(scene, `speaker:${on}`, 44, 36, (pencil) => {
    const line = { width: 2.2, dark: 1.2, wobble: 0.5, taper: false };
    pencil.stroke([{ x: 5, y: 13 }, { x: 12, y: 13 }, { x: 21, y: 5 }, { x: 21, y: 31 }, { x: 12, y: 23 }, { x: 5, y: 23 }, { x: 5, y: 13 }], line);
    if (on) {
      for (const far of [8, 14]) pencil.stroke(Array.from({ length: 7 }, (_, i) => ({ x: 20 + Math.cos((i - 3) * 0.28) * far, y: 18 + Math.sin((i - 3) * 0.28) * far })), line);
    } else {
      pencil.stroke([{ x: 28, y: 12 }, { x: 40, y: 24 }], line);
      pencil.stroke([{ x: 40, y: 12 }, { x: 28, y: 24 }], line);
    }
  });
}
