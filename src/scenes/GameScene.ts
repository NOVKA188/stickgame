import Phaser from 'phaser';
import type { Actor } from '../Actor';
import { Boss } from '../Boss';
import { BOSS_CLASSES } from '../bosses';
import { InkSurface, Wind } from '../air';
import { Box } from '../Box';
import { ADJECTIVES, DUEL, RES, TILE, VIEW_H, VIEW_W, WORN } from '../config';
import { Crack } from '../Crack';
import { Hands, type Controls } from '../controls';
import { cursor } from '../cursor';
import { Duel } from '../Duel';
import { crossOut, dust, scraps, snapWord, spark } from '../effects';
import { Fencer } from '../Fencer';
import { BELOW, Fight } from '../Fight';
import { FILM_KIND, Projector, Recorder, type Film } from '../film';
import { films } from '../films';
import { grudge } from '../grudge';
import { Head } from '../Head';
import { cellAt, gridOf, letterAt, level, placesOf, ROWS, WORLD_H } from '../level';
import { MOB_CLASSES, type Arena, type Mob } from '../Mob';
import { isBoss, MOBS, type MobKind } from '../mobs';
import type { NounId } from '../nounArt';
import { pageCount, pageTexture } from '../pages';
import { PAGE_W } from '../paper';
import { Player } from '../Player';
import { Shot, type ShotPlan } from '../Shot';
import { sound } from '../sound';
import { drawSome, forgetStances } from '../stances';
import { StickyNote } from '../StickyNote';
import { handwriting } from '../ui';
import { SMALL, words, WORDS, type Word } from '../words';

/** How far the camera looks ahead of him in the direction he faces. */
const LOOK_AHEAD = 70;
/** After so many steps the film of a duel is saved, so not much is lost if the page is closed. */
const SAVES_EVERY = 120;
/** Paper white, for fading out and in. */
const WHITE = [251, 247, 236] as const;

interface Pickup {
  word: Word;
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  /** The secret place it lies at. */
  secret?: string;
  /** He cannot pick it up yet. */
  falling?: boolean;
}

const wordOf = (id: string) => WORDS.find((word) => word.id === id);

export class GameScene extends Phaser.Scene implements Arena {
  player!: Player;
  mobs: Mob[] = [];
  private shots: Shot[] = [];
  /** Only in levels that end with a boss. */
  private fight?: Fight;
  /** The other stick man, in a duel. */
  private fencer?: Fencer;
  private head?: Head;
  /** Films the duel, and when it began. */
  private recorder?: Recorder;
  private filmed = { id: 0, noun: 'sword' as NounId };
  /** Shows the film of a duel. */
  private projector?: Projector;
  /** Milliseconds that time still stands still. */
  private frozen = 0;
  private over = false;
  private leaving = false;
  private respawn = { x: 0, y: 0 };
  private cracks: Crack[] = [];
  private solid!: Phaser.Tilemaps.TilemapLayer;
  private rulers!: Phaser.Tilemaps.TilemapLayer;
  private notes: StickyNote[] = [];
  private boxes: Box[] = [];
  private ink!: InkSurface;
  private wind!: Wind;
  private pickups: Pickup[] = [];
  private lookAhead = 0;
  /** The word he stands at while he has no room for it. */
  private refused?: Pickup;

  constructor() {
    super('game');
  }

  /**
   * `from` is -1 when he comes back from the next level: then he starts at the end of this one, and its boss is gone.
   * `film` is a duel that he only watches.
   */
  create({ from = 1, film }: { from?: number; film?: Film }): void {
    const { respawns, arena } = level;
    this.respawn = respawns[from < 0 ? respawns.length - 1 : 0];
    this.lookAhead = LOOK_AHEAD * from;
    this.leaving = false;
    level.reset(from > 0);
    for (let page = 0; page < pageCount(); page++) {
      this.add.image(page * PAGE_W, 0, pageTexture(this, page)).setOrigin(0).setScale(1 / RES);
    }
    this.pickups = [];
    this.refused = undefined;
    for (const word of WORDS) if (!words.isFound(word) || words.isBroken(word)) this.placeWord(word);
    this.fillSecrets();
    this.boxes = placesOf('*').map(({ x, y }) => {
      const place = `box:${level.index}:${x}:${y}`;
      return new Box(this, x, y, words.isEmptied(place), () => this.unpack(place, x, y));
    });
    words.on('break', this.onBreak, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      words.off('break', this.onBreak, this);
      cursor.off('escape', this.openMenu, this);
      cursor.off('away', this.openWords, this);
    });

    // Walls on the left and right only: he can jump above the page and fall off the bottom.
    this.physics.world.setBounds(0, 0, level.width, WORLD_H, true, true, false, false);

    forgetStances(this, [...words.foundOf('noun').map(({ id }) => id as NounId), ...(level.duel ? (['sword'] as const) : [])]);
    const projector = film && new Projector(film.data, film.info);
    this.projector = projector;
    const { fury } = film?.info ?? grudge;
    const head = level.duel && !film ? new Head(fury) : undefined;
    if (head) head.habits = [...grudge.habits];
    this.head = head;
    this.recorder = head && new Recorder(new Hands(this), head);
    const controls: Controls[] | undefined = projector?.tapes ?? this.recorder?.listeners;
    this.player = new Player(this, this.respawn.x, this.respawn.y, controls?.[0]);
    this.player.facing = this.player.heading = from;
    this.fencer = controls && new Fencer(this, level.room.left + level.room.right - this.respawn.x, this.respawn.y, controls[1], fury);
    this.shots = [];
    this.mobs = MOBS.filter(({ id }) => from > 0 || !isBoss(id)).flatMap((kind) => {
      if (isBoss(kind.id)) {
        const BossClass = BOSS_CLASSES[kind.id];
        return placesOf(kind.letter).map(({ x, y }) => new BossClass(this, kind, x, y));
      }
      const MobClass = MOB_CLASSES[kind.id];
      return placesOf(kind.letter).map(({ x, y }) => new MobClass(this, kind, x, y, this.wordFor(kind, x, y)));
    });
    this.solid = this.collisionLayer('#');
    this.rulers = this.collisionLayer('-');
    for (const actor of [this.player, ...this.mobs, ...(this.fencer ? [this.fencer] : [])]) this.standOnPlatforms(actor);
    this.notes = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < level.cols; col++) {
        if (letterAt(col, row) !== 'n' || letterAt(col - 1, row) === 'n') continue;
        let long = 1;
        while (letterAt(col + long, row) === 'n') long++;
        this.notes.push(new StickyNote(this, col, row, long, this.rulers));
      }
    }
    this.ink = new InkSurface(this);
    this.wind = new Wind(this);
    const boss = this.mobs.find((mob) => mob instanceof Boss);
    this.registry.set('boss', undefined);
    if (this.fencer) this.beginDuel(this.fencer);
    this.fight = arena && new Fight(this, this.player, boss, this.solid, arena, () => this.followHim());
    this.cracks = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < level.cols; col++) if (letterAt(col, row) === 'x') this.cracks.push(new Crack(this, col, row));
    }
    this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, (dt: number) => {
      this.breakBlocks();
      for (const note of this.notes) note.step(dt, this.player);
    });
    this.frozen = 0;
    this.over = false;
    this.physics.world.resume();

    this.cameras.main.setBounds(0, 0, level.width, WORLD_H).setZoom(RES);
    if (level.duel) this.cameras.main.centerOn((level.room.left + level.room.right) / 2, level.room.floor + BELOW - VIEW_H / 2);
    else this.followHim();

    const keyboard = this.input.keyboard!;
    keyboard.on('keydown-R', () => this.restart());
    keyboard.on('keydown-B', this.openWords, this);
    keyboard.on('keydown-ESC', this.openMenu, this);
    // The mouse stays in the game until Esc. If the browser did not take it when he pressed Play, a click does it.
    const takeCursor = () => !film && cursor.lock();
    this.input.on(Phaser.Input.Events.POINTER_DOWN, takeCursor);
    this.input.on(Phaser.Input.Events.POINTER_DOWN_OUTSIDE, takeCursor);
    cursor.on('escape', this.openMenu, this);
    cursor.on('away', this.openWords, this);
    if (!this.scene.isActive('hud')) this.scene.launch('hud');
  }

  /** Nothing opens while another page is on top. */
  private openMenu(): void {
    if (!this.scene.isActive()) return;
    if (this.over && level.index > 0 && !level.duel) return this.backToStart(true);
    cursor.free();
    this.scene.pause();
    this.scene.launch('menu', { overGame: true, page: this.projector ? 'films' : 'contents' });
  }

  /** The words menu. It also opens when he goes to another window, so nothing happens to him. */
  private openWords(): void {
    if (!this.scene.isActive() || this.over || this.projector) return;
    this.scene.pause();
    this.scene.launch('equip');
  }

  /** He and the fencer hit each other, until one has no letters left. */
  private beginDuel(fencer: Fencer): void {
    const duel = new Duel(this, [this.player, fencer]);
    fencer.facing = -1;
    fencer.heal();
    const { recorder, projector } = this;
    const men = [this.player, fencer];
    this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, () => {
      const goesOn = men.every(({ alive }) => alive);
      duel.step();
      if (!goesOn) return;
      projector?.step(men);
      recorder?.step(men);
      if (recorder && recorder.steps % SAVES_EVERY === 0) this.saveFilm();
    });
    if (!recorder) return;
    // Whatever happens, what he has fought so far is not lost.
    this.filmed = { id: Date.now(), noun: words.inSlot('noun')?.id as NounId };
    films.keep();
    const save = () => this.saveFilm();
    window.addEventListener('pagehide', save);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('pagehide', save);
      save();
    });
  }

  /** Every duel is filmed, and kept in the browser. */
  private saveFilm(): void {
    const { recorder, player, fencer } = this;
    // Less than a second is not a duel.
    if (!recorder || !fencer || recorder.steps < 60) return;
    const result = !fencer.alive ? 'won' : !player.alive ? 'lost' : 'quit';
    const { steps, data } = recorder;
    void films.save({ ...this.filmed, kind: FILM_KIND, fury: grudge.fury, result, steps, letters: [Math.max(0, player.health), Math.max(0, fencer.health)] }, data);
  }

  /** One of them is crossed out. A moment later the next round begins. */
  private endDuel(loser: Player): void {
    this.over = true;
    this.saveFilm();
    this.recorder = undefined;
    if (this.head) grudge.add(loser !== this.fencer, this.head.habits);
    this.freeze(160);
    sound.play('kill');
    this.time.delayedCall(420, () => crossOut(this, loser.x, loser.y - 16, 90, 50));
    this.time.delayedCall(DUEL.pause, () => {
      if (this.projector) return this.openMenu();
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.restart());
      this.cameras.main.fadeOut(300, ...WHITE);
    });
  }

  private followHim(): void {
    this.cameras.main
      .startFollow(this.player.view, false, 0.14, 0.12, -this.lookAhead, VIEW_H * 0.12)
      .setDeadzone(VIEW_W * 0.04, VIEW_H * 0.12);
  }

  update(_time: number, delta: number): void {
    const { player, fencer } = this;
    player.update(delta);
    fencer?.update(delta);
    for (const mob of this.mobs) {
      mob.update(delta);
      if (mob.y > WORLD_H + 2 * TILE) mob.gone = true;
    }
    drawSome(3);
    if (!this.physics.world.isPaused) this.moveShots(delta);
    for (const box of this.boxes) box.update(delta, player);
    this.ink.update();
    this.wind.update(delta);
    this.fight?.update();
    for (const mob of this.mobs) if (mob.gone) mob.destroy();
    this.mobs = this.mobs.filter((mob) => !mob.gone);

    const { x, y } = player.view;
    for (const point of level.respawns) if (point.x <= x && point.x > this.respawn.x) this.respawn = point;
    if (y > WORLD_H + 3 * TILE && player.alive) this.fellOff();
    const loser = fencer && [player, fencer].find(({ alive }) => !alive);
    if (loser && !this.over) this.endDuel(loser);
    // The film of a duel that was not finished ends like that.
    if (this.projector?.over && !this.over) {
      this.over = true;
      this.time.delayedCall(500, () => this.openMenu());
    }
    if (!player.alive && !this.over) this.lose();
    if (player.alive && !this.leaving) this.turnPage();

    const { thrown } = player;
    const near = this.pickups.filter((p) => {
      if (p.falling) return false;
      const half = p.image.displayWidth / 2;
      if (thrown && Math.abs(p.x - thrown.x) < half + 12 && Math.abs(p.y - 8 - thrown.y) < 30) return true;
      return Math.abs(p.x - x) < half && p.y > y - 74 && p.y < y + 14;
    });
    const taken = near.find((p) => words.hasRoomFor(p.word));
    if (taken && player.alive) this.pickUp(taken);
    const refused = taken ? undefined : near[0];
    if (refused !== this.refused) {
      this.refused = refused;
      if (refused) {
        sound.play('full');
        // The number of words on the screen shakes its head.
        this.registry.events.emit('no-room');
      }
    }

    this.lookAhead = Phaser.Math.Linear(this.lookAhead, LOOK_AHEAD * player.heading, 1 - Math.exp(-delta / 350));
    this.cameras.main.followOffset.x = -this.lookAhead;

    // Time stops and goes on at the end of a frame, so the drawing stays in step with the physics.
    if (this.frozen > 0) {
      if (this.physics.world.isPaused) this.frozen -= delta;
      else this.physics.world.pause();
    } else if (this.physics.world.isPaused) this.physics.world.resume();
  }

  freeze(ms: number): void {
    this.frozen = Math.max(this.frozen, ms);
  }

  shoot(from: Mob, plan: ShotPlan): void {
    sound.play('shoot');
    this.shots.push(new Shot(this, from, plan));
  }

  /** Some enemies wear a word. The very first one never does. */
  private wordFor(kind: MobKind, x: number, y: number): Word | undefined {
    const { chance, bigSize } = WORN;
    if (!kind.wears || Math.random() >= chance[Math.min(level.index, chance.length - 1)]) return undefined;
    if (level.index === 0 && x < PAGE_W) return undefined;
    // "BIG" only where there is room for it.
    const [half, height] = [(kind.width * bigSize) / 2, kind.height * bigSize];
    const fits = [-half, 0, half].every((dx) => [2, height / 2, height].every((up) => cellAt(Math.floor((x + dx) / TILE), Math.floor((y - up) / TILE)) !== '#'));
    return wordOf(Phaser.Utils.Array.GetRandom(kind.wears.filter((id) => id !== 'big' || fits)));
  }

  /** It may lose the word it wears, or one that its kind always has. The boss of a level always loses one. */
  beaten(mob: Mob): void {
    const { worn, kind, tagPlace } = mob;
    const luck = words.has('lucky') ? ADJECTIVES.luckyDrop : 1;
    if (worn?.id === 'double') this.split(mob);
    let word: Word | undefined;
    if (mob instanceof Boss) word = level.has(1) ? Phaser.Utils.Array.GetRandom(this.missingWords()) : undefined;
    else if (worn === SMALL) word = undefined;
    else if (worn && (worn.id === 'lucky' || Math.random() < WORN.drop * luck)) word = worn;
    else {
      const drop = kind.drops?.find(({ word: id, chance }) => words.needs(wordOf(id)!) && Math.random() < chance * luck);
      word = drop && wordOf(drop.word);
    }
    if (!word || !words.needs(word) || this.pickups.some((pickup) => pickup.word === word)) return;
    sound.play('drop');
    this.letFall(word, tagPlace.x, tagPlace.y);
  }

  /** One with "double" becomes two small ones. They jump apart. */
  private split({ kind, x, y }: Mob): void {
    if (isBoss(kind.id)) return;
    const MobClass = MOB_CLASSES[kind.id];
    for (const side of [-1, 1]) {
      const free = cellAt(Math.floor((x + side * (kind.width / 2 + 14)) / TILE), Math.floor((y - 10) / TILE)) !== '#';
      const small = new MobClass(this, kind, free ? x + side * 16 : x, y, SMALL);
      this.standOnPlatforms(small);
      small.jumpOut(side);
      this.mobs.push(small);
    }
  }

  /** Words he does not have, and that lie nowhere. The sword and the slide have their own places. */
  private missingWords(): Word[] {
    return WORDS.filter((word) => !word.letter && words.needs(word) && !this.pickups.some((pickup) => pickup.word === word));
  }

  /** What is in a box: a noun, or an adjective when he has seen them all. With nothing left to find it is all his letters. */
  private unpack(place: string, x: number, y: number): void {
    words.empty(place);
    const missing = this.missingWords();
    const word = Phaser.Utils.Array.GetRandom(missing.filter(({ type }) => type === 'noun')) ?? Phaser.Utils.Array.GetRandom(missing.filter(({ type }) => type === 'adjective'));
    if (word) this.letFall(word, x, y - 40);
    else {
      this.player.heal();
      scraps(this, x, y - 40, 8);
    }
  }

  private fillSecrets(): void {
    for (const { x, y } of placesOf('?')) {
      const secret = `${level.index}:${x}:${y}`;
      const word = Phaser.Utils.Array.GetRandom(this.missingWords());
      if (word && !words.isEmptied(secret)) this.layDown(word, x, y - 18, { secret });
    }
  }

  /** A word flies up and lands on the nearest ground. */
  private letFall(word: Word, x: number, y: number): void {
    const place = this.groundBelow(x, y);
    const pickup = this.layDown(word, x, y, { falling: true });
    const { image } = pickup;
    const time = 240 + Math.sqrt(Math.max(0, place.y - y)) * 24;
    this.tweens.killTweensOf(image);
    this.tweens.add({ targets: image, x: image.x + place.x - x, duration: 200 + time });
    this.tweens.add({ targets: image, y: image.y - 34, duration: 200, ease: 'Quad.out' });
    this.tweens.add({
      targets: image,
      y: image.y + place.y - 18 - y,
      delay: 200,
      duration: time,
      ease: 'Bounce.out',
      onComplete: () => {
        Object.assign(pickup, { x: place.x, y: place.y - 18, falling: false });
        this.bob(image);
      },
    });
  }

  /** The nearest place to stand on, straight below if there is one. */
  private groundBelow(x: number, y: number): { x: number; y: number } {
    const col = Math.floor(x / TILE);
    for (let aside = 0; aside < 14; aside++) {
      for (const c of [col - aside, col + aside]) {
        for (let row = Math.max(0, Math.floor(y / TILE)); row < ROWS; row++) {
          if (!'#-'.includes(cellAt(c, row)) || cellAt(c, row - 1) === '#' || letterAt(c, row) === 'n') continue;
          // Not between pencil tips.
          if (letterAt(c, row - 1) === '^') break;
          return { x: aside ? (c + 0.5) * TILE : x, y: row * TILE };
        }
      }
    }
    return this.respawn;
  }

  private moveShots(delta: number): void {
    for (const shot of this.shots) {
      // Nothing of a beaten boss can hurt him any more.
      if (shot.shooter.gone && shot.shooter instanceof Boss) shot.splash();
      if (shot.gone) continue;
      const result = shot.update(delta, this.player, this.mobs);
      if (result) this.freeze({ parried: 100, hurt: 110, bounced: 45 }[result]);
    }
    this.shots = this.shots.filter((shot) => !shot.gone);
  }

  /** A fall off the page costs a letter. */
  private fellOff(): void {
    this.player.loseLetter();
    if (!this.player.alive) return;
    this.player.placeAt(this.respawn.x, this.respawn.y);
    this.cameras.main.fadeIn(260, ...WHITE);
  }

  /** No letters left: he loses all his words, and begins again at the first page of the notebook. */
  private lose(): void {
    this.over = true;
    // From now on, so nothing brings them back.
    words.startOver();
    level.remember(0);
    this.time.delayedCall(900, () => {
      if (level.index > 0) return this.backToStart();
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.restart());
      this.cameras.main.fadeOut(350, ...WHITE);
    });
  }

  /** Turns all the pages back to the first level, or to the menu. */
  private backToStart(toMenu = false): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.launch('turn', { way: -1, lost: true, toMenu });
  }

  /** From the start of this level, without words. When he lost it is the first level. */
  private restart(): void {
    if (this.leaving) return;
    if (level.duel) {
      this.scene.restart(this.projector ? { film: { info: this.projector.info, data: this.projector.data } } : {});
      return;
    }
    if (this.over && level.index > 0) return this.backToStart();
    words.startOver();
    this.scene.restart({});
  }

  /** Walking off the edge of the last page, or the first, goes to the next level or the one before. After the last level comes the menu. */
  private turnPage(): void {
    const { x, body } = this.player;
    const way = x > level.width - 14 ? 1 : x < 14 ? -1 : 0;
    if (way === 0 || !(way > 0 ? body.blocked.right : body.blocked.left)) return;
    if (level.has(way)) this.scene.launch('turn', { way });
    // He is through: the words are erased, and the menu opens.
    else if (way > 0) this.scene.launch('turn', { way });
    else return;
    this.leaving = true;
  }

  private breakBlocks(): void {
    const { player } = this;
    for (const strike of player.strikes) {
      const hit = this.cracks.filter((crack) => crack.hit(strike));
      if (!hit.length) continue;
      this.freeze(35);
      // It only carries him if it is still there.
      if (strike.carries && strike.aim === 'down' && hit.some((crack) => !crack.gone)) player.bounce();
    }
    for (const { gone, col, row } of this.cracks) {
      if (!gone) continue;
      level.breakBlock(col, row);
      this.solid.removeTileAt(col, row);
    }
    this.cracks = this.cracks.filter((crack) => !crack.gone);
  }

  /** The broken word can be found again where it was the first time. */
  private onBreak(word: Word): void {
    sound.play('snap');
    snapWord(this, this.player.x, this.player.y - 70, word);
    dust(this, this.player.x, this.player.y - 80, 8);
    this.placeWord(word);
  }

  /** Lays it at every place it has in the map. */
  private placeWord(word: Word): void {
    if (!word.letter || this.pickups.some((pickup) => pickup.word === word)) return;
    for (const place of placesOf(word.letter)) this.layDown(word, place.x, place.y - 18);
  }

  private layDown(word: Word, x: number, y: number, more: Partial<Pickup> = {}): Pickup {
    // Drawn as whole, also when it is the broken one that comes back.
    const image = handwriting(this, x, y, word.text, 32, { align: 'center' });
    this.bob(image);
    const pickup = { word, image, x, y, ...more };
    this.pickups.push(pickup);
    return pickup;
  }

  private bob(image: Phaser.GameObjects.Image): void {
    this.tweens.add({ targets: image, y: image.y - 7, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** The word jumps up and fades away. */
  private pickUp(pickup: Pickup): void {
    const { word, image, secret } = pickup;
    sound.play('word');
    spark(this, pickup.x, pickup.y - 10, 1.2);
    // The same word can wait in several places.
    for (const other of this.pickups) if (other.word === word && other !== pickup) other.image.destroy();
    this.pickups = this.pickups.filter((p) => p.word !== word);
    this.tweens.killTweensOf(image);
    this.tweens.add({
      targets: image,
      y: image.y - 60,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.out',
      onComplete: () => image.destroy(),
    });
    if (secret) words.empty(secret);
    words.collect(word);
  }

  private standOnPlatforms(actor: Actor): void {
    this.physics.add.collider(actor.box, this.solid);
    this.physics.add.collider(actor.box, this.rulers, undefined, (_box, tile) => actor.landsOnRuler((tile as Phaser.Tilemaps.Tile).pixelY));
  }

  /** An invisible tile layer that only exists for the physics engine. */
  private collisionLayer(kind: '#' | '-'): Phaser.Tilemaps.TilemapLayer {
    const map = this.make.tilemap({ data: gridOf(kind), tileWidth: TILE, tileHeight: TILE });
    if (!this.textures.exists('blank')) this.textures.createCanvas('blank', TILE, TILE);
    const tiles = map.addTilesetImage('blank', 'blank', TILE, TILE)!;
    const layer = map.createLayer(0, tiles, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    layer.setVisible(false);
    if (kind === '-') layer.forEachTile((tile) => tile.index === 0 && tile.setCollision(false, false, true, false));
    else layer.setCollision(0);
    return layer;
  }
}
