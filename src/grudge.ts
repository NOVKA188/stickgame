import { DUEL } from './config';
import { NO_HABITS, type Habits } from './Head';

const KEY = 'stickgame.fencer';

/** What the fencer remembers of the duels before, also after the page was closed: how furious he is, and how his rival fights. */
class Grudge {
  fury: number = DUEL.fury.first;
  habits: Habits = [...NO_HABITS];

  constructor() {
    try {
      const { fury, habits } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (typeof fury === 'number') this.fury = Math.min(DUEL.fury.most, Math.max(0, fury));
      if (Array.isArray(habits) && habits.length === NO_HABITS.length && habits.every((value) => value >= 0 && value <= 1)) this.habits = habits as Habits;
    } catch {
      // Without a place to save he begins anew every time.
    }
  }

  /** A round is over. */
  add(won: boolean, habits: Habits): void {
    this.fury = Math.min(DUEL.fury.most, Math.max(0, this.fury + (won ? -DUEL.fury.won : DUEL.fury.lost)));
    this.habits = [...habits];
    try {
      localStorage.setItem(KEY, JSON.stringify({ fury: this.fury, habits: this.habits }));
    } catch {
      // See above.
    }
  }
}

export const grudge = new Grudge();
