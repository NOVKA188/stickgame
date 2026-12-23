import Phaser from 'phaser';

export type WordType = 'noun' | 'adjective' | 'verb' | 'adverb';

export interface Word {
  id: string;
  text: string;
  type: WordType;
  /** The letter that places this word in the level map (see levels.ts). */
  letter: string;
  about: string;
  /** Verbs only: how often it can be used before it breaks. */
  uses?: number;
}

/**
 * Every word in the game. To add one: put it here, place its letter in the level map,
 * and give it an effect where the player uses it (Player.ts asks `words.has('...')`).
 */
export const WORDS: Word[] = [
  { id: 'sword', text: 'sword', type: 'noun', letter: 's', about: 'Left click to swing it. Aim with W and S.' },
  { id: 'hammer', text: 'hammer', type: 'noun', letter: 'h', about: 'Slow but strong. Strike down in the air to slam the ground.' },
  { id: 'boomerang', text: 'boomerang', type: 'noun', letter: 'o', about: 'Hits on its way out and back. It also fetches words.' },
  { id: 'umbrella', text: 'umbrella', type: 'noun', letter: 'u', about: 'Hold Space in the air to float. It keeps off what falls on you.' },
  { id: 'big', text: 'BIG', type: 'adjective', letter: 'b', about: 'Your noun reaches further and hits harder.' },
  { id: 'light', text: 'light', type: 'adjective', letter: 'i', about: 'Your noun is much quicker.' },
  { id: 'bouncy', text: 'bouncy', type: 'adjective', letter: 'y', about: 'Strike down to bounce very high, even off the ground.' },
  { id: 'sticky', text: 'sticky', type: 'adjective', letter: 't', about: 'Enemies you hit are stuck for a moment.' },
  { id: 'slide', text: 'slide', type: 'verb', letter: 'l', about: 'Shift to slide. Breaks after 10 uses.', uses: 10 },
  { id: 'quickly', text: 'quickly', type: 'adverb', letter: 'q', about: 'Your verb goes much faster.' },
  { id: 'upwards', text: 'upwards', type: 'adverb', letter: 'w', about: 'Slide up walls, and shoot up instead of diving down.' },
  { id: 'forever', text: 'forever', type: 'adverb', letter: 'f', about: 'Only a wall, a jump or Shift ends the slide.' },
  { id: 'dangerously', text: 'dangerously', type: 'adverb', letter: 'd', about: 'Your slide hurts everyone in its way.' },
];

export const WORD_TYPES: { type: WordType; plural: string; about: string }[] = [
  { type: 'noun', plural: 'nouns', about: 'a thing you can hold' },
  { type: 'adjective', plural: 'adjectives', about: 'changes your noun' },
  { type: 'verb', plural: 'verbs', about: 'a move you can do' },
  { type: 'adverb', plural: 'adverbs', about: 'changes your verb' },
];

/** The order the words are read in: "BIG sword", "slide quickly". */
export const PHRASE_ORDER: WordType[] = ['adjective', 'noun', 'verb', 'adverb'];

/** An adjective needs a noun to describe, and an adverb needs a verb. */
const NEEDS: Partial<Record<WordType, WordType>> = { adjective: 'noun', adverb: 'verb' };

const SAVE_KEY = 'stickgame.words';

/**
 * The words the player has found, which ones are equipped, and how worn the verbs are.
 * Saved in the browser. Emits 'change' after every change and 'break' with the word when a verb breaks.
 */
class WordBook extends Phaser.Events.EventEmitter {
  private found = new Set<string>();
  private equipped: Partial<Record<WordType, string>> = {};
  /** Uses left of each found verb. 0 = broken, until it is picked up again. */
  private left: Partial<Record<string, number>> = {};

  constructor() {
    super();
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
      for (const word of WORDS) {
        if (!saved.found?.includes(word.id)) continue;
        this.found.add(word.id);
        if (word.uses) this.left[word.id] = Phaser.Math.Clamp(Number(saved.left?.[word.id] ?? word.uses) || 0, 0, word.uses);
        if (saved.equipped?.[word.type] === word.id && !this.isBroken(word)) this.equipped[word.type] = word.id;
      }
    } catch {
      // Storage is blocked or the save is broken: start with an empty book.
    }
  }

  isFound(word: Word): boolean {
    return this.found.has(word.id);
  }

  usesLeft(word: Word): number {
    return this.left[word.id] ?? 0;
  }

  isBroken(word: Word): boolean {
    return word.uses !== undefined && this.isFound(word) && this.usesLeft(word) === 0;
  }

  foundOf(type: WordType): Word[] {
    return WORDS.filter((word) => word.type === type && this.isFound(word));
  }

  inSlot(type: WordType): Word | undefined {
    return WORDS.find((word) => word.id === this.equipped[type]);
  }

  /** Whether this word is equipped and has the word it needs next to it. */
  has(id: string): boolean {
    const word = WORDS.find((w) => w.id === id);
    if (!word || this.equipped[word.type] !== id) return false;
    const needs = NEEDS[word.type];
    return !needs || this.equipped[needs] !== undefined;
  }

  /** The kind of word that is missing before this one does anything. */
  missingFor(word: Word): WordType | undefined {
    const needs = NEEDS[word.type];
    return needs && !this.equipped[needs] ? needs : undefined;
  }

  /** Picks up a new word, or a broken one again. A broken one goes straight back into its slot if that is free. */
  collect(word: Word): void {
    if (this.isBroken(word)) this.equipped[word.type] ??= word.id;
    this.found.add(word.id);
    if (word.uses) this.left[word.id] = word.uses;
    this.save();
  }

  /** Takes one use off a verb. The last one breaks it. */
  wear(id: string): void {
    const word = WORDS.find((w) => w.id === id);
    if (!word?.uses) return;
    this.left[id] = Math.max(0, this.usesLeft(word) - 1);
    const broke = this.isBroken(word);
    if (broke && this.equipped[word.type] === id) delete this.equipped[word.type];
    this.save();
    if (broke) this.emit('break', word);
  }

  /** Gives one use back, also when that use just broke the verb. */
  mend(id: string): void {
    const word = WORDS.find((w) => w.id === id);
    if (!word?.uses || !this.isFound(word)) return;
    if (this.isBroken(word)) this.equipped[word.type] ??= word.id;
    this.left[id] = Math.min(word.uses, this.usesLeft(word) + 1);
    this.save();
  }

  /** Puts a word in its slot, or takes it out if it was already there. */
  toggle(word: Word): void {
    if (!this.isFound(word) || this.isBroken(word)) return;
    if (this.equipped[word.type] === word.id) delete this.equipped[word.type];
    else this.equipped[word.type] = word.id;
    this.save();
  }

  eraseAll(): void {
    this.found.clear();
    this.equipped = {};
    this.left = {};
    this.save();
  }

  private save(): void {
    try {
      const save = { found: [...this.found], equipped: this.equipped, left: this.left };
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Storage is blocked: the words last until the page is closed.
    }
    this.emit('change');
  }
}

export const words = new WordBook();
