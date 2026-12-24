import type Phaser from 'phaser';
import { DUEL } from './config';
import { parryRing, shake, spark } from './effects';
import { BODY_W, type Player } from './Player';
import { sound } from './sound';

/** Two stick men against each other: whatever one of them hits with reaches the other. */
export class Duel {
  constructor(
    private scene: Phaser.Scene & { freeze(ms: number): void },
    private men: [Player, Player],
  ) {
    const [a, b] = men;
    a.rival = b;
    b.rival = a;
  }

  /** Runs after both have moved, so neither of them is first. */
  step(): void {
    const [a, b] = this.men;
    if (!a.alive || !b.alive) return;
    this.keepApart(a, b);
    const hits = [a.hitNow, b.hitNow];
    if (!hits[0] && !hits[1]) return;
    const later = b.swingAge - a.swingAge;
    if (Math.abs(later) < DUEL.same && a.swingMeets(b.middle) && b.swingMeets(a.middle)) return this.clash(a, b);
    // Whoever swung later goes first, so an answer in time is the parry, and not the swing it answers.
    const turns = [() => hits[0] && this.hit(b, a, hits[0]), () => hits[1] && this.hit(a, b, hits[1])];
    if (later < 0) turns.reverse();
    for (const turn of turns) turn();
  }

  private hit(from: Player, him: Player, strike: NonNullable<Player['hitNow']>): void {
    const result = him.sufferFrom(from, strike);
    if (result !== 'safe') this.scene.freeze({ parried: 110, blocked: 40, hurt: 100 }[result]);
  }

  /** Both swing in the same moment: nobody is hit, and both are thrown back. */
  private clash(a: Player, b: Player): void {
    a.stumble(b.x, DUEL.clashTime, DUEL.clash);
    b.stumble(a.x, DUEL.clashTime, DUEL.clash);
    const [x, y] = [(a.x + b.x) / 2, (a.middle.y + b.middle.y) / 2];
    sound.play('parry');
    parryRing(this.scene, x, y);
    spark(this.scene, x, y, 1.5);
    shake(this.scene, 4, 120);
    this.scene.freeze(80);
  }

  /** They can run past each other, but not stand in the same spot. */
  private keepApart(a: Player, b: Player): void {
    const dx = b.x - a.x;
    if (Math.abs(dx) >= BODY_W || Math.abs(a.y - b.y) > 50) return;
    const way = Math.sign(dx) || 1;
    a.body.velocity.x -= way * DUEL.apart;
    b.body.velocity.x += way * DUEL.apart;
  }
}
