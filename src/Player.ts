import Phaser from 'phaser';
import { Actor, STEP_MS } from './Actor';
import { Arrow, type ArrowKind } from './Arrow';
import { Bomb } from './Bomb';
import { Boomerang } from './Boomerang';
import { ADJECTIVES, ADVERBS, ARROW, BACKSTAB, BALL, BOMB, BOOMERANG, BOUNCE_HEIGHT, COMBO_TIME, DUEL, FLOAT, FOLD, HEALTH, LINE, MOVE, NOUNS, PARRY, PULL, RES, SHIELD_REST, SLAM, SLIDE, SPIN, TERRAIN, TILE, UNDO, VANISH, WORN, YOYO, type NounKind, type NounSize } from './config';
import { ATTACKS } from './attacks';
import { Hands, type Controls, type Key } from './controls';
import { DrawnLine, lineKind, roomAround } from './DrawnLine';
import { afterImage, brokenGuard, bubbles, crack, dash, dust, erase, impact, parryRing, redraw, release, scraps, shake, spark, speedLine } from './effects';
import { airAt, cellAt, holds, isBlock, letterAt } from './level';
import type { Arena, Mob } from './Mob';
import { dizzyStars } from './mobArt';
import { drawFlyingBoomerang, drawFlyingYoYo, drawGlue, drawNoun, drawOpenUmbrella, drawPlane, drawSpikes, drawWhipping, drawWhirl, nounBox, OPEN, whipBox, type NounId, type Pull } from './nounArt';
import { Past, type Moment } from './Past';
import type { Pt } from './pencil';
import { showSmear, smearAt } from './smear';
import { sound } from './sound';
import { AIM_FRAMES, AIM_STEP, animFor, attackOf, BOW, drawingAt, momentOf, prepareStances, type Act, type AttackName } from './stances';
import { gripOf, STICKMAN_KEY, STICKMAN_ORIGIN } from './stickman';
import { aside, newSwing, type Aim, type Effects, type Flying, type Seek, type Strike } from './strike';
import { beside, reach, Thread } from './Thread';
import { drawnTexture } from './ui';
import { words as hisWords, type Word, type WordBook } from './words';
import { stretch, stringTexture, YoYo } from './YoYo';

export const BODY_W = 22;
const BODY_H = 66;
/** Height while sliding: fits under a ceiling one tile high. */
const SLIDE_H = 34;

/** Take-off speed that peaks at exactly this height. The first term makes up for moving in fixed steps. */
const PER_STEP = (MOVE.gravity * STEP_MS) / 2000;
const speedFor = (height: number) => PER_STEP + Math.sqrt(PER_STEP ** 2 + 2 * MOVE.gravity * height);
const JUMP_SPEED = speedFor(MOVE.jumpHeight);
const WALL_JUMP_SPEED = speedFor(MOVE.wallJumpHeight);
const BOUNCE_SPEED = speedFor(BOUNCE_HEIGHT);
const HIGH_BOUNCE_SPEED = speedFor(ADJECTIVES.bouncyHeight);
const LAUNCH_SPEED = speedFor(PARRY.launchHeight);
const RUBBER_SPEED = speedFor(TERRAIN.rubber);
const HIGH_RUBBER_SPEED = speedFor(TERRAIN.rubberHeld);
const BOMB_SPEED = speedFor(BOMB.throwsHim);
const PULL_UP_SPEED = speedFor(PULL.throwHeight);
const UNDO_UP_SPEED = speedFor(UNDO.throwHeight);

/** He throws and shoots from this far above his feet. */
const HAND = 44;

/** These work where the cursor is. The others hit with a swing. */
const AIMED: readonly (NounId | undefined)[] = ['boomerang', 'bow', 'bomb', 'slingshot', 'yoyo', 'pencil'];
/** He aims along these. */
const SHOOTS: readonly (NounId | undefined)[] = ['bow', 'slingshot'];

/** Nouns that he twirls around his hand, and how long one turn takes. */
const TWIRLED: readonly (NounId | undefined)[] = ['sword', 'dagger', 'spear', 'scythe', 'umbrella', 'boomerang', 'hammer', 'pencil'];
const TWIRL_TIME = 0.24;
/** A strike down that goes on until he lands stays at this moment. */
const PLUNGE_AT = 0.6;

/** What one can see of a stick man. All times are in seconds. */
export interface Look extends Pt {
  vx: number;
  vy: number;
  facing: number;
  grounded: boolean;
  /** The side of a wall right next to him, or 0. */
  wall: number;
  noun?: NounId;
  /** How far his noun reaches from the middle of his body, and how many letters it takes. */
  reach: number;
  letters: number;
  /** How far along his swing is, from 0 to 1, and how long until it cuts. */
  swing: number;
  toCut: number;
  aim?: Aim;
  sinceSwing: number;
  guarding: boolean;
  /** Until he can parry again. */
  guardRest: number;
  /** A hit or a parry has thrown him back, and for so long he can do nothing. */
  helpless: number;
  safe: number;
  health: number;
}

/** The stick man. */
export class Player extends Actor {
  /** Letters left in the health word. */
  health = HEALTH.word.length;

  protected figure: Phaser.GameObjects.Sprite;
  /** The noun in his hand. */
  private held: Phaser.GameObjects.Image;
  private holding = '';
  private openUmbrella: Phaser.GameObjects.Image;
  private spikes: Phaser.GameObjects.Image;
  /** What an attack leaves in the air. */
  private smear: Phaser.GameObjects.Image;
  /** The string of the yo-yo in his hand. */
  private string: Phaser.GameObjects.Image;
  private whirl: Phaser.GameObjects.Image;
  private guard: Phaser.GameObjects.Image;
  private glue: Phaser.GameObjects.Image;
  private stars: Phaser.GameObjects.Image;
  private sparks: Phaser.GameObjects.Image;
  /** What the verb "fold" makes of him. */
  private plane: Phaser.GameObjects.Image;

  // All of these are seconds left.
  private coyote = 0;
  private buffer = 0;
  private dropping = 0;
  private landing = 0;
  private swinging = 0;
  private strikeBuffer = 0;
  private sliding = 0;
  private verbBuffer = 0;
  private verbRest = 0;
  private parrying = 0;
  private parryBuffer = 0;
  /** After a parry that blocked nothing: until he can attack, and until he can parry again. */
  private parryRest = 0;
  private parryCooldown = 0;
  /** Holds the parry pose for a moment after a block. */
  private blocked = 0;
  private wallCoyote = 0;
  /** Keeps flying `lockWay`, whatever keys are held. */
  private lock = 0;
  /** A wall was hit this short ago with `wallSpeed`. */
  private wallHit = 0;
  private knocked = 0;
  private safe = 0;
  /** Glue from the ground or a sticky enemy holds his feet. */
  private stuck = 0;
  private strokeRest = 0;
  /** With "twice": he can do his verb once more for free. */
  private again = 0;
  /** Erased, with the verb "vanish". */
  private away = 0;
  private spinning = 0;
  /** Since the last hit of a spin, and since the spin began. */
  private beat = 0;
  private spun = 0;
  /** How high he is drawn right now: flat after a landing, long in a jump. It springs back. */
  private press = 1;

  /** Seconds left of a twirl. */
  private twirling = 0;
  /** Seconds until the shield is up again. */
  private shieldRest = 0;
  /** How far a shot throws the bow back, from 1 to 0. */
  private kick = 0;

  /** The number of the swing he is in. */
  private swing = 0;
  /** Which attack this is, and how many came right before it. */
  private move: AttackName = 'side0';
  private combo = 0;
  /** Seconds since this attack began, and since the last one was over. */
  private swung = 0;
  /** So many seconds he draws his noun back before every swing. Then he lunges forward with it. */
  protected warns = 0;
  /** So long he has to wait between two swings. */
  protected rests = 0;
  private sinceSwing = 9;
  /** So long he draws back for this swing. */
  private windUp = 0;
  /** His rival is too near for a lunge. */
  private short = false;
  /** How long he has been holding his noun drawn back. */
  private heldBack = 0;
  /** This swing did not come right after another one, so it can parry. */
  private fresh = false;
  /** How far the dust and the cracks of this attack are: before the cut, in it, after it. */
  private mark = 0;
  /** How long this swing takes. */
  private swingTime = 1;
  /** This strike down goes on until it hits something: a hammer that slams, or something bouncy. */
  private plunging = false;
  /** The boomerang while it is on its way. */
  thrown?: Boomerang;
  /** Arrows, and the bomb. */
  private flying: Flying[] = [];
  private bomb?: Bomb;
  /** Seconds until he has the next bomb, or new paper balls. */
  private rest = { bomb: 0, slingshot: 0 };
  private yoyo?: YoYo;
  /** What he drew with the pencil, and how often he can do that before he lands on the page. */
  private lines: DrawnLine[] = [];
  private linesLeft = LINE.inAir;
  private released = true;
  /** What the hammer does to the ground around him. */
  private shock?: { swing: number; left: number };
  /** "vanish dangerously": what is around him when he comes back. */
  private burst?: { swing: number; left: number };
  private floating = false;
  private strikeAim: Aim = 'side';
  /** Where the cursor is, and which way that is from his hand. */
  private target: Pt = { x: 0, y: 0 };
  private way: Pt = { x: 1, y: 0 };
  /** The way he goes. He can aim the other way meanwhile. */
  heading = 1;
  /** The other stick man, in a duel. */
  rival?: Player;
  /** The last swings of his rival that reached him. */
  private hitBy: number[] = [];
  /** Seconds that he sees stars, because his swing was parried. */
  private dizzy = 0;
  /** The noun of the number key he pressed. He changes to it as soon as this swing is over. */
  private wanted?: Word;
  /** Where the last hit came from that he blocked. */
  private blockedFrom: Pt = { x: 0, y: 0 };
  private lockWay = 1;
  private wallSpeed = 0;
  /** The speed he had when this step began. */
  private lastSpeed = 0;
  private diving = false;
  /** One verb per jump. The ground, a wall, a bounce or a parry gives it back. */
  private canDive = true;
  private sinceLine = 0;
  private slideWay = 1;
  private slideSpeed = SLIDE.speed;
  /** The adverb this use of the verb started with. */
  private how?: string;
  /** This use took one off the verb. */
  private paid = false;
  /** "vanish forever": he walks around erased. */
  private ghost = false;
  /** Where he will be drawn again. */
  private goal: Pt = { x: 0, y: 0 };
  private spinSwing = 0;
  private slideSwing = 0;
  /** Seconds he keeps going up, with "upwards". */
  private rising = 0;
  /** Seconds since the slide started. */
  private slid = 0;
  private low = false;
  private jumping = false;
  private grounded = false;
  /** The letter of the block he stands on. */
  private ground = '';
  private swimming = false;
  private windy = false;
  /** The last swing that bounced him off pencil tips. */
  private tipSwing = 0;
  /** How much he has bitten off with a hungry noun. */
  private hunger = 0;
  private airSpeed = 0;
  /** The side of the last wall he touched: 1 = right, -1 = left. */
  private wall = 1;
  private clinging = false;
  /** A paper plane, with the verb "fold": where it points, in degrees, how fast it is, and how many seconds it still flies. */
  private folded = false;
  private nose = 0;
  private pace = 0;
  private flight = 0;
  private sinceDash = 0;
  /** The thread of the verb "pull", how long it has been pulling, and how close he was one step before. */
  private thread?: Thread;
  private pulled = 0;
  private distance = 0;
  /** Seconds that something was in his way. */
  private stalled = 0;
  /** "pull forever": he hangs there. */
  private hangs = false;
  private pullSwing = 0;
  /** Seconds that the verb "undo" still takes, and what it goes back through. */
  private undoing = 0;
  private past = new Past(UNDO.remembers * 60);
  private undone?: Moment;
  /** The most letters he had on his way back. */
  private had = 0;
  /** An electric enemy hit him: seconds until he can use his noun again. */
  private numbed = 0;
  /** How fast a magnetic enemy pulls him. */
  private dragged = 0;
  private blinking = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    feetY: number,
    readonly controls: Controls = new Hands(scene),
    protected words: WordBook = hisWords,
  ) {
    super(scene, x, feetY, BODY_W, BODY_H);

    this.held = scene.add.image(0, 0, '__WHITE').setVisible(false);
    this.openUmbrella = scene.add.image(0, 0, '__WHITE').setOrigin(OPEN.handX / OPEN.width, OPEN.handY / OPEN.height).setScale(1 / RES).setVisible(false);
    this.spikes = scene.add.image(0, 0, spikesTexture(scene)).setOrigin(20 / 80, 50 / 60).setScale(1 / RES).setVisible(false);
    this.smear = scene.add.image(0, 0, '__WHITE').setVisible(false);
    this.string = scene.add.image(0, 0, stringTexture(scene)).setOrigin(0, 0.5).setVisible(false);
    this.whirl = scene.add.image(0, -36, '__WHITE').setVisible(false);
    this.figure = scene.add
      .sprite(0, 0, STICKMAN_KEY)
      .setOrigin(STICKMAN_ORIGIN.x, STICKMAN_ORIGIN.y)
      .setScale(1 / RES);
    this.guard = scene.add.image(0, -38, guardTexture(scene)).setScale(1 / RES).setVisible(false);
    const glue = drawnTexture(scene, 'glue:feet', 70, 34, (pencil, ctx) => {
      ctx.translate(35, 28);
      drawGlue(pencil, 15);
    });
    this.glue = scene.add.image(0, 0, glue).setOrigin(0.5, 28 / 34).setScale(1 / RES).setVisible(false);
    this.stars = scene.add.image(0, -86, dizzyStars(scene, 0)).setScale(1 / RES).setVisible(false);
    this.sparks = scene.add.image(0, -40, sparksTexture(scene, 0)).setScale(1 / RES).setVisible(false);
    this.plane = scene.add.image(0, -17, '__WHITE').setVisible(false);
    this.view.add([this.smear, this.string, this.held, this.openUmbrella, this.figure, this.whirl, this.guard, this.spikes, this.glue, this.stars, this.sparks, this.plane]);
    this.holdNoun();
    this.words.on('change', this.holdNoun, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.words.off('change', this.holdNoun, this));

    controls.use(
      (what) => {
        if (what === 'jump') this.buffer = MOVE.jumpBuffer;
        if (what === 'verb') this.verbBuffer = MOVE.jumpBuffer;
        if (what === 'noun') this.strikeBuffer = MOVE.jumpBuffer;
        if (what === 'parry') this.parryBuffer = MOVE.jumpBuffer;
        if (what === 'feint') this.feint();
      },
      (number) => {
        this.wanted = this.words.foundOf('noun')[number - 1] ?? this.wanted;
      },
    );

    this.placeAt(x, feetY);
    this.showHealth();
  }

  landsOnRuler(tileTop: number): boolean {
    return this.dropping <= 0 && super.landsOnRuler(tileTop);
  }

  placeAt(x: number, feetY: number): void {
    this.folded = this.hangs = false;
    this.thread?.remove();
    this.thread = undefined;
    this.undoing = this.numbed = this.dragged = 0;
    this.undone = undefined;
    this.past.forget();
    this.setLow(false);
    super.placeAt(x, feetY);
    this.coyote = this.buffer = this.dropping = this.landing = this.airSpeed = 0;
    this.sliding = this.verbBuffer = this.verbRest = this.swinging = this.strikeBuffer = 0;
    this.parrying = this.parryBuffer = this.parryRest = this.parryCooldown = this.blocked = this.stuck = 0;
    this.strokeRest = this.again = this.away = this.spinning = 0;
    this.ghost = this.swimming = this.windy = false;
    this.ground = '';
    this.body.setAllowGravity(true);
    this.wallCoyote = this.lock = this.wallHit = this.lastSpeed = this.knocked = this.dizzy = 0;
    this.jumping = this.clinging = this.diving = this.plunging = this.floating = false;
    this.rising = 0;
    this.shock = this.burst = this.wanted = undefined;
    this.catchBoomerang();
    for (const thing of [...this.flying, ...this.lines]) thing.remove();
    this.flying = [];
    this.lines = [];
    this.twirling = this.shieldRest = this.kick = 0;
    this.canDive = true;
  }

  get alive(): boolean {
    return this.health > 0;
  }

  /** Everything of his that hurts right now. */
  get strikes(): Strike[] {
    const all = [this.strike, this.thrown?.strike, ...[...this.flying, ...this.lines].map((thing) => thing.strike), this.shockStrike(), this.slideStrike(), this.spinStrike(), this.burstStrike(), this.pullStrike(), this.undoStrike()];
    return all.filter((strike) => strike !== undefined);
  }

  /** He is erased right now: nothing can touch him. */
  get erased(): boolean {
    return this.away > 0;
  }

  /** What the noun in his hand hits, if he is in the middle of a swing. */
  get strike(): Strike | undefined {
    const noun = this.noun();
    const progress = this.swingProgress();
    if (!noun || AIMED.includes(noun) || this.swinging <= 0) return undefined;
    const [from, to] = NOUNS[noun].hits;
    if (progress < from || progress > to) return undefined;
    const { length, damage } = this.size(noun);
    const aim = this.strikeAim;
    const { x, y, facing } = this;
    const reach = length + 24;
    const { shape = 'arc' }: NounKind = NOUNS[noun];
    const ahead = { left: x - (facing > 0 ? 8 : reach), right: x + (facing > 0 ? reach : 8) };
    const area = {
      arc: {
        side: { ...ahead, top: y - 60 - length * 0.7, bottom: y },
        up: { left: x - 30, right: x + 30, top: y - 66 - length, bottom: y - 40 },
        down: { left: x - 26, right: x + 26, top: y - 24, bottom: y + length + 8 },
      },
      line: {
        side: { ...ahead, top: y - 62, bottom: y - 8 },
        up: { left: x - 16, right: x + 16, top: y - 66 - length, bottom: y - 40 },
        down: { left: x - 17, right: x + 17, top: y - 24, bottom: y + length * 0.8 },
      },
      round: {
        side: { left: x - reach, right: x + reach, top: y - 60 - length * 0.7, bottom: y },
        up: { left: x - 30 - length * 0.5, right: x + 30 + length * 0.5, top: y - 66 - length, bottom: y - 40 },
        down: { left: x - 26 - length * 0.5, right: x + 26 + length * 0.5, top: y - 66, bottom: y + length * 0.7 },
      },
    }[shape][aim];
    return { swing: this.swing, damage, aim, fromX: x, push: this.push(noun), effects: this.effects, carries: true, swats: noun === 'whip' || this.words.has('magnetic'), sneaky: noun === 'dagger', ...area };
  }

  /** What the adjective does to everyone his noun hits. */
  private get effects(): Effects {
    const has = (id: string) => this.words.has(id);
    return { sticky: has('sticky'), double: has('double'), burning: has('burning'), hungry: has('hungry'), electric: has('electric'), magnetic: has('magnetic'), lucky: has('lucky') };
  }

  private shockStrike(): Strike | undefined {
    if (!this.shock) return undefined;
    const { x, y } = this;
    const reach = this.words.has('big') ? SLAM.bigReach : SLAM.reach;
    const { damage } = this.size('hammer');
    const area = { left: x - reach, right: x + reach, top: y - 26, bottom: y + 5 };
    return { swing: this.shock.swing, damage, aim: 'side', fromX: x, push: this.push('hammer'), effects: this.effects, carries: false, ...area };
  }

  /** "slide dangerously" and "fold dangerously". */
  private slideStrike(): Strike | undefined {
    if (!this.low || this.how !== 'dangerously') return undefined;
    const { x, y, slideWay: way } = this;
    if (this.folded) {
      const [ahead, behind] = [48, 22];
      return { swing: this.slideSwing, damage: FOLD.damage, aim: 'side', fromX: x - way * 40, push: 1.2, effects: {}, carries: false, swats: true, left: x - (way > 0 ? behind : ahead), right: x + (way > 0 ? ahead : behind), top: y - SLIDE_H - 10, bottom: y + 8 };
    }
    const area = { left: x - (way > 0 ? 18 : 44), right: x + (way > 0 ? 44 : 18), top: y - SLIDE_H - 6, bottom: y + 4 };
    return { swing: this.slideSwing, damage: SLIDE.damage, aim: 'side', fromX: x - way * 40, push: 1.2, effects: {}, carries: false, ...area };
  }

  /** What a spin hits, all around him. */
  private spinStrike(): Strike | undefined {
    if (this.spinning <= 0) return undefined;
    const { x, y } = this;
    const noun = this.inHand ? this.noun() : undefined;
    const spiky = this.how === 'dangerously';
    const reach = this.spinReach();
    // A bomb or a bow is only something hard to hit with.
    const damage = (noun && !AIMED.includes(noun) ? this.size(noun).damage : 1) + (spiky ? 1 : 0);
    const area = { left: x - reach, right: x + reach, top: y - 74, bottom: y + 4 };
    return { swing: this.spinSwing, damage, aim: 'side', fromX: x, push: noun ? this.push(noun) : 1, effects: noun ? this.effects : {}, carries: false, swats: true, ...area };
  }

  private spinReach(): number {
    const noun = this.inHand ? this.noun() : undefined;
    return (noun ? Math.min(this.size(noun).length, 104) : SPIN.reach) + 26 + (this.how === 'dangerously' ? 12 : 0);
  }

  /** "pull dangerously": whoever is in his way, or what he pulls to him. */
  private pullStrike(): Strike | undefined {
    if (!this.thread?.holds || this.hangs || this.how !== 'dangerously') return undefined;
    const reach = 46;
    const { x, y } = this.onThread ? this.middle : this.thread.end;
    return { swing: this.pullSwing, damage: PULL.damage, aim: 'side', fromX: this.x, push: 1, effects: {}, carries: false, swats: true, left: x - reach, right: x + reach, top: y - reach, bottom: y + reach };
  }

  /** "undo dangerously": everyone on his way back. */
  private undoStrike(): Strike | undefined {
    if (this.undoing <= 0 || this.how !== 'dangerously') return undefined;
    const { x, y } = this.middle;
    return { swing: this.pullSwing, damage: UNDO.damage, aim: 'side', fromX: x, push: 1.3, effects: {}, carries: false, swats: true, left: x - 34, right: x + 34, top: y - 44, bottom: y + 40 };
  }

  private burstStrike(): Strike | undefined {
    if (!this.burst) return undefined;
    const { x, y } = this.middle;
    const { reach, damage } = VANISH;
    return { swing: this.burst.swing, damage, aim: 'side', fromX: x, push: 1.5, effects: {}, carries: false, swats: true, left: x - reach, right: x + reach, top: y - reach, bottom: y + reach * 0.7 };
  }

  get look(): Look {
    const noun = this.noun();
    const size = noun && this.size(noun);
    const swings = this.swinging > 0;
    return {
      x: this.x,
      y: this.y,
      vx: this.body.velocity.x,
      vy: this.body.velocity.y,
      facing: this.facing,
      grounded: this.grounded,
      wall: this.grounded || this.wallCoyote <= 0 ? 0 : this.wall,
      noun,
      reach: size ? size.length + 24 : 0,
      letters: size ? Math.min(DUEL.letters, size.damage) : 0,
      swing: swings ? this.swingProgress() : 0,
      toCut: noun && swings ? Math.max(0, NOUNS[noun].hits[0] * this.swingTime - this.swung) : 0,
      aim: swings ? this.strikeAim : undefined,
      sinceSwing: this.sinceSwing,
      guarding: this.parrying > 0,
      guardRest: Math.max(0, this.parryCooldown, this.parryRest),
      helpless: Math.max(0, this.knocked),
      safe: Math.max(0, this.safe),
      health: this.health,
    };
  }

  get swingsNow(): boolean {
    return this.swinging > 0;
  }

  /** The fencer, before he lunges. */
  get drawsBack(): boolean {
    return this.warns > 0 && this.swinging > 0 && this.swung < 0;
  }

  /** He could lunge now, and can also hold his sword back a bit longer. */
  get waits(): boolean {
    return this.drawsBack && !this.short && this.swung > -0.02 && this.heldBack < DUEL.holds;
  }

  /** Everything of his that is flying around. */
  get thrownThings(): readonly (Pt & { strike?: Strike })[] {
    return this.thrown ? [...this.flying, this.thrown] : this.flying;
  }

  /** The middle of his head in this drawing, and how far it is tilted. */
  protected get headPlace(): Pt & { angle: number } {
    return gripOf(this.figure.frame).head;
  }

  /** Middle of his body, where shots are aimed at. */
  get middle(): Pt {
    return { x: this.x, y: this.y - 38 };
  }

  /** The spot where his guard stopped the last hit, for the sparks. */
  get guardPoint(): Pt {
    const { x, y } = this.middle;
    const [dx, dy] = [this.blockedFrom.x - x, this.blockedFrom.y - y];
    const distance = Math.hypot(dx, dy) || 1;
    return { x: x + (dx / distance) * 30, y: y + (dy / distance) * 34 };
  }

  /** Whether he aims with the cursor. */
  get aims(): boolean {
    return AIMED.includes(this.noun());
  }

  /** Whether his verb goes to the cursor. */
  get pulls(): boolean {
    return this.words.has('pull');
  }

  /** A thread pulls him through the air. */
  private get onThread(): boolean {
    return this.thread?.holds === true && !this.thread.caught?.mob?.movable;
  }

  /** His verb moves him, not his legs. */
  private get carried(): boolean {
    return this.folded || this.onThread || this.undoing > 0;
  }

  /** Where his thread begins. */
  private get chest(): Pt {
    return { x: this.now.x, y: this.now.y - HAND };
  }

  private lookAtCursor(): void {
    this.target = this.controls.target;
    const [dx, dy] = [this.target.x - this.x, this.target.y - this.y + HAND];
    const far = Math.hypot(dx, dy);
    if (far > 8) this.way = { x: dx / far, y: dy / far };
    this.strikeAim = Math.abs(this.way.y) < 0.72 ? 'side' : this.way.y < 0 ? 'up' : 'down';
  }

  /** Turns to the cursor, unless that is straight above or below him. */
  private turnToCursor(): void {
    if (!this.clinging && Math.abs(this.way.x) > 0.12) this.facing = Math.sign(this.way.x);
  }

  /**
   * Something hits him from this spot. Tells whether he parried it, his umbrella kept it off, he was hurt, or could not be hurt.
   * A swing only parries somebody `armed`: with a noun in his hand.
   */
  takeHit(from: Pt, letters = 1, armed = false): 'parried' | 'blocked' | 'hurt' | 'safe' {
    if (!this.alive || this.safe > 0 || this.erased || this.undoing > 0 || (this.how === 'safely' && (this.low || this.spinning > 0 || this.onThread))) return 'safe';
    if (this.floating && this.isAbove(from)) {
      this.staySafe(0.3, false);
      sound.play('knock');
      spark(this.scene, this.x, this.y - 125, 0.7);
      return 'blocked';
    }
    if (this.parrying > 0) {
      this.parrying = 0;
      this.blocked = 0.2;
      // He looks at what he blocked, unless he is told to look the other way.
      if (this.direction() === 0 && Math.abs(from.x - this.x) > 6) this.facing = from.x < this.x ? -1 : 1;
      this.meet(from);
      return 'parried';
    }
    if (armed && this.swingMeets(from)) {
      this.meet(from);
      return 'parried';
    }
    if (this.shieldCovers(from)) {
      this.shieldRest = SHIELD_REST;
      this.blockedFrom = from;
      this.staySafe(0.4, false);
      if (!this.clinging) this.body.setVelocityX(-this.facing * 210);
      this.press = 0.88;
      sound.play('knock');
      this.jolt(2, 90);
      spark(this.scene, this.x + this.facing * 26, this.y - 40, 1);
      return 'blocked';
    }
    this.loseLetter(letters);
    this.jolt(5 + letters * 2, 240);
    const side = from.x < this.x ? -1 : 1;
    this.facing = side;
    this.knocked = HEALTH.knockTime;
    this.lock = 0;
    // Under a low ceiling he cannot be thrown back, he just keeps sliding.
    if (this.hasHeadroom()) {
      this.stopSlide();
      this.body.setVelocity(-side * 260, -300);
      this.jumping = false;
    }
    return 'hurt';
  }

  /** The page only shakes for what happens to him, never for what he does to others. */
  protected jolt(power: number, time: number): void {
    shake(this.scene, power, time);
  }

  /** He parried what comes from this spot, with his guard or with a swing. */
  private meet(from: Pt): void {
    this.blockedFrom = from;
    this.staySafe(PARRY.safeTime, false);
    if (!this.grounded) this.throwUp(LAUNCH_SPEED);
    sound.play('parry');
    this.jolt(3, 110);
    parryRing(this.scene, this.middle.x, this.middle.y);
    spark(this.scene, this.guardPoint.x, this.guardPoint.y, 1.3);
  }

  /** Whether his swing is a parry for what comes from this spot. The noun has to start to cut right now, and to that side. */
  swingMeets(from: Pt): boolean {
    const noun = this.noun();
    if (!noun || this.aims || this.swinging <= 0 || !this.fresh) return false;
    const { hits, shape }: NounKind = NOUNS[noun];
    const sinceCut = this.swung - hits[0] * this.swingTime;
    if (sinceCut < -PARRY.beforeCut || sinceCut > PARRY.afterCut) return false;
    const [dx, dy] = [from.x - this.middle.x, from.y - this.middle.y];
    const ahead = { side: shape === 'round' ? Math.abs(dx) : dx * this.facing, up: -dy, down: dy }[this.strikeAim];
    const aside = Math.abs(this.strikeAim === 'side' ? dy : dx);
    return ahead > -6 && aside <= Math.max(28, ahead * 1.6);
  }

  /** Seconds since he began to swing. */
  get swingAge(): number {
    return this.swung + this.windUp + this.heldBack;
  }

  /** He only pretended to swing: the noun he has drawn back comes down again. */
  private feint(): void {
    if (!this.drawsBack || this.swingAge < DUEL.feintAfter) return;
    this.swinging = 0;
    this.sinceSwing = this.rests - DUEL.feintRest;
  }

  /** What his rival hits him with right now, if it has not reached him before. */
  get hitNow(): Strike | undefined {
    return this.rival?.strikes.find(({ swing, left, top, right, bottom }) => !this.hitBy.includes(swing) && this.touches(left, top, right, bottom));
  }

  /** His rival hits him with this. */
  sufferFrom(rival: Player, strike: Strike): ReturnType<Player['takeHit']> {
    this.hitBy = [strike.swing, ...this.hitBy].slice(0, 6);
    const { swing, left, right, top, bottom, fromX, damage, sneaky } = strike;
    const byHand = swing === rival.strike?.swing;
    const behind = sneaky && this.facing === (this.x < fromX ? -1 : 1);
    const from = byHand ? rival.middle : { x: fromX, y: (top + bottom) / 2 };
    if (this.warns > 0 && this.swinging > 0 && this.facing === (from.x < this.x ? -1 : 1) && [...rival.thrownThings, ...rival.lines].some((thing) => thing.strike?.swing === swing)) {
      return this.knockAway(strike, from);
    }
    // Only an answer is a parry: his own swing has to be the later one.
    const answers = !byHand || rival.swingAge >= this.swingAge;
    const result = this.takeHit(from, Math.min(DUEL.letters, behind ? damage * BACKSTAB : damage), answers);
    strike.landed?.();
    if (result === 'hurt') {
      const x = Phaser.Math.Clamp((left + right) / 2, this.x - BODY_W / 2, this.x + BODY_W / 2);
      impact(this.scene, x, Phaser.Math.Clamp((top + bottom) / 2, this.y - BODY_H, this.y - 8), { x: Math.sign(this.x - fromX) || 1, y: 0 }, 0.8);
      if (strike.aim === 'down' && strike.carries) rival.bounce();
    }
    if (result === 'parried' && byHand) rival.stumble(this.x, DUEL.stagger);
    return result;
  }

  /** What flies at a drawn sword from the front does not get past it, and neither does a line of the pencil. */
  private knockAway(strike: Strike, from: Pt): 'blocked' {
    strike.landed?.();
    sound.play('knock');
    spark(this.scene, this.x + this.facing * 26, from.y, 0.8);
    return 'blocked';
  }

  /** He is thrown back, away from this spot, and cannot do anything for a moment. When that takes longer he sees stars. */
  stumble(fromX: number, time: number, speed = 230): void {
    this.swinging = this.parrying = this.strikeBuffer = this.parryBuffer = 0;
    this.plunging = false;
    this.knocked = time;
    this.dizzy = time > 0.3 ? time : 0;
    this.body.setVelocity((this.x < fromX ? -1 : 1) * speed, -110);
  }

  /** Whether his shield is up, and between him and this spot. */
  private shieldCovers(from: Pt): boolean {
    if (this.noun() !== 'shield' || this.shieldRest > 0 || this.low || this.spinning > 0) return false;
    const [dx, dy] = [(from.x - this.x) * this.facing, from.y - this.middle.y];
    return dx > -4 && Math.abs(dx) > Math.abs(dy) * 0.35;
  }

  /** Whether his open umbrella is between him and this spot. */
  private isAbove(from: Pt): boolean {
    const dx = from.x - this.middle.x;
    const dy = from.y - this.middle.y;
    return -dy / (Math.hypot(dx, dy) || 1) >= Math.cos(Phaser.Math.DegToRad(FLOAT.covers));
  }

  /** His strike down hit something that can carry him. */
  bounce(): void {
    sound.play('bounce');
    this.press = 1.2;
    this.body.setVelocityY(this.words.has('bouncy') ? -HIGH_BOUNCE_SPEED : -BOUNCE_SPEED);
    this.jumping = this.plunging = false;
    this.swinging = Math.min(this.swinging, this.swingTime * 0.3);
    this.canDive = true;
    this.staySafe(Math.max(this.safe, 0.1), this.blinking);
  }

  /** Something throws him high up. */
  throwUp(speed: number): void {
    this.body.setVelocityY(-speed);
    this.jumping = false;
    this.canDive = true;
  }

  /** For a moment he keeps flying this way, so holding the other way does not cancel a throw. */
  private holdCourse(way: number): void {
    this.lock = MOVE.wallJumpLock;
    this.lockWay = way;
  }

  /** For a film: he has so many letters now. */
  setLetters(count: number): void {
    if (this.health === count) return;
    this.health = count;
    this.showHealth();
  }

  /** His whole health word is written again. */
  heal(): void {
    this.health = HEALTH.word.length;
    this.showHealth();
  }

  /** A hungry noun bit something. Enough bites give him a letter back. */
  feed(damage: number): void {
    this.hunger = Math.min(this.hunger + damage, ADJECTIVES.hunger);
    if (this.hunger < ADJECTIVES.hunger || !this.alive || this.health >= HEALTH.word.length) return;
    this.hunger = 0;
    this.health++;
    sound.play('eat');
    spark(this.scene, this.x, this.y - 60, 0.9);
    this.showHealth();
  }

  /** He can hardly move for this long. */
  stick(time: number): void {
    this.stuck = time;
  }

  /** He cannot use his noun for this long. */
  numb(time: number): void {
    this.numbed = time;
    this.swinging = 0;
    sound.play('zap');
  }

  /** Something pulls him this way for a moment. */
  drag(speed: number): void {
    this.dragged = speed;
  }

  /** From now on "undo" does not go back any further than this. */
  forgetPast(): void {
    this.past.forget();
  }

  loseLetter(count = 1): void {
    if (!this.alive) return;
    this.health = Math.max(0, this.health - count);
    sound.play('hurt');
    if (!this.alive) sound.play('lose');
    this.press = 0.72;
    this.swinging = this.parrying = this.blocked = this.spinning = 0;
    this.plunging = false;
    this.staySafe(this.rival ? DUEL.safeTime : HEALTH.safeTime, true);
    this.showHealth();
  }

  private staySafe(time: number, blinking: boolean): void {
    this.safe = time;
    this.blinking = blinking;
  }

  /** The health word on the screen listens to this. */
  protected showHealth(): void {
    this.scene.registry.set('health', this.health);
  }

  protected step(dt: number): void {
    this.controls.think?.(this);
    const { body } = this;
    const wasGrounded = this.grounded;
    this.grounded = body.blocked.down;
    if (this.grounded && !wasGrounded) {
      if (this.airSpeed > 480) this.landing = 0.11;
      if (this.airSpeed > 260) {
        sound.play('land');
        this.press = 1 - Math.min(0.26, this.airSpeed / 3400);
        if (this.airSpeed > 600) for (const side of [-1, 1]) dust(this.scene, this.x + side * 10, this.y, 2);
      }
    }
    this.feelGround(wasGrounded);
    this.airSpeed = body.velocity.y;

    this.coyote = this.grounded ? MOVE.coyoteTime : this.coyote - dt;
    this.buffer -= dt;
    this.dropping -= dt;
    this.landing -= dt;
    if (this.swinging > 0 && this.swinging <= dt) this.endAttack();
    if (this.waits && this.controls.holdsNoun) this.heldBack += dt;
    else {
      this.swinging -= dt;
      if (this.swinging > 0 && this.swung < 0 && this.swung + dt >= 0) this.soundSwing();
      this.swung += dt;
    }
    this.sinceSwing = this.swinging > 0 ? 0 : this.sinceSwing + dt;
    this.twirling -= dt;
    this.shieldRest -= dt;
    this.kick = Math.max(0, this.kick - dt * 9);
    this.blocked -= dt;
    this.lock -= dt;
    this.wallHit -= dt;
    // A click while he gets a new bomb or new paper balls counts as soon as he has them.
    if (this.strikeBuffer <= 0 || !this.reloading) this.strikeBuffer -= dt;
    this.knocked -= dt;
    this.dizzy -= dt;
    this.safe -= dt;
    this.stuck -= dt;
    this.verbBuffer -= dt;
    this.verbRest -= dt;
    this.again -= dt;
    this.strokeRest -= dt;
    this.numbed -= dt;

    if (this.grounded || this.swimming) this.canDive = true;

    this.parry(dt);
    this.changeNoun();
    // Until it has left his hand it follows the cursor.
    if (this.aims && (this.swinging <= 0 || !this.released)) this.lookAtCursor();
    if (this.strikeBuffer > 0) this.useNoun();
    this.followStrike(dt);
    this.meetWall();
    const direction = this.direction();
    this.spin(dt);
    if (!this.undo(dt) && !this.vanish(dt, direction) && !this.pull(dt) && !this.fold(dt, direction) && !this.slide(dt, direction)) this.run(dt, this.parrying > 0 && this.grounded ? 0 : direction);
    if (this.warns > 0 && this.swinging > 0 && !this.short && this.swung >= 0 && this.swung < DUEL.lungeTime && this.strikeAim === 'side') body.setVelocityX(this.facing * DUEL.lunge);

    if (this.buffer > 0 && this.inControl() && !(this.erased && !this.ghost)) {
      if (this.swimming) this.swimUp();
      else if (this.isDown('down') && this.dropThroughRuler()) this.buffer = 0;
      else if (this.coyote > 0 && this.hasHeadroom()) this.jump();
      else if (this.coyote <= 0 && this.wallCoyote > 0 && !this.nearGround()) this.wallJump();
    }
    if (this.jumping && body.velocity.y >= 0) {
      this.jumping = false;
    } else if (this.jumping && !this.isDown('jump')) {
      body.setVelocityY(body.velocity.y * MOVE.jumpCut);
      this.jumping = false;
    }

    this.dragged = 0;

    this.touchWall(dt);
    // The world already pulls with MOVE.gravity, this is what comes on top.
    body.setGravityY(body.velocity.y > 0 && !this.grounded ? MOVE.fallGravity - MOVE.gravity : 0);
    const maxFall = this.clinging ? MOVE.wallSlideSpeed : this.spinning > 0 ? SPIN.fall : MOVE.maxFallSpeed;
    if (body.velocity.y > maxFall) body.setVelocityY(maxFall);
    this.float(dt);
    if (this.swimming && !this.low && !this.carried) this.sink(dt);
    else if (this.windy && !this.low && !this.erased && !this.carried) this.ride(dt);
    this.slipCorner(dt);
    this.lastSpeed = body.velocity.x;
    if (this.alive && !this.low && !this.erased && this.undoing <= 0) this.past.remember({ x: this.now.x, y: this.now.y, health: this.health, facing: this.facing, frame: this.figure.frame });

    this.sinceLine += dt;
    if (Math.abs(body.velocity.x) > MOVE.runSpeed * 1.2 && this.sinceLine > 0.05 && !this.folded) {
      this.sinceLine = 0;
      speedLine(this.scene, this.x - Math.sign(body.velocity.x) * 16, this.y - 8 - Math.random() * (this.low ? 22 : 52));
    }
    if (this.plunging && body.velocity.y > 400 && this.sinceLine > 0.035) {
      this.sinceLine = 0;
      speedLine(this.scene, this.x + (Math.random() - 0.5) * 44, this.y - 50 - Math.random() * 30, true);
    }
  }

  /** What the ground and the air around him do to him. */
  private feelGround(wasGrounded: boolean): void {
    const { body, scene } = this;
    const { x, y } = this.now;
    const col = Math.floor(x / TILE);
    const row = Math.round(y / TILE);
    this.ground = this.grounded ? ([0, -1, 1].map((way) => letterAt(Math.floor((x + way * (BODY_W / 2 - 1)) / TILE), row)).find(isBlock) ?? '') : '';
    // What he drew himself is under his feet, not the page.
    const line = this.grounded ? this.lines.find((drawn) => drawn.holdsHim) : undefined;
    if (line) this.ground = line.bouncy ? 'e' : '';
    else if (this.grounded) this.linesLeft = LINE.inAir;
    if (this.ground === 'g') this.stuck = Math.max(this.stuck, 0.05);

    const wasSwimming = this.swimming;
    this.swimming = airAt(col, Math.floor((y - 26) / TILE)) === 'i';
    if (this.swimming !== wasSwimming && Math.abs(body.velocity.y) > 120) {
      sound.play('dip');
      dust(scene, x, y - 30, 7);
    }
    this.windy = airAt(col, Math.floor((y - 34) / TILE)) === 'u';

    if (this.ground === 'e' && !wasGrounded && this.airSpeed > TERRAIN.rubberFrom && this.alive && !this.plunging) {
      this.stopSlide();
      this.throwUp(this.isDown('jump') ? HIGH_RUBBER_SPEED : RUBBER_SPEED);
      this.grounded = false;
      this.landing = this.buffer = this.coyote = 0;
      this.press = 0.7;
      sound.play('bounce');
      for (const side of [-1, 1]) dust(scene, x + side * 12, y, 2);
    }
    this.feelTips(x, y);
  }

  /** Pencil tips hurt his feet. A strike down bounces off them. */
  private feelTips(x: number, y: number): void {
    const { strike } = this;
    const tipsAt = (px: number, py: number) => letterAt(Math.floor(px / TILE), Math.floor(py / TILE)) === '^';
    if (strike?.aim === 'down' && this.tipSwing !== strike.swing && !this.grounded && [y + 6, (y + strike.bottom) / 2].some((py) => tipsAt(x, py))) {
      this.tipSwing = strike.swing;
      this.bounce();
      spark(this.scene, x, y + 10, 0.8);
      return;
    }
    // Only the sharp part.
    const deep = y - Math.floor((y - 1) / TILE) * TILE;
    if (deep < 14 || ![-7, 7].some((dx) => tipsAt(x + dx, y - 1))) return;
    const result = this.takeHit({ x, y: y + 40 });
    if (result === 'hurt') this.body.setVelocity(this.body.velocity.x * 0.3, -TERRAIN.tipThrow);
    if (result === 'hurt' || result === 'parried') (this.scene as Arena).freeze(90);
  }

  /** Space in the ink: one stroke up. With his head out of it he jumps. */
  private swimUp(): void {
    if (this.strokeRest > 0 || this.low) return;
    this.strokeRest = TERRAIN.strokeRest;
    const under = airAt(Math.floor(this.now.x / TILE), Math.floor((this.now.y - 60) / TILE)) === 'i';
    if (!under) return this.takeOff(JUMP_SPEED);
    this.buffer = this.coyote = 0;
    this.press = 1.14;
    sound.play('stroke');
    bubbles(this.scene, this.x, this.y - 4, 3);
    this.body.setVelocityY(-TERRAIN.stroke);
  }

  /** Ink carries him: it takes his speed, and he goes down slowly. */
  private sink(dt: number): void {
    const { body } = this;
    body.setGravityY(-MOVE.gravity * 0.7);
    if (body.velocity.y > TERRAIN.sink) body.setVelocityY(approach(body.velocity.y, TERRAIN.sink, 3600 * dt));
  }

  /** Wind takes him up while he holds Space, and lets him down slowly. */
  private ride(dt: number): void {
    const { body } = this;
    const up = this.isDown('jump') && this.inControl();
    if (!up && this.grounded) return;
    body.setGravityY(-MOVE.gravity);
    const open = up && this.words.has('umbrella') && this.swinging <= 0 && this.spinning <= 0;
    const goal = up ? -(open ? TERRAIN.umbrellaLift : TERRAIN.lift) : TERRAIN.windFall;
    // A jump that is faster than the wind is not slowed down much.
    const rate = up && body.velocity.y < goal ? 900 : 2100;
    body.setVelocityY(approach(body.velocity.y, goal, rate * dt));
    if (up) this.jumping = false;
    this.floating = open;
  }

  /** What goes on after a strike began: the throw, the slam and the high bounce. */
  private followStrike(dt: number): void {
    const progress = this.swingProgress();
    this.markAttack();
    this.attract();
    if (!this.released && progress > 0.4) this.letGo();
    this.thrown?.step(dt);
    if (this.thrown?.gone) {
      this.catchBoomerang();
      if (this.noun() === 'boomerang') this.twirling = TWIRL_TIME;
    }
    for (const thing of this.flying) thing.step(dt);
    this.flying = this.flying.filter((thing) => !thing.gone);
    this.rest.bomb -= dt;
    this.rest.slingshot -= dt;
    if (this.bomb?.gone) {
      this.bomb = undefined;
      this.rest.bomb = BOMB.rest * this.haste;
    }
    if (this.yoyo?.gone) this.yoyo = undefined;
    for (const line of this.lines) line.step(dt);
    this.lines = this.lines.filter((line) => !line.gone);
    if (this.shock && (this.shock.left -= dt) <= 0) this.shock = undefined;
    if (this.burst && (this.burst.left -= dt) <= 0) this.burst = undefined;

    if (!this.plunging) return;
    const { body } = this;
    const hammer = this.words.has('hammer');
    if (this.low || this.knocked > 0 || this.parrying > 0 || (!hammer && !this.isDown('down'))) {
      this.plunging = false;
      return;
    }
    const [from] = NOUNS[this.noun() ?? 'sword'].hits;
    if (progress < from) return;
    // The strike lasts until it hits something.
    this.swinging = Math.max(this.swinging, this.swingTime * (0.98 - from));
    if (hammer) body.setVelocityY(MOVE.maxFallSpeed);
    if (!this.grounded) return;
    this.plunging = false;
    this.swinging = this.swingTime * 0.3;
    if (hammer) this.slam();
    if (this.words.has('bouncy')) {
      dust(this.scene, this.x, this.y, 5);
      this.bounce();
    }
  }

  /** Dust and cracks at the right moments of an attack. They do nothing, they only look heavy. */
  private markAttack(): void {
    const noun = this.noun();
    const attack = this.swinging > 0 ? attackOf(noun, this.move) : undefined;
    if (!noun || !attack || this.mark > 1 || this.shownProgress() < attack.cut[this.mark]) return;
    const { scene, facing, y } = this;
    this.mark++;
    if (!this.grounded || this.strikeAim === 'down') return;
    if (this.mark === 1 && attack.heavy) dust(scene, this.x - facing * 14, y, 3);
    if (this.mark === 1 || !attack.quake) return;
    const x = this.x + facing * (this.size(noun).length + 18);
    if (!holds(Math.floor(x / TILE), Math.floor((y + 4) / TILE)) || cellAt(Math.floor(x / TILE), Math.floor((y - 6) / TILE)) === '#') return;
    crack(scene, x, y, this.words.has('big') ? 1.2 : 0.85);
    dust(scene, x, y, 5);
    sound.play('land');
  }

  /** After the last one of a row he twirls what he holds. */
  private endAttack(): void {
    const row = this.noun() ? (ATTACKS[this.noun()!]?.side.length ?? 1) : 1;
    if (row > 1 && this.move === `side${row - 1}`) this.twirling = TWIRL_TIME;
  }

  /** The hammer hits the ground, and everyone standing close by feels it. */
  private slam(): void {
    this.shock = { swing: newSwing(), left: SLAM.time };
    const reach = this.words.has('big') ? SLAM.bigReach : SLAM.reach;
    for (const side of [-1, -0.5, 0.5, 1]) dust(this.scene, this.x + side * reach * 0.8, this.y, 3);
    crack(this.scene, this.x, this.y, reach / 62);
    sound.play('slam');
  }

  private letGo(): void {
    this.released = true;
    this.turnToCursor();
    switch (this.noun()) {
      case 'boomerang':
        return this.throwBoomerang();
      case 'bow':
        return this.shootArrow();
      case 'bomb':
        return this.throwBomb();
      case 'slingshot':
        return this.shootBalls();
      case 'yoyo':
        return this.throwYoYo();
      case 'pencil':
        return this.drawLine();
    }
  }

  /** Where something that leaves his hand begins, so far towards the cursor. */
  private handAt(far: number): Pt {
    return { x: this.x + this.way.x * far, y: this.y - HAND + this.way.y * far };
  }

  /** Something flies to the cursor. It falls a little on its way, so he aims that much higher. */
  private shoot(noun: 'bow' | 'slingshot', { speed, gravity, time }: { speed: number; gravity: number; time: number }, more: Pick<ArrowKind, 'bounces' | 'ball'>, spread = 0): void {
    const from = this.handAt(24);
    const pace = speed * (this.words.has('light') ? 1.25 : 1);
    const flight = Math.min(time, Math.hypot(this.target.x - from.x, this.target.y - from.y) / pace);
    const angle = Math.atan2(this.way.y - (gravity * flight) / 2 / pace, this.way.x) + spread;
    const kind = { damage: this.size(noun).damage, big: this.words.has('big'), push: this.push(noun), effects: this.effects, adjective: this.words.inSlot('adjective')?.id, seek: this.seek };
    this.flying.push(new Arrow(this.scene, from, { x: Math.cos(angle), y: Math.sin(angle) }, this.strikeAim, { speed: pace, gravity, time, ...kind, ...more }));
  }

  private shootArrow(): void {
    this.shoot('bow', ARROW, { bounces: this.words.has('bouncy') ? ARROW.bounces : 0 });
    this.recoil(1);
  }

  private shootBalls(): void {
    const more = { ball: this.size('slingshot').length * 0.36, bounces: BALL.bounces + (this.words.has('bouncy') ? ARROW.bounces : 0) };
    for (const side of [-1, 0, 1]) this.shoot('slingshot', BALL, more, side * BALL.spread);
    this.recoil(0.8);
  }

  private recoil(size: number): void {
    const from = this.handAt(30);
    this.kick = 1;
    this.press = 0.93;
    sound.play('arrow');
    release(this.scene, from.x, from.y, this.way, size * (this.words.has('big') ? 1.35 : 1));
  }

  private throwYoYo(): void {
    const size = this.size('yoyo');
    const adjective = this.words.inSlot('adjective')?.id;
    const side = size.width + 44;
    const texture = drawnTexture(this.scene, `flying-yoyo-${adjective}`, side, side, (pencil, ctx) => {
      ctx.translate(side / 2, side / 2);
      drawFlyingYoYo(pencil, size, adjective);
    });
    this.yoyo = new YoYo(
      this.scene,
      () => ({ x: this.view.x + this.facing * 17, y: this.view.y - 40 }),
      () => (this.noun() === 'yoyo' && this.controls.holdsNoun && this.inControl() && !this.erased && !this.low ? this.target : undefined),
      this.target,
      texture,
      { damage: size.damage, half: size.width * 0.6, range: this.words.has('big') ? YOYO.bigRange : YOYO.range, haste: this.words.has('light') ? 1.35 : 1, push: this.push('yoyo'), effects: this.effects, seek: this.seek },
    );
    this.flying.push(this.yoyo);
    release(this.scene, this.handAt(22).x, this.handAt(22).y, this.way, 0.6);
  }

  /** He writes a line where the cursor is, as far as his arm and the pencil reach. */
  private drawLine(): void {
    const { scene } = this;
    const far = Math.min(LINE.range, Math.hypot(this.target.x - this.x, this.target.y - this.y + HAND));
    const spot = this.handAt(far);
    const { length, time } = lineKind(this.words.has('big'));
    const room = this.linesLeft > 0 ? roomAround(spot, length) : undefined;
    if (!room) {
      sound.play('miss');
      dust(scene, spot.x, spot.y, 3);
      return;
    }
    this.linesLeft--;
    sound.play('draw');
    if (this.lines.length >= LINE.inAir) this.lines[0].rubOut();
    const adjective = this.words.inSlot('adjective')?.id;
    this.lines.push(new DrawnLine(scene, this, room.left, room.right, spot.y, this.facing, { length, time, damage: this.size('pencil').damage, push: this.push('pencil'), effects: this.effects, adjective }));
  }

  /** It flies in a bow and comes down at the cursor. Further than he can throw, it goes as far as it can that way. */
  private throwBomb(): void {
    const size = this.size('bomb');
    const from = { x: this.x + this.way.x * 14, y: this.y - 50 };
    const [dx, dy] = [this.target.x - from.x, this.target.y - from.y];
    const time = Math.max(0.1, 0.9 * Math.sqrt((2 * Math.hypot(dx, dy)) / BOMB.gravity));
    const speed = { x: dx / time, y: dy / time - (BOMB.gravity * time) / 2 };
    const share = Math.min(1, BOMB.speed / Math.hypot(speed.x, speed.y));
    release(this.scene, from.x, from.y, this.way, 0.7);
    this.bomb = new Bomb(this.scene as Arena, from, { x: speed.x * share, y: speed.y * share }, {
      size,
      adjective: this.words.inSlot('adjective')?.id,
      fuse: this.words.has('light') ? BOMB.lightFuse : BOMB.fuse,
      reach: this.words.has('big') ? BOMB.bigReach : BOMB.reach,
      bouncy: this.words.has('bouncy'),
      meets: (...area) => (this.rival?.alive && this.rival.touches(...area)) || (this.scene as Arena).mobs.some((mob) => !mob.gone && mob.touches(...area)),
      push: this.push('bomb'),
      effects: this.effects,
      seek: this.seek,
      blast: (x, y, reach) => this.feelBlast(x, y, reach),
    });
    this.flying.push(this.bomb);
  }

  /** His own bomb does not hurt him, but it throws him up. */
  private feelBlast(x: number, y: number, reach: number): void {
    const { middle } = this;
    if (!this.alive || Math.hypot(middle.x - x, middle.y - y) > reach + 24) return;
    this.stopSlide();
    this.throwUp(BOMB_SPEED);
    const aside = Phaser.Math.Clamp((middle.x - x) / reach, -1, 1);
    if (Math.abs(aside) > 0.15) this.body.setVelocityX(this.body.velocity.x + aside * 260);
    this.grounded = false;
    this.coyote = 0;
  }

  private throwBoomerang(): void {
    const size = this.size('boomerang');
    const { way } = this;
    const from = { x: this.x + way.x * 16, y: this.y - HAND + way.y * 16 };
    const adjective = this.words.inSlot('adjective')?.id;
    const side = size.length * 2.2;
    const texture = drawnTexture(this.scene, `flying-${adjective}`, side, side, (pencil, ctx) => {
      ctx.translate(side / 2, side / 2);
      drawFlyingBoomerang(pencil, size, adjective);
    });
    release(this.scene, from.x, from.y, way, 0.75);
    this.thrown = new Boomerang(this.scene, this, from, way, this.strikeAim, texture, {
      damage: size.damage,
      half: size.length * 0.55,
      range: this.words.has('big') ? BOOMERANG.bigRange : BOOMERANG.range,
      haste: this.words.has('light') ? 1 / ADJECTIVES.lightTime : 1,
      bouncy: this.words.has('bouncy'),
      effects: this.effects,
      push: this.push('boomerang'),
      seek: this.seek,
    });
  }

  private catchBoomerang(): void {
    if (this.thrown && !this.thrown.gone) this.thrown.remove();
    this.thrown = undefined;
    this.released = true;
  }

  /** Holding jump with the umbrella: it opens and he comes down slowly. */
  private float(dt: number): void {
    const { body } = this;
    const busy = this.swinging > 0 || this.parrying > 0 || this.low || this.clinging || this.grounded || this.spinning > 0 || this.swimming || this.erased || this.carried;
    this.floating = this.words.has('umbrella') && !busy && this.inControl() && this.isDown('jump') && body.velocity.y > 0;
    if (!this.floating) return;
    const speed = this.words.has('big') ? FLOAT.big : this.words.has('light') ? FLOAT.light : FLOAT.speed;
    if (body.velocity.y > speed) body.setVelocityY(approach(body.velocity.y, speed, 4200 * dt));
  }

  /** Out of a slide it is a long jump, with all the speed of the slide. */
  private jump(): void {
    if (this.low && this.sliding > 0) {
      this.body.setVelocityX(this.slideWay * Math.min(MOVE.topSpeed, this.slideSpeed + SLIDE.jumpBoost));
      if (this.sliding <= SLIDE.freeJumpTime) {
        if (this.paid) this.words.mend('slide');
        dust(this.scene, this.x, this.y, 6);
      }
    }
    this.stopSlide();
    this.takeOff(this.ground === 'e' ? HIGH_RUBBER_SPEED : JUMP_SPEED);
  }

  /** Jumping off right after hitting the wall throws him back as fast as he came. */
  private wallJump(): void {
    this.takeOff(WALL_JUMP_SPEED);
    const speed = this.wallHit > 0 ? Math.max(MOVE.wallJumpPush, this.wallSpeed) : MOVE.wallJumpPush;
    if (speed > MOVE.runSpeed * 1.2) dust(this.scene, this.x + this.wall * 12, this.y - 20, 5);
    this.body.setVelocityX(-this.wall * speed);
    this.wallHit = 0;
    this.holdCourse(-this.wall);
  }

  /** Remembers how fast he hit a wall. If the wall ends right after, he gets that speed back. */
  private meetWall(): void {
    const { body } = this;
    const side = body.blocked.right ? 1 : body.blocked.left ? -1 : 0;
    if (side !== 0 && this.lastSpeed * side > MOVE.runSpeed * 0.9 && !this.low) {
      this.wallSpeed = Math.min(MOVE.topSpeed, Math.abs(this.lastSpeed));
      this.wallHit = MOVE.wallKickTime;
      this.wall = side;
    } else if (side === 0 && this.wallHit > MOVE.wallKickTime - MOVE.wallKeepTime && this.direction() === this.wall && !this.blockedAhead()) {
      body.setVelocityX(this.wall * this.wallSpeed);
      this.wallHit = 0;
    }
  }

  /** Whether anything solid is right in front of the wall side of his body. */
  private blockedAhead(): boolean {
    const col = Math.floor((this.now.x + this.wall * (BODY_W / 2 + 3)) / TILE);
    return [1, BODY_H / 2, BODY_H - 1].some((up) => cellAt(col, Math.floor((this.now.y - up) / TILE)) === '#');
  }

  /** Rising into the very corner of a ceiling moves him around it instead of stopping the jump. */
  private slipCorner(dt: number): void {
    const { body } = this;
    if (body.velocity.y >= 0 || this.low) return;
    const row = Math.floor((body.y + body.velocity.y * dt) / TILE);
    if (row === Math.floor(body.y / TILE)) return;
    const left = Math.floor((body.x + 0.01) / TILE);
    const right = Math.floor((body.right - 0.01) / TILE);
    if (left === right || (cellAt(left, row) === '#') === (cellAt(right, row) === '#')) return;
    const edge = right * TILE;
    const shift = cellAt(left, row) === '#' ? edge - body.x : edge - body.right;
    if (Math.abs(shift) > MOVE.cornerSlip) return;
    body.position.x += shift;
    body.prev.x += shift;
    body.prevFrame.x += shift;
  }

  private takeOff(speed: number): void {
    sound.play('jump');
    this.press = 1.16;
    this.body.setVelocityY(-speed * (this.stuck > 0 ? 0.72 : 1));
    this.buffer = this.coyote = this.wallCoyote = this.landing = 0;
    this.jumping = true;
  }

  /** Remembers the wall next to him, and lets him slide down it slowly while he holds towards it. */
  private touchWall(dt: number): void {
    this.wallCoyote -= dt;
    this.clinging = false;
    if (this.grounded || this.low || this.lock > 0 || this.swimming || this.erased || this.carried) return;
    const side = [1, -1].find((way) => this.wallAt(way));
    if (!side) return;
    this.wall = side;
    this.wallCoyote = MOVE.coyoteTime;
    this.canDive = true;
    this.clinging = this.direction() === side && this.body.velocity.y > 0 && this.swinging <= 0 && this.spinning <= 0;
  }

  /** Whether there is a solid wall right next to his chest and his feet. */
  private wallAt(way: number): boolean {
    const col = Math.floor((this.now.x + way * (BODY_W / 2 + 3)) / TILE);
    return [10, 40].every((up) => cellAt(col, Math.floor((this.now.y - up) / TILE)) === '#');
  }

  /** About to land: a jump pressed now should wait for the ground instead of using the wall. */
  private nearGround(): boolean {
    if (this.body.velocity.y < 0) return false;
    const row = Math.floor((this.now.y + 22) / TILE);
    return [-1, 1].some((way) => holds(Math.floor((this.now.x + way * (BODY_W / 2 - 1)) / TILE), row));
  }

  /** Right mouse button. It blocks everything around him, only the moment has to be right. */
  private parry(dt: number): void {
    this.parryBuffer -= dt;
    this.parryRest -= dt;
    this.parryCooldown -= dt;
    if (this.parrying > 0) {
      this.parrying -= dt;
      if (this.parrying <= 0) this.missParry();
    }
    if (this.parryBuffer <= 0 || this.parrying > 0 || this.parryCooldown > 0 || this.low || this.erased || this.spinning > 0 || this.undoing > 0 || !this.inControl()) return;
    this.parryBuffer = this.swinging = this.landing = 0;
    this.parrying = PARRY.window;
    sound.play('guard');
    this.turnToAim();
  }

  /** Nothing hit him in time: his guard falls apart, and he needs a while before the next one. */
  private missParry(): void {
    this.parrying = 0;
    this.parryRest = PARRY.rest;
    this.parryCooldown = PARRY.cooldown;
    sound.play('miss');
    brokenGuard(this.scene, this.middle.x, this.middle.y, guardTexture(this.scene));
  }

  private run(dt: number, direction: number): void {
    const vx = this.body.velocity.x;
    const haste = this.stuck > 0 ? WORN.stickySpeed : this.spinning > 0 ? (this.how === 'quickly' ? SPIN.quickly : 1.1) : 1;
    const topSpeed = this.swimming ? TERRAIN.swim : MOVE.runSpeed * haste;
    const grip = this.ground === 'w' ? TERRAIN.slippery : 1;
    let rate: number;
    if (this.swimming) rate = Math.abs(vx) > topSpeed ? 1500 : MOVE.airAccel * 0.5;
    else if (direction === 0) rate = this.grounded ? MOVE.groundFriction * grip : MOVE.airFriction;
    else if (vx * direction > topSpeed) rate = this.grounded ? MOVE.speedLossGround * grip * (this.stuck > 0 ? 3 : 1) : MOVE.speedLossAir;
    // Speeding up is not as hard as slowing down.
    else if (this.grounded) rate = vx * direction < 0 ? MOVE.turnAccel * grip * 1.4 : MOVE.groundAccel * Math.sqrt(grip);
    else rate = MOVE.airAccel;
    this.body.setVelocityX(approach(vx, direction * topSpeed + this.dragged, rate * dt));
  }

  /** Whether he starts this verb now. */
  private ready(verb: string): boolean {
    return this.verbBuffer > 0 && this.verbRest <= 0 && this.inControl() && this.words.has(verb);
  }

  /** What every verb begins with. It wears, unless this is the free one of "twice". */
  private beginVerb(verb: string): void {
    // Going out of a guard does not save him from the cooldown.
    if (this.parrying > 0) this.missParry();
    this.dropThread();
    this.verbBuffer = this.landing = this.swinging = this.lock = 0;
    this.jumping = this.plunging = false;
    // Read before the verb wears: its last use breaks it, but this one still goes all the way.
    const adverb = this.words.inSlot('adverb')?.id;
    this.how = adverb && this.words.has(adverb) ? adverb : undefined;
    const twice = this.how === 'twice';
    this.paid = !(twice && this.again > 0);
    this.again = twice && this.paid ? ADVERBS.again : 0;
    this.canDive = this.again > 0;
    if (this.paid) this.words.wear(verb);
  }

  private endVerb(rest: number, safe: number = ADVERBS.safeAfter): void {
    this.verbRest = this.again > 0 ? 0.04 : rest;
    if (this.how === 'safely') this.staySafe(Math.max(this.safe, safe), false);
  }

  /** The verb "vanish": he is gone, and drawn again further on. Enemies and tips are no obstacle, walls are. Returns whether it decides where he goes. */
  private vanish(dt: number, direction: number): boolean {
    const { body, scene } = this;
    if (!this.erased) {
      if (this.low || this.spinning > 0 || !this.ready('vanish') || !(this.grounded || this.coyote > 0 || this.canDive)) return false;
      this.beginVerb('vanish');
      sound.play('erase');
      erase(scene, this.x, this.y - 34);
      this.ghost = this.how === 'forever';
      this.away = this.ghost ? VANISH.longest : this.how === 'quickly' ? VANISH.quickTime : VANISH.time;
      if (this.ghost) return false;
      this.goal = this.vanishTo(direction);
      body.setAllowGravity(false);
    }
    this.away -= dt;
    if (this.ghost) {
      if (this.away > 0 && this.verbBuffer <= 0 && this.strikeBuffer <= 0) return false;
      this.verbBuffer = 0;
      this.comeBack();
      return false;
    }
    body.setVelocity(0, 0);
    if (this.away > 0) return true;
    const dx = this.goal.x - this.now.x;
    this.moveTo(this.goal);
    const up = this.how === 'upwards';
    body.setVelocity(up ? direction * 160 : Math.sign(dx) * MOVE.runSpeed, up ? -190 : 0);
    this.comeBack();
    return true;
  }

  /** Puts him somewhere else, without anything in between. */
  private moveTo({ x, y }: Pt): void {
    const { body } = this;
    const [dx, dy] = [x - this.now.x, y - this.now.y];
    // Everything moves together, so the engine does not see this as movement.
    for (const spot of [this.box, body.position, body.prev, body.prevFrame]) {
      spot.x += dx;
      spot.y += dy;
    }
    this.now.set(x, y);
  }

  private comeBack(): void {
    this.away = 0;
    this.ghost = false;
    this.body.setAllowGravity(true);
    sound.play('draw');
    redraw(this.scene, this.x, this.y - 34);
    this.staySafe(Math.max(this.safe, VANISH.safeTime), false);
    this.endVerb(VANISH.rest, ADVERBS.safeAfterVanish);
    if (this.how === 'dangerously') this.goOff();
  }

  /** It hurts everyone around him. */
  private goOff(): void {
    this.burst = { swing: newSwing(), left: 0.1 };
    impact(this.scene, this.x, this.y - 34, { x: 1, y: 0 }, 1.7);
    impact(this.scene, this.x, this.y - 34, { x: -1, y: 0 }, 1.7);
  }

  /** The furthest free spot in his way. */
  private vanishTo(direction: number): Pt {
    const up = this.how === 'upwards';
    const range = up ? VANISH.upRange : this.how === 'quickly' ? VANISH.quickRange : VANISH.range;
    const way = up ? { x: direction * 0.5, y: -1 } : { x: direction || this.facing, y: 0 };
    const { left, right } = (this.body.customBoundsRectangle ?? this.scene.physics.world.bounds) as Phaser.Geom.Rectangle;
    let goal: Pt = { x: this.now.x, y: this.now.y };
    for (let far = 4; far <= range; far += 4) {
      const next = { x: this.now.x + way.x * far, y: this.now.y + way.y * far };
      const half = BODY_W / 2 - 0.1;
      const free = [-half, half].every((dx) => [1, BODY_H / 2, BODY_H - 1].every((dy) => cellAt(Math.floor((next.x + dx) / TILE), Math.floor((next.y - dy) / TILE)) !== '#'));
      if (!free || next.x < left + BODY_W / 2 || next.x > right - BODY_W / 2) break;
      goal = next;
    }
    return goal;
  }

  /** The verb "spin": whatever he holds goes around him. */
  private spin(dt: number): void {
    const { body } = this;
    if (this.spinning <= 0) {
      if (this.low || this.erased || !this.ready('spin') || !(this.grounded || this.coyote > 0 || this.canDive)) return;
      this.beginVerb('spin');
      this.spinning = SPIN.time;
      this.beat = this.spun = 0;
      this.spinSwing = newSwing();
      sound.play('whirl');
      if (!this.grounded) body.setVelocityY(Math.min(body.velocity.y, -90));
    }
    this.spinning -= dt;
    this.spun += dt;
    this.beat += dt;
    if (this.beat >= (this.how === 'quickly' ? SPIN.quickBeat : SPIN.beat) && this.spinning > 0) {
      this.beat = 0;
      this.spinSwing = newSwing();
    }
    if (this.how === 'forever' && this.spinning > 0 && this.verbBuffer > 0 && this.spun > 0.2) {
      this.verbBuffer = 0;
      this.spinning = 0;
    } else if (this.how === 'forever' && this.spinning <= 0 && this.words.has('spin')) {
      // It goes on, but it also wears.
      this.words.wear('spin');
      this.spinning = SPIN.time;
      sound.play('whirl');
    }
    if (this.how === 'upwards' && this.spinning > 0 && !body.blocked.up) body.setVelocityY(-SPIN.rise);
    if (this.spinning <= 0) this.endVerb(SPIN.rest);
  }

  /** The verb "undo": he goes back through what he just did, and nothing can hurt him on that way. Returns whether he is doing it now. */
  private undo(dt: number): boolean {
    const { body } = this;
    if (this.undoing <= 0) {
      // It works in every moment, also while a hit throws him back.
      if (this.verbBuffer <= 0 || this.verbRest > 0 || !this.alive || this.low || !this.words.has('undo') || this.past.length < 20) return false;
      this.beginVerb('undo');
      this.undoing = this.how === 'forever' ? UNDO.remembers : this.how === 'quickly' ? UNDO.quickTime : UNDO.time;
      this.had = this.health;
      this.knocked = this.dizzy = this.stuck = this.numbed = 0;
      this.pullSwing = newSwing();
      this.spun = 0;
      body.setAllowGravity(false);
      sound.play('rewind');
    }
    const forever = this.how === 'forever';
    const steps = forever ? UNDO.pace : Math.ceil(UNDO.back / (this.how === 'quickly' ? UNDO.quickTime : UNDO.time));
    this.undoing -= dt;
    this.spun += dt;
    if (Math.floor(this.spun * 20) !== Math.floor((this.spun - dt) * 20)) afterImage(this.scene, this.figure, this.view.x, this.view.y, this.facing, this.view);
    const moment = this.past.back(steps);
    if (moment) {
      this.moveTo(moment);
      this.facing = moment.facing;
      this.had = Math.max(this.had, moment.health);
      this.undone = moment;
    }
    body.setVelocity(0, 0);
    if (moment && this.undoing > 0 && !(forever && this.verbBuffer > 0 && this.spun > 0.1)) return true;
    if (forever) this.verbBuffer = 0;
    this.undoing = 0;
    this.undone = undefined;
    body.setAllowGravity(true);
    if (this.had > this.health) {
      this.health = Math.min(this.had, this.health + UNDO.letters);
      this.showHealth();
    }
    sound.play('draw');
    redraw(this.scene, this.x, this.y - 34);
    this.staySafe(Math.max(this.safe, UNDO.safeTime), false);
    this.canDive = true;
    this.endVerb(UNDO.rest);
    if (this.how === 'upwards') this.throwUp(UNDO_UP_SPEED);
    return true;
  }

  /** The verb "pull": a thread flies to the cursor. A light enemy comes to him on it, and anything else pulls him there. Returns whether it decides where he goes. */
  private pull(dt: number): boolean {
    const { thread } = this;
    if (!thread) {
      if (!this.low && !this.erased && this.spinning <= 0 && this.ready('pull') && (this.grounded || this.coyote > 0 || this.canDive)) this.throwThread();
      return false;
    }
    thread.step(dt, this.chest);
    const { caught } = thread;
    if (thread.gone) {
      this.thread = undefined;
      return false;
    }
    if (!caught) return false;
    if (caught.mob?.gone || !this.inControl()) {
      this.letGoOfThread();
      return false;
    }
    if (!thread.holds) return false;
    this.pulled += dt;
    if (caught.mob?.movable) {
      this.reelIn(caught.mob);
      return false;
    }
    return this.followThread(dt, thread);
  }

  /** It also catches what is a little beside the cursor. */
  private throwThread(): void {
    const quick = this.words.has('quickly') ? PULL.quickly : 1;
    const range = PULL.range * quick;
    const from = this.chest;
    const { x, y } = this.controls.target;
    const far = Math.hypot(x - from.x, y - from.y);
    const way = far > 8 ? { x: (x - from.x) / far, y: (y - from.y) / far } : { x: this.facing * 0.7, y: -0.7 };
    const { mobs } = this.scene as Arena;
    const caught = [0, 0.35, -0.35, 0.7, -0.7, 1, -1].map((share) => reach(from, beside(way, share * PULL.aside), range, mobs)).find((found) => found);
    if (Math.abs(way.x) > 0.12) this.facing = Math.sign(way.x);
    if (caught) this.beginVerb('pull');
    else {
      this.verbBuffer = 0;
      this.verbRest = PULL.missed;
    }
    this.pulled = this.stalled = 0;
    this.distance = Infinity;
    this.pullSwing = newSwing();
    this.thread = new Thread(this.scene, from, caught ?? { x: from.x + way.x * range, y: from.y + way.y * range }, caught, PULL.throws * quick);
  }

  private followThread(dt: number, { caught, end }: Thread): boolean {
    const { body, chest } = this;
    if (this.verbBuffer > 0 && this.pulled > 0.06) {
      // He lets go, and flies on as fast as he is. With "twice" he throws it again.
      if (this.how !== 'twice' || this.again <= 0) this.verbBuffer = 0;
      if (this.hangs) body.setVelocity(0, 0);
      this.letGoOfThread();
      return true;
    }
    if (this.buffer > 0) {
      this.letGoOfThread();
      this.takeOff(JUMP_SPEED * 0.85);
      return true;
    }
    body.setAllowGravity(false);
    if (this.hangs) {
      body.setVelocity(0, 0);
      return true;
    }
    const side = Math.sign(end.x - chest.x);
    // Onto a ruler or a block, not against it.
    const goal = caught?.ledge === undefined ? end : { x: end.x + side * (cellAt(Math.floor((end.x + side * 6) / TILE), Math.floor((caught.ledge + 4) / TILE)) === '#' ? 18 : 0), y: caught.ledge - HAND - 8 };
    const [dx, dy] = [goal.x - chest.x, goal.y - chest.y];
    const far = Math.hypot(dx, dy) || 1;
    const speed = PULL.speed * (this.how === 'quickly' ? PULL.quickly : 1);
    this.stalled = this.distance - far < speed * dt * 0.2 ? this.stalled + dt : 0;
    this.distance = far;
    if (far < (caught?.mob ? 40 : caught?.ledge === undefined ? 32 : 13) || this.stalled > 0.07 || this.pulled > PULL.longest) {
      this.arrive(caught?.mob !== undefined, caught?.ledge !== undefined);
      return true;
    }
    body.setVelocity((dx / far) * speed, (dy / far) * speed);
    return true;
  }

  /** The thread has pulled him where it holds. */
  private arrive(atEnemy: boolean, onLedge: boolean): void {
    const { velocity } = this.body;
    this.canDive = true;
    if (this.how === 'forever' && !atEnemy && !onLedge) {
      this.hangs = true;
      this.body.setVelocity(0, 0);
      return;
    }
    const way = Math.sign(velocity.x);
    this.letGoOfThread();
    if (this.how === 'dangerously') this.goOff();
    if (atEnemy) this.body.setVelocity(-way * 90, -230);
    else if (onLedge) this.body.setVelocity(way * 120, -60);
    else this.body.setVelocity(velocity.x * 0.45, Math.min(velocity.y * 0.4, -120));
    if (this.how === 'upwards') this.throwUp(PULL_UP_SPEED);
  }

  private letGoOfThread(): void {
    this.dropThread();
    this.endVerb(PULL.rest);
  }

  private dropThread(): void {
    if (!this.thread) return;
    this.thread.remove();
    this.thread = undefined;
    this.hangs = false;
    this.body.setAllowGravity(true);
  }

  /** An enemy on his thread comes to him, and is dizzy from that. */
  private reelIn(mob: Mob): void {
    const side = mob.x < this.now.x ? -1 : 1;
    const [dx, dy] = [this.now.x + side * PULL.stops - mob.x, this.now.y - 8 - mob.y];
    const far = Math.hypot(dx, dy);
    if (far < 16 || Math.abs(dx) < 10 || this.pulled > 0.7) {
      mob.reel(0, 0);
      mob.daze(PULL.dizzyTime);
      this.letGoOfThread();
      return;
    }
    const speed = Math.min(PULL.speed, far * 14) * (this.how === 'quickly' ? PULL.quickly : 1);
    mob.reel((dx / far) * speed, (dy / far) * speed);
  }

  /** The verb "fold": he is a paper plane, as low as in a slide. W and S steer it. Returns whether he flies now. */
  private fold(dt: number, direction: number): boolean {
    const { body } = this;
    if (!this.folded) {
      if (this.low || this.erased || this.spinning > 0 || this.swimming || !this.ready('fold') || !(this.grounded || this.coyote > 0 || this.canDive)) return false;
      const { x: vx, y: vy } = body.velocity;
      const lifts = this.grounded || this.coyote > 0;
      this.beginVerb('fold');
      this.slideWay = direction || this.facing;
      // A fall is speed too.
      const already = lifts ? 0 : Math.hypot(Math.max(0, vx * this.slideWay), Math.max(0, vy));
      this.pace = Math.min(MOVE.topSpeed, Math.max(lifts ? FOLD.liftOff : FOLD.speed * (this.how === 'quickly' ? FOLD.quickly : 1), already));
      this.nose = lifts ? FOLD.liftAngle : Phaser.Math.Clamp(Phaser.Math.RadToDeg(Math.atan2(vy, Math.max(140, vx * this.slideWay))), -40, FOLD.down);
      this.folded = true;
      this.flight = this.how === 'upwards' ? FOLD.climbTime : FOLD.time;
      this.slid = this.sinceDash = this.coyote = 0;
      this.grounded = false;
      this.slideSwing = newSwing();
      this.setLow(true);
      body.setAllowGravity(false);
      sound.play('fold');
      scraps(this.scene, this.x, this.y - 34, 2);
    }
    this.slid += dt;
    this.sinceDash += dt;
    if (this.sinceDash > FOLD.beat && this.how === 'dangerously') {
      this.sinceDash = 0;
      this.slideSwing = newSwing();
    }
    this.steer(dt, direction);
    if (this.flight <= 0 && this.how === 'forever' && this.words.has('fold')) {
      // It goes on, but it also wears.
      this.words.wear('fold');
      this.flight = FOLD.time;
    }
    const hitWall = this.slideWay > 0 ? body.blocked.right : body.blocked.left;
    const lands = body.blocked.down && this.slid > 0.1;
    const wants = (this.verbBuffer > 0 && this.slid > 0.15) || this.buffer > 0 || this.strikeBuffer > 0 || this.parryBuffer > 0;
    if (!lands && !hitWall && !this.swimming && this.flight > 0 && !wants) return true;
    return this.unfold(lands || hitWall);
  }

  /** Down makes it faster, and up slower. */
  private steer(dt: number, direction: number): void {
    const { body } = this;
    const { how } = this;
    this.flight -= dt;
    const own = FOLD.speed * (how === 'quickly' ? FOLD.quickly : 1);
    const rests = how === 'upwards' ? FOLD.climbs : how === 'forever' ? 0 : FOLD.glides;
    const goal = this.pace < FOLD.stall ? 35 : this.isDown('up') ? FOLD.up : this.isDown('down') ? FOLD.down : rests;
    this.nose = approach(this.nose, goal, (goal === rests ? FOLD.settles : FOLD.turns) * dt);
    const steep = Phaser.Math.DegToRad(this.nose);
    this.pace += (FOLD.weight * Math.sin(steep) - FOLD.drag * this.pace) * dt;
    // These fly by themselves.
    if ((how === 'upwards' || how === 'forever' || how === 'quickly') && this.nose <= rests + 1 && this.nose >= rests - 12) this.pace = Math.max(this.pace, own);
    if (direction === -this.slideWay) {
      this.pace -= 900 * dt;
      if (this.pace < 200) {
        this.slideWay = direction;
        this.pace = 260;
      }
    }
    this.pace = Phaser.Math.Clamp(this.pace, 90, MOVE.topSpeed);
    body.setVelocity(this.slideWay * Math.cos(steep) * this.pace, Math.sin(steep) * this.pace - (this.windy ? FOLD.wind : 0));
    if (Math.floor(this.slid * 17) === Math.floor((this.slid - dt) * 17)) return;
    dash(this.scene, this.view.x - this.slideWay * Math.cos(steep) * 26, this.view.y - 15 - Math.sin(steep) * 26, steep * this.slideWay);
  }

  /** He is himself again, and keeps the speed he has. Returns whether he goes on without his legs. */
  private unfold(stops: boolean): boolean {
    // In a gap that is too low for him he slides on.
    if (!this.hasHeadroom()) {
      if (!stops && this.flight > 0) return true;
      this.dropPlane();
      this.slideSpeed = Math.max(SLIDE.underCeiling, this.pace);
      this.sliding = 0;
      return true;
    }
    const { x: vx, y: vy } = this.body.velocity;
    const jumps = this.buffer > 0;
    // With "twice" the same key folds him again.
    if (this.again <= 0 && this.slid > 0.15) this.verbBuffer = 0;
    this.stopSlide();
    this.body.setVelocity(vx, Math.max(vy, -330));
    if (jumps) this.takeOff(JUMP_SPEED * 0.8);
    return false;
  }

  private dropPlane(): void {
    if (!this.folded) return;
    this.folded = false;
    this.body.setAllowGravity(true);
    sound.play('unfold');
    scraps(this.scene, this.x, this.y - 30, 2);
  }

  /** The verb "slide", and the dive it turns into in the air. Returns whether he is doing it now. */
  private slide(dt: number, direction: number): boolean {
    // Standing against a wall does not count: once he is low, he may fit under it.
    const hitWall = this.low && (this.body.blocked.left || this.body.blocked.right);
    if (!this.low) {
      if (!this.ready('slide') || this.stuck > 0 || this.erased || this.spinning > 0 || !(this.grounded || (this.coyote <= 0 && this.canDive && !this.nearGround()))) return false;
      this.beginVerb('slide');
      sound.play('slide');
      this.sliding = SLIDE.time;
      this.slideWay = direction || this.facing;
      const own = SLIDE.speed * (this.how === 'quickly' ? SLIDE.quickly : 1);
      const already = this.body.velocity.x * this.slideWay;
      this.slideSpeed = Math.min(MOVE.topSpeed, Math.max(own, already));
      this.diving = !this.grounded;
      this.rising = this.diving && this.how === 'upwards' ? SLIDE.riseTime : 0;
      this.slid = 0;
      this.slideSwing = newSwing();
      this.setLow(true);
    }

    this.slid += dt;
    if (this.how === 'upwards' && this.rise(dt, hitWall)) return this.low;
    if (this.diving && !this.grounded) {
      if (!hitWall) {
        this.body.setVelocity(this.slideWay * this.slideSpeed, SLIDE.diveSpeed);
        return true;
      }
      this.stopSlide();
      return false;
    }
    // Landing from a dive: a whole slide follows.
    if (this.diving) dust(this.scene, this.x, this.y, 5);
    this.diving = false;

    const forever = this.how === 'forever';
    if (!forever) this.sliding -= dt * (this.ground === 'w' ? TERRAIN.slideShare : 1);
    const headroom = this.hasHeadroom();
    const enough = forever ? this.verbBuffer > 0 && this.slid > 0.15 : this.sliding <= 0 || !this.grounded;
    if (headroom && (enough || hitWall || this.ground === 'g')) {
      this.verbBuffer = 0;
      this.stopSlide();
      return false;
    }
    // Under a low ceiling he keeps going, and can turn around, until he can stand up again.
    if ((!headroom || forever) && direction !== 0) this.slideWay = direction;
    const eased = Phaser.Math.Linear(MOVE.runSpeed, this.slideSpeed, Math.max(0, this.sliding / SLIDE.time));
    this.body.setVelocityX(this.slideWay * (headroom || this.sliding > 0 ? eased : SLIDE.underCeiling));
    return true;
  }

  /** "slide upwards": out of the air he shoots up, and a wall takes him up too. Returns whether it decides where he goes. */
  private rise(dt: number, hitWall: boolean): boolean {
    const { body } = this;
    if (this.rising <= 0) {
      if (!hitWall || this.sliding <= 0 || this.hasLowGap()) return false;
      this.rising = SLIDE.climbTime;
      this.diving = false;
      dust(this.scene, this.x + this.slideWay * 10, this.y, 4);
    }
    this.rising -= dt;
    if (this.rising > 0 && !body.blocked.up) {
      body.setVelocity(this.slideWay * Math.min(this.slideSpeed, 340), -SLIDE.riseSpeed);
      return true;
    }
    this.rising = 0;
    this.sliding = 0;
    this.diving = false;
    // With no room to stand up he comes down again, still low.
    if (!this.hasHeadroom()) return false;
    body.setVelocityY(body.blocked.up ? 0 : -SLIDE.riseEnd);
    this.stopSlide();
    return true;
  }

  /** Whether the wall in front of him has a gap he fits through while he is low. */
  private hasLowGap(): boolean {
    const col = Math.floor((this.now.x + this.slideWay * (BODY_W / 2 + 3)) / TILE);
    return cellAt(col, Math.floor((this.now.y - 5) / TILE)) !== '#';
  }

  private stopSlide(): void {
    if (!this.low) return;
    const rest = this.folded ? FOLD.rest : SLIDE.rest;
    this.dropPlane();
    this.setLow(false);
    this.diving = false;
    this.rising = 0;
    this.sliding = 0;
    this.endVerb(rest);
  }

  /** Changes how tall the body is while the feet stay where they are. */
  private setLow(low: boolean): void {
    if (low === this.low) return;
    this.low = low;
    const { body } = this;
    const shift = low ? BODY_H - SLIDE_H : SLIDE_H - BODY_H;
    body.setSize(BODY_W, low ? SLIDE_H : BODY_H, false);
    body.offset.y += shift;
    // All three move together, so the engine does not see this as movement.
    body.position.y += shift;
    body.prev.y += shift;
    body.prevFrame.y += shift;
  }

  /** Whether there is room to stand up straight here. */
  private hasHeadroom(): boolean {
    if (!this.low) return true;
    const feet = this.body.bottom;
    for (const x of [this.body.x + 0.5, this.body.right - 0.5]) {
      for (const y of [feet - BODY_H + 1, feet - SLIDE_H]) {
        if (cellAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#') return false;
      }
    }
    return true;
  }

  private changeNoun(): void {
    if (!this.wanted || this.swinging > 0 || !this.alive) return;
    if (this.wanted !== this.words.inSlot('noun')) {
      sound.play('click');
      this.twirling = TWIRL_TIME;
    }
    this.words.equip(this.wanted);
    this.wanted = undefined;
  }

  /** Left mouse button. What flies goes to the cursor, the rest is aimed with W and S. */
  private useNoun(): void {
    const noun = this.noun();
    if (!noun || !this.inHand || this.swinging > 0 || this.low || this.erased || this.spinning > 0 || this.undoing > 0 || !this.inControl()) return;
    if (this.numbed > 0) {
      this.strikeBuffer = 0;
      sound.play('miss');
      return;
    }
    if (this.parrying > 0 || this.parryRest > 0 || this.reloading) return;
    if (this.sinceSwing < this.rests) return;
    this.strikeBuffer = 0;
    this.swingTime = NOUNS[noun].time * this.haste;
    this.short = this.rival !== undefined && Math.abs(this.rival.x - this.x) < DUEL.near;
    this.windUp = this.warns * (this.short ? DUEL.nearShare : 1);
    this.swinging = this.swingTime + this.windUp;
    this.swing = newSwing();
    this.fresh = this.sinceSwing >= PARRY.freshAfter;
    // In a duel nobody swings while nothing can hurt him.
    if (this.rival) this.safe = 0;
    this.swung = -this.windUp;
    this.heldBack = 0;
    this.mark = 0;
    this.released = !this.aims;
    if (noun === 'slingshot') this.rest.slingshot = this.swingTime + BALL.rest * this.haste;
    if (this.released) {
      const aim = this.aim();
      this.strikeAim = aim === 'down' && this.grounded ? 'side' : aim;
    }
    // Aimed at the cursor below him he can only bend down if there is no ground.
    const aim = this.aims && this.strikeAim === 'down' && this.grounded ? 'side' : this.strikeAim;
    this.combo = aim === 'side' && this.sinceSwing < COMBO_TIME ? this.combo + 1 : 0;
    this.move = aim === 'side' ? `side${this.combo % (ATTACKS[noun]?.side.length ?? 1)}` : aim;
    if (this.warns <= 0) this.soundSwing();
    this.plunging = this.strikeAim === 'down' && (noun === 'hammer' || (this.words.has('bouncy') && this.released));
    // Lifting the hammer takes a moment, he hangs in the air for it.
    if (this.plunging && noun === 'hammer') this.body.setVelocityY(Math.min(this.body.velocity.y, -90));
    if (this.aims) this.turnToCursor();
    else this.turnToAim();
    this.blocked = 0;
    this.landing = 0;
  }

  private soundSwing(): void {
    const noun = this.noun();
    const heavy = noun && attackOf(noun, this.move)?.heavy;
    sound.play(heavy || noun === 'hammer' || this.words.has('big') ? 'heavySwing' : 'swing');
  }

  /** W and S aim up and down. Without them he aims the way he faces. */
  private aim(): Aim {
    if (this.isDown('up')) return 'up';
    return this.isDown('down') ? 'down' : 'side';
  }

  /** A and D turn him. Hanging on a wall he turns away from it, nothing can come out of the wall. */
  private turnToAim(): void {
    if (this.clinging) this.facing = -this.wall;
    else if (this.direction() !== 0) this.facing = this.direction();
  }

  /** What he holds, if that is anything. */
  private noun(): NounId | undefined {
    return this.words.inSlot('noun')?.id as NounId | undefined;
  }

  /** Whether his noun is not on its way somewhere. He can use another one meanwhile. */
  get inHand(): boolean {
    const noun = this.noun();
    return !(noun === 'boomerang' ? this.thrown : noun === 'bomb' ? this.bomb || this.reloading : noun === 'yoyo' ? this.yoyo : undefined);
  }

  /** He needs a moment for the next bomb, or for new paper balls. */
  private get reloading(): boolean {
    const noun = this.noun();
    return (noun === 'bomb' || noun === 'slingshot') && this.rest[noun] > 0;
  }

  private size(noun: NounId): NounSize {
    const size = this.words.has('big') ? NOUNS[noun].big : NOUNS[noun].plain;
    return this.words.has('angry') ? { ...size, damage: size.damage * (1 + ADJECTIVES.rage * (HEALTH.word.length - Math.max(1, this.health))) } : size;
  }

  /** What a magnetic noun finds by itself when he throws it. */
  private get seek(): Seek | undefined {
    if (!this.words.has('magnetic')) return undefined;
    return (from, speed) => {
      let nearest: number = ADJECTIVES.seeks;
      let goal: Pt | undefined;
      for (const mob of (this.scene as Arena).mobs) {
        const far = Phaser.Math.Distance.BetweenPoints(from, mob.middle);
        if (mob.gone || far >= nearest || (speed && Math.abs(aside(speed, from, mob.middle)) > 1.6)) continue;
        nearest = far;
        goal = mob.middle;
      }
      return goal;
    };
  }

  /** A magnetic noun pulls light enemies to its tip while he swings it. */
  private attract(): void {
    const noun = this.noun();
    if (!noun || this.aims || this.swinging <= 0 || this.strikeAim !== 'side' || !this.words.has('magnetic') || this.swingProgress() > NOUNS[noun].hits[1]) return;
    for (const mob of (this.scene as Arena).mobs) {
      const away = (mob.x - this.x) * this.facing;
      if (!mob.gone && mob.movable && away > ADJECTIVES.holds && away < ADJECTIVES.magnetReach + this.size(noun).length && Math.abs(mob.middle.y - this.middle.y) < 70) mob.attract(-this.facing * ADJECTIVES.magnetPull);
    }
  }

  /** How long his noun takes for everything, from the adjective. 1 = normal. */
  private get haste(): number {
    return this.words.has('light') ? ADJECTIVES.lightTime : this.words.has('big') ? ADJECTIVES.bigTime : 1;
  }

  private push(noun: NounId): number {
    const kind: NounKind = NOUNS[noun];
    return kind.push * (this.words.has('bouncy') ? ADJECTIVES.bouncyPush : 1);
  }

  /** Puts the equipped noun in his hand, changed by the adjective. */
  private holdNoun(): void {
    const { scene } = this;
    prepareStances(scene, this.words.foundOf('noun').map(({ id }) => id as NounId));
    const noun = this.noun();
    const adjective = this.words.inSlot('adjective')?.id;
    // Words change for other reasons too, like a verb that wears.
    const holding = `${noun}-${adjective}`;
    if (holding === this.holding) return;
    this.holding = holding;
    this.plunging = false;
    this.swinging = this.combo = 0;
    this.released = true;
    if (noun !== 'umbrella') return;
    const big = this.words.has('big');
    const open = drawnTexture(scene, `open-umbrella-${big}`, OPEN.width, OPEN.height, (pencil, ctx) => {
      ctx.translate(OPEN.handX, OPEN.handY);
      drawOpenUmbrella(pencil, big);
    });
    this.openUmbrella.setTexture(open);
  }

  /** The noun in his hand the way it looks right now. */
  private showHeld(noun: NounId): void {
    const { scene } = this;
    const adjective = this.words.inSlot('adjective')?.id;
    const size = this.size(noun);
    if (noun === 'whip' && this.swinging > 0) {
      const at = momentOf(noun, drawingAt(noun, this.shownProgress()));
      const { back, up, front } = whipBox(size);
      const key = drawnTexture(scene, `whip-${adjective}-${at.toFixed(3)}`, back + front, up * 2, (pencil, ctx) => {
        ctx.translate(back, up);
        drawWhipping(pencil, size, at, adjective);
      });
      // Every other time it comes from below.
      this.held.setTexture(key).setOrigin(back / (back + front), 0.5).setScale(1 / RES, (this.move === 'side1' ? -1 : 1) / RES);
      return;
    }
    const pull: Pull = this.swinging <= 0 || !SHOOTS.includes(noun) ? 'rest' : this.released ? 'shot' : 'drawn';
    const { back, up, front } = nounBox(noun, size);
    const key = drawnTexture(scene, `noun-${noun}-${adjective}-${pull}`, back + front, up * 2, (pencil, ctx) => {
      ctx.translate(back, up);
      drawNoun(pencil, ctx, noun, size, adjective, pull);
    });
    this.held.setTexture(key).setOrigin(back / (back + front), 0.5).setScale(1 / RES);
  }

  /** He faces where he goes, or where he aims. */
  private turn(): void {
    const direction = this.direction();
    if (this.low) this.facing = this.slideWay;
    else if (direction !== 0 && this.swinging <= 0 && this.parrying <= 0 && this.blocked <= 0) this.facing = direction;
    else if (direction === 0 && this.aims && this.swinging <= 0 && this.parrying <= 0 && this.blocked <= 0 && this.inControl()) this.turnToCursor();
    if (this.low || !this.aims) this.heading = this.facing;
    else if (direction !== 0) this.heading = direction;
  }

  update(delta: number): void {
    this.turn();
    super.update(delta);
    if (!this.scene.physics.world.isPaused) this.press = Phaser.Math.Linear(1, this.press, Math.exp(-delta / 70));
    this.view.setScale(this.facing * (2 - this.press), this.press);
    this.glue.setVisible(this.stuck > 0 && this.grounded);
    this.stars.setVisible(this.dizzy > 0 && this.alive).setTexture(dizzyStars(this.scene, Math.floor(this.scene.time.now / 140) % 3));
    // Shooting up he flies feet first, and along a wall he lies against it.
    const steep = this.rising <= 0 ? 0 : this.body.blocked.left || this.body.blocked.right ? 90 : 48;
    this.view.setAngle(-steep * this.facing);
    if (steep > 0) this.view.setPosition(this.view.x + this.facing * 10, this.view.y - 6);
    const blink = this.alive && this.blinking && this.safe > 0 && Math.floor(this.safe * 12) % 2 === 1;
    this.view.setAlpha(this.erased ? (this.ghost ? 0.22 : 0) : blink ? 0.3 : 1);
    this.showSpin();
    this.showVerb();

    const noun = this.noun();
    const act = this.pickAct(this.direction());
    const attack = this.swinging > 0 && act.startsWith(this.move) ? attackOf(noun, this.move) : undefined;
    const { anims } = this.figure;
    // Every noun is held in its own way.
    const anim = animFor(this.scene, act, this.inHand || this.swinging > 0 || noun === 'yoyo' ? noun : undefined);
    const { frames } = this.scene.anims.get(anim)!;
    const show = (index: number) => {
      const { textureKey, textureFrame } = frames[Phaser.Math.Clamp(index, 0, frames.length - 1)];
      anims.stop();
      this.figure.setTexture(textureKey, textureFrame);
    };
    // Which drawing of the attack this is.
    const drawing = noun && attack ? drawingAt(noun, this.shownProgress()) : 0;
    if (act === 'aim' || act === 'airAim') {
      const angle = Phaser.Math.RadToDeg(Math.atan2(this.way.y, this.way.x * this.facing));
      const pulls = this.swinging > 0 && !this.released;
      const breathes = Math.floor(this.scene.time.now / 250) % 2 === 1;
      show(Math.round((Phaser.Math.Clamp(angle, -90, 90) + 90) / AIM_STEP) * AIM_FRAMES.count + (pulls ? AIM_FRAMES.pull : breathes ? AIM_FRAMES.breathe : AIM_FRAMES.aim));
    } else if (attack) {
      // The attack is shown by how far along it is, so it always ends on time.
      show(drawing);
    } else {
      this.figure.play(anim, true);
      anims.timeScale = act === 'run' ? Math.max(0.5, Math.abs(this.body.velocity.x) / MOVE.runSpeed) : 1;
    }

    // Backwards he looks the way he looked then.
    if (this.undone) {
      anims.stop();
      this.figure.setTexture(this.undone.frame.texture.key, this.undone.frame.name);
    }
    const grip = gripOf(this.figure.frame);
    const progress = this.shownProgress();
    const opens = attack?.opens === true && progress > attack.cut[0] + 0.04 && progress < 0.88;
    this.held.setVisible(noun !== undefined && this.inHand && !this.floating && !opens && !this.folded);
    if (noun) this.showHeld(noun);
    this.held.setPosition(grip.x, grip.y).setAngle(this.aboveGround(grip));
    if (act === 'aim' || act === 'airAim') this.aimHeld();
    this.playWith(act, grip);

    this.openUmbrella.setPosition(grip.x, grip.y).setVisible(this.floating || opens);
    // It opens with a jerk: too wide first.
    const wide = opens ? Phaser.Math.Clamp((progress - attack.cut[0]) * 9, 0.4, 1.18) - Phaser.Math.Clamp((progress - 0.36) * 2, 0, 0.18) : 1;
    this.openUmbrella.setAngle(opens && this.move !== 'up' ? 90 : 0).setScale(wide / RES, 1 / RES);
    this.spikes.setVisible(this.low && this.how === 'dangerously' && !this.folded);
    this.thrown?.update(this.blend);
    for (const thing of this.flying) thing.update(this.blend);

    const air = act.endsWith(':air') || act === 'down';
    // What he throws is not a blade. Only his hand leaves a trail.
    const blade = noun && (AIMED.includes(noun) && noun !== 'pencil' ? { length: 15, width: 4 } : this.size(noun));
    const smear = noun && blade && attack ? smearAt(this.scene, `${noun}:${act}`, attack, blade, momentOf(noun, drawing), air, AIMED.includes(noun) ? undefined : this.words.inSlot('adjective')?.id) : undefined;
    // Falling on and on, he has left it behind.
    showSmear(this.smear, this.plunging && this.swung > this.swingTime * 0.8 ? undefined : smear);
    this.guard.setVisible(this.parrying > 0).setRotation(this.scene.time.now / 90);
  }

  /** What he does with a noun when he does not need it: he twirls it, lets the shield hang down, or plays with the yo-yo. */
  private playWith(act: Act, grip: { x: number; y: number }): void {
    const noun = this.noun();
    const free = this.swinging <= 0 && ['idle', 'run', 'jump', 'fall', 'land', 'skid'].includes(act);
    if (free && this.twirling > 0 && TWIRLED.includes(noun)) {
      const left = this.twirling / TWIRL_TIME;
      this.held.angle -= 360 * left * left;
    }
    if (noun === 'shield' && this.shieldRest > 0 && this.swinging <= 0 && act !== 'parry') this.held.angle += 62 * Math.min(1, this.shieldRest * 5);
    const plays = free && noun === 'yoyo' && this.inHand;
    this.string.setVisible(plays);
    if (!plays || !noun) return;
    const { width } = this.size(noun);
    const down = 4 + width / 2 + 20 * Math.abs(Math.sin(this.scene.time.now / 300));
    // It is drawn next to his hand, and now hangs below it.
    this.held.setPosition(grip.x - width * 0.55, grip.y + down).setAngle(0);
    stretch(this.string, grip, { x: grip.x, y: grip.y + down });
  }

  /** A long noun does not go into the ground he stands on. */
  private aboveGround(grip: { y: number; angle: number }): number {
    const noun = this.noun();
    const angle = Phaser.Math.Angle.WrapDegrees(grip.angle);
    if (!noun || !this.grounded || (this.swinging > 0 && this.move === 'down') || angle <= 0) return angle;
    const { length, width } = this.size(noun);
    const room = -grip.y - (noun === 'hammer' ? width * 0.7 : 0);
    const steepest = Phaser.Math.RadToDeg(Math.asin(Phaser.Math.Clamp(room / length, 0, 1)));
    return angle > 90 ? Math.max(angle, 180 - steepest) : Math.min(angle, steepest);
  }

  /** A bow points right at the cursor. A shot throws it back a little. */
  private aimHeld(): void {
    const way = { x: this.way.x * this.facing, y: this.way.y };
    const far = BOW.reach - this.kick * 8;
    this.held.setPosition(BOW.shoulder.x + way.x * far, BOW.shoulder.y + way.y * far).setRotation(Math.atan2(way.y, way.x));
  }

  /** He turns so fast that he looks thin and wide in turns. */
  private showSpin(): void {
    const spins = this.spinning > 0;
    this.whirl.setVisible(spins);
    if (!spins) return;
    const reach = this.spinReach();
    const spiky = this.how === 'dangerously';
    const key = drawnTexture(this.scene, `whirl-${reach}-${spiky}`, reach * 2 + 24, 84, (pencil, ctx) => {
      ctx.translate(reach + 12, 42);
      drawWhirl(pencil, reach, spiky);
    });
    const turn = this.spun * (this.how === 'quickly' ? 34 : 24);
    this.whirl.setTexture(key).setScale(((turn / Math.PI) % 2 < 1 ? 1 : -1) / RES, 1 / RES);
    this.view.scaleX = this.facing * Math.cos(turn) * 0.9 + 0.12;
    // The lines around him keep their width.
    this.whirl.scaleX /= Math.abs(this.view.scaleX) < 0.05 ? 0.05 : this.view.scaleX;
  }

  /** The plane, the thread, and what an electric enemy did to him. */
  private showVerb(): void {
    const { scene, view, folded, thread } = this;
    this.figure.setVisible(!folded);
    this.plane.setVisible(folded);
    if (folded) {
      const spiky = this.how === 'dangerously';
      const key = drawnTexture(scene, `plane-${spiky}`, 110, 60, (pencil, ctx) => {
        ctx.translate(50, 31);
        drawPlane(pencil, spiky);
      });
      // It is folded in a moment.
      const size = Math.min(1, 0.45 + this.slid * 7);
      this.plane.setTexture(key).setOrigin(50 / 110, 31 / 60).setAngle(this.nose).setScale(size / RES, (size * (1 + Math.sin(this.slid * 19) * 0.06)) / RES);
    }
    this.sparks.setVisible(this.numbed > 0 && this.alive).setTexture(sparksTexture(scene, Math.floor(scene.time.now / 90) % 3));
    if (!thread) return;
    if (this.onThread && this.alive) {
      // He hangs from his hand, so he points to where it pulls him.
      const [dx, dy] = [thread.end.x - view.x, thread.end.y - (view.y - HAND)];
      const lean = this.hangs ? Math.sin(scene.time.now / 420) * 0.09 : Phaser.Math.Clamp(Math.atan2(dx, -dy), -1.25, 1.25);
      view.setRotation(lean).setPosition(view.x - Math.sin(lean) * HAND, view.y - HAND + Math.cos(lean) * HAND);
      const up = HAND + 18;
      thread.update({ x: view.x + Math.sin(lean) * up + Math.cos(lean) * this.facing * 12, y: view.y - Math.cos(lean) * up + Math.sin(lean) * this.facing * 12 });
      return;
    }
    thread.update({ x: view.x + this.facing * 13, y: view.y - HAND });
  }

  /** 0 at the start of a swing, 1 at the end or when not swinging. */
  private swingProgress(): number {
    return Phaser.Math.Clamp(1 - this.swinging / this.swingTime, 0, 1);
  }

  /** How far along the attack is that he shows. A strike down waits at its lowest point until he lands. */
  private shownProgress(): number {
    const progress = this.plunging ? Math.min(PLUNGE_AT, this.swung / this.swingTime) : this.swingProgress();
    const noun = this.noun();
    if (this.warns <= 0 || !noun || this.swinging <= 0) return progress;
    // He draws back quickly, and stays like that until he swings.
    const back = (attackOf(noun, this.move)?.cut[0] ?? 0) * 0.96;
    return Math.max(progress, back * Math.min(1, (this.swung + this.windUp) / Math.min(0.08, this.windUp)));
  }

  private pickAct(direction: number): Act {
    const { x: vx, y: vy } = this.body.velocity;
    if (!this.alive) return this.grounded ? 'dead' : 'hurt';
    if (this.low) return 'slide';
    if (this.knocked > 0) return 'hurt';
    if (this.parrying > 0 || this.blocked > 0) return 'parry';
    if (this.spinning > 0) return 'float';
    const noun = this.noun();
    const standing = this.grounded || this.coyote > 0;
    if (this.swinging > 0 && SHOOTS.includes(noun)) return standing ? 'aim' : 'airAim';
    if (this.swinging > 0) return this.move === 'down' ? 'down' : standing ? this.move : `${this.move}:air`;
    if (this.floating || this.onThread) return 'float';
    if (this.clinging) return 'wall';
    // He follows the cursor with it, unless that is behind him.
    const aiming = SHOOTS.includes(noun) && this.way.x * this.facing > -0.13;
    if (aiming && (!standing || vy < 0)) return 'airAim';
    if (!this.grounded && this.coyote <= 0) return vy < 0 ? 'jump' : 'fall';
    if (vy < 0) return 'jump';
    if (direction !== 0 && vx * direction < -40) return 'skid';
    if (Math.abs(vx) > 25) return 'run';
    if (aiming) return 'aim';
    return this.landing > 0 ? 'land' : 'idle';
  }

  /** S and jump together, standing on a ruler. Returns whether he drops. */
  private dropThroughRuler(): boolean {
    if (!this.grounded || this.low) return false;
    if (this.lines.some((line) => line.holdsHim)) {
      this.dropping = MOVE.dropTime;
      this.coyote = 0;
      return true;
    }
    const row = Math.round(this.now.y / TILE);
    const left = cellAt(Math.floor((this.now.x - BODY_W / 2) / TILE), row);
    const right = cellAt(Math.floor((this.now.x + BODY_W / 2 - 0.01) / TILE), row);
    if (left === '#' || right === '#') return false;
    this.dropping = MOVE.dropTime;
    this.coyote = 0;
    return true;
  }

  /** Not while a hit throws him back, and not when his health is gone. */
  private inControl(): boolean {
    return this.alive && this.knocked <= 0;
  }

  private direction(): number {
    if (!this.inControl()) return 0;
    if (this.lock > 0) return this.lockWay;
    return Number(this.isDown('right')) - Number(this.isDown('left'));
  }

  private isDown(key: Key): boolean {
    return this.controls.isDown(key);
  }
}

function approach(value: number, target: number, amount: number): number {
  return value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);
}

function spikesTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'spikes', 80, 60, (pencil, ctx) => {
    ctx.translate(20, 50);
    drawSpikes(pencil);
  });
}

/** Bent pencil lines all around him while he guards. */
function guardTexture(scene: Phaser.Scene): string {
  return drawnTexture(scene, 'guard', 120, 120, (pencil) => {
    for (let k = 0; k < 4; k++) {
      for (const [radius, dark] of [[45, 1.3], [51, 0.8]]) {
        const points = Array.from({ length: 13 }, (_, i) => {
          const angle = (k + 0.5) * (Math.PI / 2) + ((i - 6) / 6) * 0.6;
          return { x: 60 + Math.cos(angle) * radius, y: 60 + Math.sin(angle) * radius };
        });
        pencil.stroke(points, { width: 2.2, dark, wobble: 0.5 });
      }
    }
  });
}

/** Lightning around him. There are three drawings of it. */
function sparksTexture(scene: Phaser.Scene, frame: number): string {
  return drawnTexture(scene, `numb:${frame}`, 90, 90, (pencil, _ctx, rnd) => {
    for (let i = 0; i < 4; i++) {
      const angle = ((i + frame / 3) / 4) * Math.PI * 2;
      const [x, y] = [45 + Math.cos(angle) * 27, 45 + Math.sin(angle) * 33];
      pencil.stroke([{ x: x - 6, y: y - 6 }, { x: x + 3, y: y - 2 - rnd() * 3 }, { x: x - 2, y: y + 2 }, { x: x + 6, y: y + 7 }], { width: 2, dark: 1.7, wobble: 0.1, taper: false });
    }
  });
}
