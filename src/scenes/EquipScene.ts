import Phaser from 'phaser';
import { RES, VIEW_H, VIEW_W } from '../config';
import { textWidth } from '../pencil';
import { Choices, drawnTexture, tallyImage, useViewCoordinates, wordImage } from '../ui';
import { PHRASE_ORDER, words, WORD_TYPES, type Word } from '../words';

const W = 720;
const H = 330;
/** Low enough to leave the health word and equipped words visible. */
const TOP = 96;
const COLUMN = 168;
const LEFT = (W - COLUMN * 4) / 2;
/** The line of the blanks, and the top of the word lists below them. */
const BLANK_Y = 92;
const LIST_Y = 134;

/** Opens on top of the game with B. Each blank sits above the found words that fit in it. */
export class EquipScene extends Phaser.Scene {
  private sheet?: Phaser.GameObjects.Container;

  constructor() {
    super('equip');
  }

  create(): void {
    useViewCoordinates(this);
    this.sheet = undefined;
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x2a2620, 0.45).setOrigin(0).setInteractive();
    this.build(VIEW_H);
    this.tweens.addCounter({
      from: VIEW_H,
      to: TOP,
      duration: 200,
      ease: 'Cubic.out',
      onUpdate: (tween) => this.sheet?.setY(tween.getValue() ?? TOP),
    });

    const keyboard = this.input.keyboard!;
    keyboard.on('keydown-B', this.close, this);
    keyboard.on('keydown-ESC', this.close, this);
  }

  private close(): void {
    this.scene.resume('game');
    this.scene.stop();
  }

  /** Draws the whole sheet again. Runs after every change, so it always shows what is equipped. */
  private build(y: number, focus?: Word): void {
    this.sheet?.destroy();
    const sheet = this.add.container((VIEW_W - W) / 2, y);
    this.sheet = sheet;
    sheet.add(this.add.image(-10, -10, this.background()).setOrigin(0).setScale(1 / RES));

    const choices = new Choices(this, sheet);
    let count = 0;
    let focusIndex = 0;
    const addChoice = (word: Word, x: number, top: number, width: number, height: number) => {
      const pick = () => {
        words.toggle(word);
        this.build(sheet.y, word);
      };
      choices.add({ x, y: top, width, height, pick });
      return count++;
    };

    PHRASE_ORDER.forEach((type, column) => {
      const left = LEFT + column * COLUMN;
      const middle = left + COLUMN / 2;
      const equipped = words.inSlot(type);
      words.foundOf(type).forEach((word, i) => {
        const baseline = LIST_Y + 68 + i * 38;
        const broken = words.isBroken(word);
        sheet.add(wordImage(this, middle, baseline, word, 30, 'center').setAlpha(word === equipped || broken ? 0.3 : 1));
        if (broken) return;
        if (word.uses) sheet.add(tallyImage(this, middle + textWidth(word.text, 30) / 2 + 10, baseline, words.usesLeft(word), 14));
        const index = addChoice(word, left + 14, baseline - 27, COLUMN - 28, 38);
        if (word === focus) focusIndex = index;
      });
      if (equipped) {
        // Faded when it does nothing because its partner is missing.
        const alpha = words.missingFor(equipped) ? 0.4 : 1;
        sheet.add(wordImage(this, middle, BLANK_Y - 8, equipped, Math.min(38, Math.floor((38 * (COLUMN - 34)) / textWidth(equipped.text, 38))), 'center').setAlpha(alpha));
        addChoice(equipped, left + 10, BLANK_Y - 44, COLUMN - 20, 50);
      }
    });
    choices.focusOn(focusIndex);
  }

  private background(): string {
    return drawnTexture(this, 'equip-sheet', W + 20, H + 20, (pencil, ctx) => {
      ctx.translate(10, 10);
      ctx.save();
      ctx.shadowColor = 'rgba(40,30,15,0.45)';
      ctx.shadowBlur = 10 * RES;
      ctx.shadowOffsetY = 3 * RES;
      pencil.fillPaper(0, 0, W, H);
      ctx.restore();

      PHRASE_ORDER.forEach((type, column) => {
        const left = LEFT + column * COLUMN;
        const { plural } = WORD_TYPES.find((t) => t.type === type)!;
        pencil.sketchLine({ x: left + 12, y: BLANK_Y }, { x: left + COLUMN - 12, y: BLANK_Y }, { width: 2.4, dark: 1 });
        pencil.write(plural, left + COLUMN / 2, LIST_Y + 12, 22, { align: 'center', dark: 0.6 });
      });
    });
  }
}
