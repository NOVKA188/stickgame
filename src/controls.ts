import type Phaser from 'phaser';
import { cursor } from './cursor';
import type { Pt } from './pencil';
import type { Player } from './Player';

/** Held down for as long as he wants something. */
export type Key = 'left' | 'right' | 'up' | 'down' | 'jump' | 'verb';
/** Pressed once. Only the fencer can do a `feint`. */
export type Press = 'jump' | 'verb' | 'noun' | 'parry' | 'feint';

/** Who moves a stick man: somebody with a keyboard and a mouse, or one that thinks for himself. */
export interface Controls {
  isDown(key: Key): boolean;
  /** The button of his noun is held down. */
  readonly holdsNoun: boolean;
  /** The spot in the level that he aims at. */
  readonly target: Pt;
  /** From now on every press goes to `press`, and the number of a noun he wants to `pick`. */
  use(press: (what: Press) => void, pick: (number: number) => void): void;
  /** Runs before every step of his. */
  think?(me: Player): void;
}

/** The keyboard and the mouse. */
export class Hands implements Controls {
  readonly keys: Record<Key, Phaser.Input.Keyboard.Key[]>;

  constructor(private scene: Phaser.Scene) {
    const add = (...codes: string[]) => codes.map((code) => scene.input.keyboard!.addKey(code));
    this.keys = {
      left: add('LEFT', 'A'),
      right: add('RIGHT', 'D'),
      up: add('UP', 'W'),
      down: add('DOWN', 'S'),
      jump: add('SPACE'),
      verb: add('SHIFT'),
    };
  }

  use(press: (what: Press) => void, pick: (number: number) => void): void {
    const { input } = this.scene;
    for (const what of ['jump', 'verb'] as const) for (const key of this.keys[what]) key.on('down', () => press(what));
    // The key, not the sign on it: in some countries the numbers need Shift.
    input.keyboard!.on('keydown', ({ code }: KeyboardEvent) => code.startsWith('Digit') && pick(Number(code.slice(5))));
    const onPress = ({ button }: Phaser.Input.Pointer) => {
      if (button === 0) press('noun');
      if (button === 2) press('parry');
    };
    // Clicks on the empty space around the game count too.
    input.on('pointerdown', onPress);
    input.on('pointerdownoutside', onPress);
  }

  isDown(key: Key): boolean {
    return this.keys[key].some(({ isDown }) => isDown);
  }

  get holdsNoun(): boolean {
    return this.scene.input.activePointer.leftButtonDown();
  }

  get target(): Pt {
    return cursor.inWorld(this.scene.cameras.main);
  }
}
