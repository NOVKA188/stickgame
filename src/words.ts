import Phaser from 'phaser';
import { MAX_WORDS } from './config';

export type WordType = 'noun' | 'adjective' | 'verb' | 'adverb';

export interface Word {
  id: string;
  text: string;
  type: WordType;
  /** The letter that places it in the level map (see levels.ts). Words without one are only dropped by enemies (see mobs.ts), or lie at a "?". */
  letter?: string;
  about: string;
  /** Verbs only: how often it can be used before it breaks. */
  uses?: number;
}

/**
 * Every word in the game. To add one: put it here, let an enemy drop it (mobs.ts),
 * and give it an effect where the player uses it (Player.ts asks `words.has('...')`).
 */
export const WORDS: Word[] = [
  { id: 'sword', text: 'sword', type: 'noun', letter: 's', about: 'Left click to swing it. Aim with W and S.' },
  { id: 'hammer', text: 'hammer', type: 'noun', about: 'Slow but strong. Strike down in the air to slam the ground.' },
  { id: 'boomerang', text: 'boomerang', type: 'noun', about: 'Throw it at the cursor. It hits both ways, and fetches words.' },
  { id: 'umbrella', text: 'umbrella', type: 'noun', about: 'Hold Space in the air to float. It keeps off what falls on you.' },
  { id: 'spear', text: 'spear', type: 'noun', about: 'Stabs far ahead, but only straight.' },
  { id: 'bow', text: 'bow', type: 'noun', about: 'Shoots arrows at the cursor.' },
  { id: 'bomb', text: 'bomb', type: 'noun', about: 'Throw it at the cursor. It blows up, and throws you up too.' },
  { id: 'dagger', text: 'dagger', type: 'noun', about: 'Very quick. From behind it hits twice as hard.' },
  { id: 'scythe', text: 'scythe', type: 'noun', about: 'Slow and strong. Mows down both sides at once.' },
  { id: 'whip', text: 'whip', type: 'noun', about: 'Cracks very far ahead, and slaps shots out of the air.' },
  { id: 'shield', text: 'shield', type: 'noun', about: 'Pushes hard. Keeps off a hit from the front, then it needs a moment.' },
  { id: 'slingshot', text: 'slingshot', type: 'noun', about: 'Three paper balls at the cursor. Best from close up.' },
  { id: 'yoyo', text: 'yo-yo', type: 'noun', about: 'Hold the left button, and it spins at the cursor.' },
  { id: 'pencil', text: 'pencil', type: 'noun', about: 'Draws a line at the cursor that you can stand on.' },
  { id: 'big', text: 'BIG', type: 'adjective', about: 'Your noun reaches further and hits harder, but it is slower.' },
  { id: 'light', text: 'light', type: 'adjective', about: 'Your noun is much quicker.' },
  { id: 'bouncy', text: 'bouncy', type: 'adjective', about: 'Strike down to bounce very high, even off the ground.' },
  { id: 'sticky', text: 'sticky', type: 'adjective', about: 'Enemies you hit are stuck for a moment.' },
  { id: 'double', text: 'double', type: 'adjective', about: 'Everything you hit is hit again.' },
  { id: 'burning', text: 'burning', type: 'adjective', about: 'Sets enemies on fire. They pass it on.' },
  { id: 'hungry', text: 'hungry', type: 'adjective', about: 'Hurting enemies gives your letters back.' },
  { id: 'electric', text: 'electric', type: 'adjective', about: 'Your hits jump on to the next enemies.' },
  { id: 'magnetic', text: 'magnetic', type: 'adjective', about: 'Pulls enemies and shots to your noun. What you throw finds its way.' },
  { id: 'angry', text: 'angry', type: 'adjective', about: 'The fewer letters you have left, the harder it hits.' },
  { id: 'lucky', text: 'lucky', type: 'adjective', about: 'Some hits count three times, and enemies lose more words.' },
  { id: 'slide', text: 'slide', type: 'verb', letter: 'l', about: 'Shift to slide. Breaks after 10 uses.', uses: 10 },
  { id: 'spin', text: 'spin', type: 'verb', about: 'Shift to whirl your noun around. Breaks after 8 uses.', uses: 8 },
  { id: 'vanish', text: 'vanish', type: 'verb', about: 'Shift to be erased, and drawn again further on. Breaks after 8 uses.', uses: 8 },
  { id: 'fold', text: 'fold', type: 'verb', about: 'Shift to become a paper plane. W and S steer it. Breaks after 8 uses.', uses: 8 },
  { id: 'pull', text: 'pull', type: 'verb', about: 'Shift to throw a thread at the cursor, and pull yourself there. Breaks after 12 uses.', uses: 12 },
  { id: 'undo', text: 'undo', type: 'verb', about: 'Shift to go back to where you just were, with the letters you had. Breaks after 4 uses.', uses: 4 },
  { id: 'quickly', text: 'quickly', type: 'adverb', about: 'Your verb goes much faster.' },
  { id: 'upwards', text: 'upwards', type: 'adverb', about: 'Your verb takes you up. A slide even climbs walls.' },
  { id: 'forever', text: 'forever', type: 'adverb', about: 'Your verb goes on until you press Shift again.' },
  { id: 'dangerously', text: 'dangerously', type: 'adverb', about: 'Your verb hurts everyone in its way.' },
  { id: 'safely', text: 'safely', type: 'adverb', about: 'Nothing can hurt you during your verb.' },
  { id: 'twice', text: 'twice', type: 'adverb', about: 'Do your verb again right away, for free.' },
];

/** Not a word he can find: it is what an enemy with "double" splits into. */
export const SMALL: Word = { id: 'small', text: '', type: 'adjective', about: '' };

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
 * The words he carries, which ones are equipped, and how worn the verbs are. They are his until he is through
 * the last level, or loses. Saved in the browser. Emits 'change' after every change, and 'break' with the word
 * when a verb breaks.
 */
export class WordBook extends Phaser.Events.EventEmitter {
  private found = new Set<string>();
  /** Every word he ever had, for the Collected words page. */
  private known = new Set<string>();
  /** The secret places he has emptied since he started at the first page. */
  private emptied = new Set<string>();
  private equipped: Partial<Record<WordType, string>> = {};
  /** Uses left of each found verb. 0 = broken, until it is picked up again. */
  private left: Partial<Record<string, number>> = {};
  /** What he had before he got other words for a duel. */
  private kept?: { found: Set<string>; equipped: Partial<Record<WordType, string>>; left: Partial<Record<string, number>> };

  /** With `only` it is the book of another stick man: he has these words, and it is not saved. */
  constructor(only?: string[]) {
    super();
    if (only) {
      this.lend(only);
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
      // In case there is not enough room for everything: first what is equipped, then the sword and the slide.
      const need = (word: Word) => (saved.equipped?.[word.type] === word.id ? 2 : word.letter ? 1 : 0);
      const kept = WORDS.filter(({ id }) => saved.found?.includes(id))
        .sort((a, b) => need(b) - need(a))
        .slice(0, MAX_WORDS);
      // The order he picked them up in stays.
      kept.sort((a, b) => saved.found.indexOf(a.id) - saved.found.indexOf(b.id));
      for (const { id } of WORDS) if ((saved.known ?? saved.found)?.includes(id)) this.known.add(id);
      for (const place of saved.emptied ?? []) this.emptied.add(String(place));
      for (const word of kept) {
        this.found.add(word.id);
        if (word.uses) this.left[word.id] = Phaser.Math.Clamp(Number(saved.left?.[word.id] ?? word.uses) || 0, 0, word.uses);
        if (saved.equipped?.[word.type] === word.id && !this.isBroken(word)) this.equipped[word.type] = word.id;
      }
    } catch {
      // Storage is blocked or the save is broken: start with an empty book.
    }
  }

  /** Whether he carries it. */
  isFound(word: Word): boolean {
    return this.found.has(word.id);
  }

  /** Whether he ever had it. */
  isKnown(word: Word): boolean {
    return this.known.has(word.id);
  }

  /** How many words he carries. */
  get count(): number {
    return this.found.size;
  }

  /** Whether he can pick this one up: there is room, or it is his broken one. */
  hasRoomFor(word: Word): boolean {
    return this.isFound(word) || this.count < MAX_WORDS;
  }

  isEmptied(place: string): boolean {
    return this.emptied.has(place);
  }

  empty(place: string): void {
    this.emptied.add(place);
    this.save();
  }

  /** Whether he could use it: he does not have it, or his is broken. */
  needs(word: Word): boolean {
    return !this.isFound(word) || this.isBroken(word);
  }

  usesLeft(word: Word): number {
    return this.left[word.id] ?? 0;
  }

  isBroken(word: Word): boolean {
    return word.uses !== undefined && this.isFound(word) && this.usesLeft(word) === 0;
  }

  /** In the order he picked them up. The nouns are on the keys 1, 2, 3, 4 in this order. */
  foundOf(type: WordType): Word[] {
    return [...this.found].map((id) => WORDS.find((word) => word.id === id)!).filter((word) => word.type === type);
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
    if (!this.hasRoomFor(word)) return;
    if (this.isBroken(word)) this.equipped[word.type] ??= word.id;
    this.found.add(word.id);
    this.known.add(word.id);
    if (word.uses) this.left[word.id] = word.uses;
    this.save();
  }

  /** Throws a word away, to make room for another one. It is gone, until he finds it again somewhere. */
  drop(word: Word): void {
    this.found.delete(word.id);
    delete this.left[word.id];
    if (this.equipped[word.type] === word.id) delete this.equipped[word.type];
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

  /** Puts a word in its slot, in place of the one that was there. */
  equip(word: Word): void {
    if (!this.isFound(word) || this.isBroken(word) || this.inSlot(word.type) === word) return;
    this.equipped[word.type] = word.id;
    this.save();
  }

  /** For a duel he gets only these words. His own wait until `giveBack`, and what is saved does not change. */
  lend(ids: string[]): void {
    this.kept ??= { found: this.found, equipped: this.equipped, left: this.left };
    this.found = new Set(ids);
    this.equipped = {};
    this.left = {};
    for (const word of WORDS) if (ids.includes(word.id)) this.equipped[word.type] ??= word.id;
    this.emit('change');
  }

  giveBack(): void {
    if (!this.kept) return;
    ({ found: this.found, equipped: this.equipped, left: this.left } = this.kept);
    this.kept = undefined;
    this.emit('change');
  }

  /** He is through, or he lost: next time he starts with nothing. The Collected words page still knows them all. */
  startOver(): void {
    this.found.clear();
    this.emptied.clear();
    this.equipped = {};
    this.left = {};
    this.save();
  }

  eraseAll(): void {
    this.known.clear();
    this.startOver();
  }

  private save(): void {
    if (this.kept) {
      this.emit('change');
      return;
    }
    try {
      const save = { found: [...this.found], known: [...this.known], emptied: [...this.emptied], equipped: this.equipped, left: this.left };
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Storage is blocked: the words last until the page is closed.
    }
    this.emit('change');
  }
}

export const words = new WordBook();
