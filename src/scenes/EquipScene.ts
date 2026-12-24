import Phaser from 'phaser';
import { MAX_WORDS, RES, VIEW_H, VIEW_W } from '../config';
import { cursor, drawCursor } from '../cursor';
import { level } from '../level';
import { tallyWidth, textWidth } from '../pencil';
import { rubAway } from '../rubber';
import { sound } from '../sound';
import { Choices, drawnTexture, handwriting, tallyImage, useViewCoordinates, wordImage, type Choice } from '../ui';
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
    sound.play('page');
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

    drawCursor(this);
    const keyboard = this.input.keyboard!;
    keyboard.on('keydown-B', () => {
      cursor.lock();
      this.close();
    });
    // Esc lets the mouse out. The next click in the game takes it again.
    const onEscape = () => {
      cursor.free();
      this.close();
    };
    keyboard.on('keydown-ESC', onEscape);
    cursor.on('escape', onEscape);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => cursor.off('escape', onEscape));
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
    const crosses: Choice[] = [];
    const addChoice = (word: Word, x: number, top: number, width: number, height: number) => {
      const pick = () => {
        sound.play('click');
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
      const found = words.foundOf(type);
      // The more there are, the closer together they are written.
      const [first, gap, size] = [[68, 38, 30], [50, 34, 28], [44, 28, 25]][Phaser.Math.Clamp(found.length - 4, 0, 2)];
      found.forEach((word, i) => {
        const baseline = LIST_Y + first + i * gap;
        const broken = words.isBroken(word);
        // In the middle of the column, but it leaves room for the cross.
        const width = textWidth(word.text, size);
        const tally = word.uses && !broken ? 10 + tallyWidth(words.usesLeft(word), 14) : 0;
        const start = tally ? left + COLUMN - 42 - width - tally : Math.min(middle - width / 2, left + COLUMN - 42 - width);
        sheet.add(wordImage(this, start, baseline, word, size).setAlpha(word === equipped || broken ? 0.3 : 1));
        // The key that puts it in his hand.
        if (type === 'noun') sheet.add(handwriting(this, left + 8, baseline, `${i + 1}`, 21, { dark: 0.6 }));
        // The little cross throws it away. His word for a duel is only lent.
        if (!level.duel) {
          const cross = left + COLUMN - 24;
          sheet.add(this.add.image(cross, baseline - 9, crossTexture(this)).setScale(1 / RES));
          crosses.push({ x: cross - 12, y: baseline - 21, width: 24, height: Math.min(24, gap - 5), pick: () => this.throwAway(word, start, baseline, size) });
        }
        if (broken) return;
        if (tally) sheet.add(tallyImage(this, start + width + 10, baseline, words.usesLeft(word), 14));
        const index = addChoice(word, start - 14, baseline - gap * 0.7, width + tally + 24, gap);
        if (word === focus) focusIndex = index;
      });
      if (equipped) {
        // Faded when it does nothing because its partner is missing.
        const alpha = words.missingFor(equipped) ? 0.4 : 1;
        sheet.add(wordImage(this, middle, BLANK_Y - 8, equipped, Math.min(38, Math.floor((38 * (COLUMN - 34)) / textWidth(equipped.text, 38))), 'center').setAlpha(alpha));
        addChoice(equipped, left + 10, BLANK_Y - 44, COLUMN - 20, 50);
      }
    });
    for (const cross of crosses) choices.add(cross);
    sheet.add(handwriting(this, W - 62, 38, `${words.count} / ${MAX_WORDS}`, 28));
    choices.focusOn(focusIndex);
  }

  /** The eraser takes it, and it is gone. */
  private throwAway(word: Word, x: number, line: number, size: number): void {
    words.drop(word);
    this.build(this.sheet!.y);
    const { x: left, y: top } = this.sheet!;
    const old = wordImage(this, left + x, top + line, word, size);
    this.tweens.add({ targets: old, alpha: 0, duration: 300, onComplete: () => old.destroy() });
    rubAway(this, left + x, top + line, textWidth(word.text, size), 8);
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

function crossTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'small-cross', 18, 18, (pencil) => {
    for (const lean of [-1, 1]) pencil.stroke([{ x: 9 - lean * 4.5, y: 4.5 }, { x: 9 + lean * 4.5, y: 13.5 }], { width: 1.9, dark: 1, wobble: 0.3 });
  });
}
