// Made-up players for the fencer to practise on. They fight roughly like people do: they see things late,
// miss some of them, aim a bit beside the target, and everyone has a habit.

const between = (a, b) => a + Math.random() * (b - a);
const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
const chance = (share) => Math.random() < share;
const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

/** `late` is how many steps of 1/60 second they need to see something, `misses` how many attacks they do not see coming. */
const SKILLS = {
  beginner: { late: [20, 27], misses: 0.5, parries: 0.15, quick: 0.35, aim: 34, jumps: 0.5 },
  average: { late: [16, 21], misses: 0.28, parries: 0.35, quick: 0.6, aim: 22, jumps: 0.8 },
  good: { late: [13, 17], misses: 0.1, parries: 0.5, quick: 0.85, aim: 12, jumps: 1 },
  expert: { late: [11, 14], misses: 0.03, parries: 0.55, quick: 1, aim: 7, jumps: 1 },
};

const HABITS = ['rush', 'rush', 'poke', 'poke', 'bait', 'bait', 'wait', 'jumpy', 'spam', 'guard', 'stand', 'flee'];

/** How near and how far they like to be with something that flies. */
const DISTANCE = { bow: [150, 420], bomb: [120, 230], slingshot: [60, 150], pencil: [70, 170], boomerang: [80, 200], yoyo: [80, 200] };

/** The rulers of the room: the middle of both lower ones, and the upper one. */
export const LEDGES = { low: [440, 880], lowY: 640, top: 660, topY: 520 };

export class MadeUpPlayer {
  down = new Set();
  press = () => {};
  holdsNoun = false;
  target = { x: 0, y: 0 };

  constructor(room) {
    this.room = room;
  }

  use(press) {
    this.press = press;
  }

  isDown(key) {
    return this.down.has(key);
  }

  /** `again`: another round, and still the same person. */
  start(skill, again = false) {
    Object.assign(this, SKILLS[skill], {
      habit: again ? this.habit : oneOf(HABITS),
      // With something that flies some stand on the upper ruler and shoot down.
      camps: again ? this.camps : chance(0.4),
      delay: Math.round(between(...SKILLS[skill].late)),
      memory: [],
      step: 0,
      run: 0,
      planEnds: 0,
      jumpHeld: 0,
      wait: 0,
      sawSwing: false,
      drawn: 0,
      // How much longer than usual they have seen him draw back.
      expects: again ? this.expects : 0,
      answer: undefined,
      error: { x: 0, y: 0 },
      misjudges: between(-12, 14),
    });
    this.down.clear();
    this.holdsNoun = false;
  }

  think(me) {
    const [thing] = me.rival.thrownThings;
    this.memory.push({ ...me.rival.look, drawsBack: me.rival.drawsBack, thing: thing && { x: thing.x, y: thing.y } });
    if (this.memory.length > this.delay + 1) this.memory.shift();
    this.step++;
    this.wait--;
    const my = me.look;
    const his = this.memory[0];
    for (const key of ['up', 'down']) this.down.delete(key);
    if (--this.jumpHeld <= 0) this.down.delete('jump');
    if (my.helpless > 0) return;
    this.react(me, my, his);
    if (me.aims) this.shoot(my, his);
    else this.fence(my, his);
  }

  go(way) {
    this.down.delete('left');
    this.down.delete('right');
    if (way) this.down.add(way > 0 ? 'right' : 'left');
  }

  jump(my, steps = 20) {
    if ((!my.grounded && !my.wall) || this.jumpHeld >= -4) return;
    this.down.add('jump');
    this.press('jump');
    this.jumpHeld = steps;
  }

  /** What they do when they see an attack. */
  react(me, my, his) {
    const far = Math.abs(his.x - my.x);
    const swings = his.swing > 0 || his.toCut > 0;
    if (swings && !this.sawSwing && far < his.reach + 40 && !chance(this.misses)) {
      const dice = Math.random();
      const kind = dice < this.parries ? 'parry' : dice < this.parries + 0.3 ? 'swing' : dice < this.parries + 0.6 ? 'back' : 'jump';
      // A parry has to come right before the hit.
      const early = { parry: 5, swing: 3 }[kind];
      const wait = early ? Math.max(0, his.toCut * 60 + this.expects * between(0, 1.6) - this.delay - early + (bell() * 2.2) / this.quick) : 0;
      this.answer = { kind, at: this.step + Math.round(wait + Math.random() * 2) };
    }
    this.sawSwing = swings;
    // They get used to how long he holds his sword back.
    if (his.drawsBack) this.drawn++;
    else if (this.drawn > 0) {
      if (his.swing > 0) this.expects += (Math.max(0, this.drawn - 12) - this.expects) * 0.35;
      this.drawn = 0;
    }
    // Sometimes they just guess that something comes.
    const near = far < his.reach + 25 && Math.abs(his.y - my.y) < 70 && his.helpless <= 0;
    if (!this.answer && near && chance((this.habit === 'guard' ? 0.06 : 0.012) * this.quick)) this.answer = { kind: 'parry', at: this.step };
    if (this.answer && this.step >= this.answer.at) {
      const { kind } = this.answer;
      this.answer = undefined;
      if (kind === 'parry') this.press('parry');
      else if (kind === 'swing' && !me.aims) this.press('noun');
      else if (kind === 'jump') this.jump(my, 22);
      else {
        this.run = his.x > my.x ? -1 : 1;
        this.planEnds = this.step + between(10, 24);
      }
    }
    const { thing } = his;
    if (thing && Math.hypot(thing.x - my.x, thing.y - my.y + 38) < 120 && chance(0.12 * this.quick)) {
      if (chance(0.4)) this.press('parry');
      else this.jump(my);
    }
  }

  /** With something that flies: keep away and shoot. */
  shoot(my, his) {
    const [near, wide] = DISTANCE[my.noun];
    const far = Math.abs(his.x - my.x);
    const side = his.x < my.x ? -1 : 1;
    if (this.camps) this.climb(my);
    else if (this.step >= this.planEnds) {
      if (far < near) {
        const space = side > 0 ? my.x - this.room.left : this.room.right - my.x;
        this.run = space > 70 ? -side : side;
        if (space <= 70) this.jump(my, 26);
      } else this.run = far > wide ? side : oneOf([0, 0, -1, 1]);
      this.planEnds = this.step + between(10, 30);
      if (chance(0.18 * this.jumps)) this.jump(my, between(8, 26));
    }
    this.go(this.run);
    // They aim where he will be.
    const lead = my.noun === 'bow' ? far / 780 : my.noun === 'bomb' ? 0.35 : 0.2;
    this.target = { x: his.x + his.vx * lead * this.quick + this.error.x, y: his.y - 34 + (his.grounded ? 0 : his.vy * lead * 0.3) + this.error.y };
    if (my.noun === 'yoyo') this.holdsNoun = far < 260;
    if ((far > wide + 90 && !this.camps) || this.wait > 0) return;
    this.press('noun');
    this.error = { x: bell() * this.aim, y: bell() * this.aim * 0.8 };
    this.wait = between(6, 16) / this.quick;
  }

  /** Up to the upper ruler, and there from one end to the other now and then. */
  climb(my) {
    const { low, lowY, top, topY } = LEDGES;
    const way = (x) => Math.sign(x - my.x);
    if (my.y <= topY + 6) {
      if (this.step < this.planEnds) return;
      const x = top + between(-75, 75);
      this.run = Math.abs(x - my.x) < 25 ? 0 : way(x);
      this.planEnds = this.step + Math.abs(x - my.x) / 5 + 1;
      if (this.run === 0) this.planEnds += between(10, 60);
      return;
    }
    this.planEnds = 0;
    if (my.y <= lowY + 6) {
      this.run = way(top);
      if (my.grounded && Math.abs(top - my.x) < 190) this.jump(my, 30);
      return;
    }
    const x = low.reduce((a, b) => (Math.abs(a - my.x) < Math.abs(b - my.x) ? a : b));
    this.run = Math.abs(x - my.x) < 30 ? 0 : way(x);
    if (my.grounded && Math.abs(x - my.x) < 70) this.jump(my, 30);
  }

  /** With something in the hand: get close enough and strike. */
  fence(my, his) {
    const { habit, down } = this;
    this.holdsNoun = false;
    const [dx, dy] = [his.x - my.x, his.y - my.y];
    const far = Math.abs(dx);
    const side = dx < 0 ? -1 : 1;
    const reach = my.reach + 12 + this.misjudges;
    if (this.step >= this.planEnds) {
      let time = between(8, 22);
      this.run = side;
      if ((his.helpless > 0 || his.health <= 1) && habit !== 'stand') this.run = side;
      else if (habit === 'wait' || habit === 'guard') {
        const dice = Math.random();
        this.run = far > reach + 70 ? side : far < reach + 10 ? (dice < 0.5 ? -side : 0) : dice < 0.35 ? side : 0;
      } else if (habit === 'poke') {
        this.run = far > reach - 4 && this.wait <= 6 ? side : -side;
        time = between(6, 16);
      } else if (habit === 'bait') {
        // Just outside of his lunge, and in right after it.
        this.run = far < 205 && his.sinceSwing < 0.3 && his.swing <= 0 ? side : far > 215 ? side : far < 165 ? -side : oneOf([0, side, -side]);
        time = between(4, 11);
      } else if (habit === 'jumpy') {
        if (far < 220 && chance(0.5 * this.jumps)) this.jump(my, between(12, 26));
      } else if (habit === 'stand') this.run = 0;
      else if (habit === 'flee') {
        // Away from him, and over him when there is a wall.
        const space = side > 0 ? my.x - this.room.left : this.room.right - my.x;
        this.run = space > 60 && far < 260 ? -side : far < 260 ? side : 0;
        if (far < 200 && chance(0.5 * this.jumps)) this.jump(my, 26);
      } else if (far <= reach - 14) this.run = chance(0.3) ? -side : 0;
      if (my.safe > 0.2 && habit !== 'stand' && habit !== 'flee' && chance(0.5)) this.run = side;
      if (dy < -70 && far < 130 && my.grounded && chance(0.6 * this.jumps)) this.jump(my, 26);
      if (dy > 70 && my.grounded && chance(0.5)) {
        down.add('down').add('jump');
        this.press('jump');
        this.jumpHeld = 3;
      }
      if (chance(0.06 * this.jumps)) this.jump(my, between(8, 24));
      this.planEnds = this.step + time;
    }
    this.go(this.run);
    if (dy < -62 && far < 44) down.add('up');
    else if (!my.grounded && dy > 30 && far < 40) down.add('down');
    const lands = down.has('up')
      ? dy > -66 - my.reach
      : down.has('down')
        ? dy < my.reach + 60
        : far < reach && dy > -110 && dy < 40 && (my.noun === 'scythe' || my.facing === side);
    if (!lands || this.wait > 0 || my.swing > 0) return;
    const opening = his.helpless > 0 || his.guardRest > 0.3 || his.sinceSwing < 0.15;
    const eager = { spam: 0.6, guard: opening ? 0.5 : 0.035, wait: opening ? 0.5 : 0.035, bait: opening ? 0.7 : 0.05 }[habit] ?? 0.14;
    if (!chance(eager * this.quick + 0.02)) return;
    this.press('noun');
    this.wait = habit === 'spam' ? 2 : between(8, 30) / this.quick;
  }
}
