import Phaser from 'phaser';
import type { Boss } from './Boss';
import { VIEW_H } from './config';
import { Door } from './Door';
import type { Player } from './Player';

/** What the letters of the boss on the screen need to know. */
export interface BossHealth {
  name: string;
  left: number;
}

/** How much of the ground is seen below the floor of the room. */
export const BELOW = 90;

/** The room of the boss. It shuts when he comes in, and opens again when the boss is beaten. */
export class Fight {
  private state: 'waiting' | 'on' | 'won';
  private entrance: Door;
  private exit: Door;

  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    private boss: Boss | undefined,
    solid: Phaser.Tilemaps.TilemapLayer,
    private room: { left: number; right: number; floor: number },
    /** Lets the camera follow him again. */
    private lookAtHim: () => void,
  ) {
    this.state = boss ? 'waiting' : 'won';
    this.entrance = new Door(scene, '[', solid);
    this.exit = new Door(scene, ']', solid);
    // He is drawn in front of it.
    if (boss) scene.children.moveBelow(boss.view, player.view);
  }

  get won(): boolean {
    return this.state === 'won';
  }

  update(): void {
    const { boss, player } = this;
    if (!boss) return;
    if (this.state === 'waiting' && player.alive && player.x > this.room.left + 46 && player.x < this.room.right) this.begin(boss);
    if (this.state !== 'on') return;
    this.showName({ name: boss.kind.name, left: boss.lettersLeft });
    if (boss.gone) this.end();
  }

  private begin(boss: Boss): void {
    const { scene, player, room } = this;
    this.state = 'on';
    this.entrance.move(true);
    player.heal();
    // Nothing takes him back through the closed door.
    player.forgetPast();
    // The walls do not reach higher than the page, but nobody gets over them.
    player.body.setBoundsRectangle(new Phaser.Geom.Rectangle(room.left, -2000, room.right - room.left, 4000));
    const { main } = scene.cameras;
    main.stopFollow();
    main.pan((room.left + room.right) / 2, Math.max(VIEW_H / 2, room.floor + BELOW - VIEW_H / 2), 450, 'Sine.easeInOut');
    boss.wake();
  }

  private end(): void {
    const { scene } = this;
    this.state = 'won';
    scene.time.delayedCall(1100, () => {
      this.showName(undefined);
      this.exit.move(false);
      this.entrance.move(false);
      this.player.body.setBoundsRectangle(null!);
      this.lookAtHim();
    });
  }

  private showName(health: BossHealth | undefined): void {
    const before: BossHealth | undefined = this.scene.registry.get('boss');
    if (before?.name !== health?.name || before?.left !== health?.left) this.scene.registry.set('boss', health);
  }
}
