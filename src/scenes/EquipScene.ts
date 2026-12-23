import Phaser from 'phaser';
import { RES, VIEW_H, VIEW_W } from '../config';
import { Choices, drawnTexture, handwriting, useViewCoordinates, wordImage } from '../ui';
import { words, WORD_TYPES, type Word, type WordType } from '../words';

const W = 700;
const H = 400;
const COLUMN = 158;
const BANK = { x: 34, y: 222 };

/** Where each blank of the worksheet sentence is. */
const BLANKS: Record<WordType, { x: number; y: number; width: number }> = {
  adjective: { x: 170, y: 116, width: 170 },
  noun: { x: 364, y: 116, width: 170 },
  verb: { x: 170, y: 176, width: 170 },
  adverb: { x: 364, y: 176, width: 170 },
};

/** The worksheet that opens on top of the game with B. Fill in the blanks to equip words. */
export class EquipScene extends Phaser.Scene {
  private sheet!: Phaser.GameObjects.Container;
  private hint?: Phaser.GameObjects.Image;

  constructor() {
    super('equip');
  }

  create(): void {
    useViewCoordinates(this);
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x2a2620, 0.45).setOrigin(0).setInteractive();
    this.build();
    this.sheet.setY(VIEW_H);
    this.tweens.add({ targets: this.sheet, y: (VIEW_H - H) / 2, duration: 200, ease: 'Cubic.out' });

    const keyboard = this.input.keyboard!;
    keyboard.on('keydown-B', this.close, this);
    keyboard.on('keydown-ESC', this.close, this);
  }

  private close(): void {
    this.scene.resume('game');
    this.scene.stop();
  }

  /** Draws the whole sheet again. Runs after every change, so it always shows what is equipped. */
  private build(focus?: Word): void {
    const y = this.sheet?.y ?? 0;
    this.sheet?.destroy();
    this.hint = undefined;
    this.sheet = this.add.container((VIEW_W - W) / 2, y);
    this.sheet.add(this.add.image(-10, -10, this.background()).setOrigin(0).setScale(1 / RES));

    const choices = new Choices(this, this.sheet);
    let focusIndex = 0;
    let count = 0;
    const addChoice = (word: Word, x: number, top: number, width: number, height: number) => {
      choices.add({ x, y: top, width, height, pick: () => this.pick(word), focus: () => this.explain(word) });
      return count++;
    };

    WORD_TYPES.forEach(({ type }, column) => {
      const found = words.foundOf(type);
      const left = BANK.x + column * COLUMN;
      found.forEach((word, i) => {
        const baseline = BANK.y + 66 + i * 34;
        const equipped = words.inSlot(type) === word;
        this.sheet.add(wordImage(this, left + 14, baseline, word, 28).setAlpha(equipped ? 0.35 : 1));
        const index = addChoice(word, left + 2, baseline - 25, COLUMN - 26, 35);
        if (word === focus) focusIndex = index;
      });
      if (found.length === 0) this.sheet.add(handwriting(this, left + 14, BANK.y + 66, 'none yet', 24, { dark: 0.45 }));

      const inSlot = words.inSlot(type);
      if (inSlot) {
        const blank = BLANKS[type];
        this.sheet.add(wordImage(this, blank.x + blank.width / 2, blank.y - 6, inSlot, 34, 'center'));
        addChoice(inSlot, blank.x, blank.y - 38, blank.width, 44);
      }
    });

    if (count > 0) choices.focusOn(focusIndex);
    else this.say('Walk into a word in the level to pick it up.');
  }

  private pick(word: Word): void {
    words.toggle(word);
    this.build(word);
  }

  private explain(word: Word): void {
    const missing = words.inSlot(word.type) === word ? words.missingFor(word) : undefined;
    this.say(missing ? `"${word.text}" needs a ${missing} next to it to do anything.` : `${word.text}: ${word.about}`);
  }

  private say(text: string): void {
    this.hint?.destroy();
    this.hint = handwriting(this, 40, H - 18, text, 25);
    this.sheet.add(this.hint);
  }

  private background(): string {
    return drawnTexture(this, 'worksheet', W + 20, H + 20, (pencil, ctx) => {
      ctx.translate(10, 10);
      ctx.save();
      ctx.shadowColor = 'rgba(40,30,15,0.45)';
      ctx.shadowBlur = 10 * RES;
      ctx.shadowOffsetY = 3 * RES;
      pencil.fillPaper(0, 0, W, H);
      ctx.restore();

      pencil.write('Fill in the blanks', 40, 50, 38);
      pencil.write('B = back to the game', W - 176, 46, 22, { dark: 0.8 });
      pencil.sketchLine({ x: 40, y: 62 }, { x: 268, y: 60 }, { width: 2 });

      pencil.write('I have a', 40, 110, 34);
      pencil.write('and I can', 40, 170, 34);
      pencil.write(',', 542, 110, 34);
      pencil.write('.', 542, 170, 34);
      for (const { type } of WORD_TYPES) {
        const { x, y, width } = BLANKS[type];
        pencil.sketchLine({ x, y }, { x: x + width, y }, { width: 2 });
        pencil.write(type, x + width / 2, y + 17, 18, { align: 'center', dark: 0.7 });
      }

      pencil.box(BANK.x - 8, BANK.y - 8, COLUMN * 4 + 8, 144, { width: 2 });
      WORD_TYPES.forEach(({ plural, color }, column) => {
        const x = BANK.x + column * COLUMN;
        pencil.highlight(x + 6, BANK.y + 4, COLUMN - 26, 24, color);
        pencil.write(plural, x + 14, BANK.y + 24, 25);
        if (column > 0) pencil.stroke([{ x: x - 5, y: BANK.y }, { x: x - 5, y: BANK.y + 128 }], { width: 1.4, dark: 0.5 });
      });
    });
  }
}
