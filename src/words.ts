import Phaser from 'phaser';

export type WordType = 'noun' | 'adjective' | 'verb' | 'adverb';

export interface Word {
  id: string;
  text: string;
  type: WordType;
  /** The letter that places this word in the level map (see level.ts). */
  letter: string;
  about: string;
}

/**
 * Every word in the game. To add one: put it here, place its letter in the level map,
 * and give it an effect where the player uses it (Player.ts asks `words.has('...')`).
 */
export const WORDS: Word[] = [
  { id: 'sword', text: 'sword', type: 'noun', letter: 's', about: 'A weapon to hold. Left click to swing it.' },
  { id: 'big', text: 'BIG', type: 'adjective', letter: 'b', about: 'Your noun gets bigger and reaches further.' },
  { id: 'slide', text: 'slide', type: 'verb', letter: 'l', about: 'Press Shift to slide. Fits under low ceilings.' },
  { id: 'quickly', text: 'quickly', type: 'adverb', letter: 'q', about: 'Your verb goes much faster.' },
];

export const WORD_TYPES: { type: WordType; plural: string; color: string; about: string }[] = [
  { type: 'noun', plural: 'nouns', color: '#ffe04a', about: 'a thing you can hold' },
  { type: 'adjective', plural: 'adjectives', color: '#ffa3cd', about: 'changes your noun' },
  { type: 'verb', plural: 'verbs', color: '#a4e67f', about: 'a move you can do' },
  { type: 'adverb', plural: 'adverbs', color: '#8ed2ff', about: 'changes your verb' },
];

/** The order the words are read in: "BIG sword", "slide quickly". */
export const PHRASE_ORDER: WordType[] = ['adjective', 'noun', 'verb', 'adverb'];

export const colorOf = (type: WordType) => WORD_TYPES.find((t) => t.type === type)!.color;

/** An adjective needs a noun to describe, and an adverb needs a verb. */
const NEEDS: Partial<Record<WordType, WordType>> = { adjective: 'noun', adverb: 'verb' };

const SAVE_KEY = 'stickgame.words';

/** The words the player has found and which ones are equipped. Saved in the browser. */
class WordBook extends Phaser.Events.EventEmitter {
  private found = new Set<string>();
  private equipped: Partial<Record<WordType, string>> = {};

  constructor() {
    super();
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
      for (const word of WORDS) {
        if (!saved.found?.includes(word.id)) continue;
        this.found.add(word.id);
        if (saved.equipped?.[word.type] === word.id) this.equipped[word.type] = word.id;
      }
    } catch {
      // Storage is blocked or the save is broken: start with an empty book.
    }
  }

  isFound(word: Word): boolean {
    return this.found.has(word.id);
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

  collect(word: Word): void {
    this.found.add(word.id);
    this.save();
  }

  /** Puts a word in its slot, or takes it out if it was already there. */
  toggle(word: Word): void {
    if (!this.isFound(word)) return;
    if (this.equipped[word.type] === word.id) delete this.equipped[word.type];
    else this.equipped[word.type] = word.id;
    this.save();
  }

  eraseAll(): void {
    this.found.clear();
    this.equipped = {};
    this.save();
  }

  private save(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ found: [...this.found], equipped: this.equipped }));
    } catch {
      // Storage is blocked: the words last until the page is closed.
    }
    this.emit('change');
  }
}

export const words = new WordBook();
