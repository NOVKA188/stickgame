import type { NounId } from './nounArt';
import type { Pt } from './pencil';
import { handOf, type Pose } from './stickman';

/** One moment of an attack. The drawings between two moments are worked out. What a moment leaves out stays as it was. */
interface Moment {
  /** From 0, the start of the attack, to 1. */
  at: number;
  /** His near hand, measured from his shoulders, and which way the noun in it points, in degrees. */
  hand?: [number, number];
  grip?: number;
  /** His free hand. */
  other?: [number, number];
  /** Forward lean, in radians. */
  lean?: number;
  /** How far his hips are from where they are when he stands. */
  hip?: [number, number];
  /** The far foot and the near foot. In the air he does something else with them. */
  feet?: [number, number, number, number];
  /** Turns all of him around, in degrees. */
  roll?: number;
}

export interface Attack {
  moments: Moment[];
  /** Between these two the noun races through the air, and leaves a smear behind. */
  cut: [number, number];
  /** Straight ahead instead of around him. */
  stab?: boolean;
  /** Both hands are on the noun: the far one is this far along it from the near one. */
  both?: number;
  /** Lands with all his weight. */
  heavy?: boolean;
  /** Breaks the ground where it lands. */
  quake?: boolean;
  /** An umbrella opens during this one. */
  opens?: boolean;
}

export interface Moves {
  /** One after the other, if he goes on attacking. */
  side: Attack[];
  up: Attack;
  down: Attack;
}

/** His feet while he attacks in the air. */
const AIR_FEET: Moment['feet'] = [-10, -4, 10, -14];
const TUCKED: Moment['feet'] = [-12, -13, 9, -18];

/** Both hands over his head, and then the point goes straight down. */
const plunge = (both?: number): Attack => ({
  cut: [0.16, 0.4],
  stab: true,
  both,
  heavy: true,
  moments: [
    { at: 0, hand: [9, -9], grip: 70, other: [-10, -14], lean: 0.05, feet: TUCKED },
    { at: 0.18, hand: [8, -21], grip: 90, lean: -0.08, hip: [0, -3] },
    { at: 0.36, hand: [6, 17], grip: 90, other: [-15, -14], lean: 0.2, hip: [0, -5], feet: [-14, -16, 7, -21] },
    { at: 1, hand: [6, 14], grip: 90, lean: 0.12 },
  ],
});

/** What he throws with one hand leaves it in the middle of this. */
const throwing: Moves = {
  side: [
    {
      cut: [0.24, 0.6],
      moments: [
        { at: 0, hand: [-13, -9], grip: -110, other: [17, 1], lean: -0.1, hip: [-3, 1], feet: [-13, 0, 11, 0] },
        { at: 0.25, hand: [-19, -5], grip: -165, other: [21, -6], lean: -0.3, hip: [-7, 2], feet: [-13, 0, 15, -7] },
        { at: 0.44, hand: [19, -10], grip: -25, other: [-8, 12], lean: 0.28, hip: [8, 2], feet: [-18, 0, 20, 0] },
        { at: 0.62, hand: [16, 14], grip: 55, other: [-20, 1], lean: 0.5, hip: [11, 6], feet: [-22, -5, 21, 0] },
        { at: 1, hand: [12, 13], grip: 60, other: [-14, 9], lean: 0.2, hip: [4, 2], feet: [-13, 0, 14, 0] },
      ],
    },
  ],
  up: {
    cut: [0.24, 0.6],
    moments: [
      { at: 0, hand: [4, 14], grip: 60, other: [14, -4], lean: 0.1, hip: [0, 3], feet: [-11, 0, 10, 0] },
      { at: 0.25, hand: [-8, 19], grip: 120, other: [16, -10], lean: 0.32, hip: [0, 9] },
      { at: 0.44, hand: [14, -17], grip: -50, other: [-12, 12], lean: -0.08, hip: [2, -4], feet: [-9, 0, 9, -3] },
      { at: 0.62, hand: [-2, -23], grip: -100, other: [-14, 14], lean: -0.2, hip: [1, -5] },
      { at: 1, hand: [8, -8], grip: -70, other: [-10, 14], lean: 0, hip: [0, 0], feet: [-10, 0, 10, 0] },
    ],
  },
  down: {
    cut: [0.24, 0.6],
    moments: [
      { at: 0, hand: [-4, -17], grip: -100, other: [15, 4], lean: 0, feet: AIR_FEET },
      { at: 0.25, hand: [-10, -20], grip: -140, other: [18, -2], lean: -0.2, hip: [-3, -3] },
      { at: 0.44, hand: [20, 2], grip: 20, other: [-12, 4], lean: 0.35, hip: [4, 2] },
      { at: 0.62, hand: [7, 20], grip: 90, other: [-20, -6], lean: 0.6, hip: [3, 0], feet: [-20, -10, 6, -16] },
      { at: 1, hand: [10, 14], grip: 70, other: [-14, 5], lean: 0.2, hip: [0, 0], feet: AIR_FEET },
    ],
  },
};

export const ATTACKS: Partial<Record<NounId, Moves>> = {
  // Down, up again, and then all the way around him.
  sword: {
    side: [
      {
        cut: [0.17, 0.5],
        moments: [
          { at: 0, hand: [-3, -14], grip: -125, other: [14, 5], lean: -0.06, hip: [-2, 1], feet: [-12, 0, 11, 0] },
          { at: 0.17, hand: [-14, -12], grip: -178, other: [18, -4], lean: -0.24, hip: [-7, 2], feet: [-13, 0, 14, -5] },
          { at: 0.34, hand: [18, -12], grip: -38, other: [-9, 11], lean: 0.26, hip: [7, 3], feet: [-18, 0, 20, 0] },
          { at: 0.5, hand: [16, 14], grip: 64, other: [-20, 2], lean: 0.46, hip: [10, 6], feet: [-20, 0, 22, 0] },
          { at: 0.78, hand: [9, 18], grip: 92, other: [-20, -3], lean: 0.42 },
          { at: 1, hand: [14, 10], grip: 10, other: [-15, 11], lean: 0.15, hip: [3, 2], feet: [-13, 0, 13, 0] },
        ],
      },
      {
        cut: [0.17, 0.5],
        moments: [
          { at: 0, hand: [4, 18], grip: 110, other: [-15, 5], lean: 0.36, hip: [5, 6], feet: [-17, 0, 17, 0] },
          { at: 0.17, hand: [-11, 15], grip: 168, other: [14, 6], lean: 0.42, hip: [1, 9] },
          { at: 0.34, hand: [20, 5], grip: 12, other: [-14, 9], lean: 0.12, hip: [8, 2] },
          { at: 0.5, hand: [8, -21], grip: -96, other: [-18, 10], lean: -0.18, hip: [8, -3], feet: [-15, 0, 19, 0] },
          { at: 0.78, hand: [-7, -20], grip: -142, other: [-15, 13], lean: -0.26, hip: [6, -2] },
          { at: 1, hand: [11, 1], grip: -62, other: [-13, 13], lean: 0, hip: [1, 0], feet: [-12, 0, 12, 0] },
        ],
      },
      {
        cut: [0.14, 0.52],
        heavy: true,
        moments: [
          { at: 0, hand: [-8, 11], grip: -190, other: [13, 6], lean: 0.12, hip: [-3, 4], feet: [-13, 0, 13, 0] },
          { at: 0.15, hand: [-17, 7], grip: -222, other: [18, 0], lean: -0.05, hip: [-6, 8] },
          { at: 0.32, hand: [0, -23], grip: -92, other: [-10, 10], lean: 0.02, hip: [3, -8], feet: [-14, -3, 12, -14] },
          { at: 0.5, hand: [15, 15], grip: 66, other: [-20, -5], lean: 0.58, hip: [12, 9], feet: [-22, 0, 23, 0] },
          { at: 0.8, hand: [6, 20], grip: 104, other: [-20, -9], lean: 0.56 },
          { at: 1, hand: [14, 9], grip: -20, other: [-15, 11], lean: 0.18, hip: [4, 3], feet: [-14, 0, 14, 0] },
        ],
      },
    ],
    up: {
      cut: [0.17, 0.56],
      moments: [
        { at: 0, hand: [10, 15], grip: 62, other: [-12, 10], lean: 0.2, hip: [0, 5], feet: [-12, 0, 12, 0] },
        { at: 0.18, hand: [0, 19], grip: 112, other: [-14, 3], lean: 0.34, hip: [-1, 10] },
        { at: 0.38, hand: [19, -10], grip: -38, other: [-14, 12], lean: -0.05, hip: [2, -4], feet: [-9, 0, 9, -3] },
        { at: 0.56, hand: [-3, -23], grip: -118, other: [-14, 16], lean: -0.2, hip: [0, -6] },
        { at: 0.8, hand: [-13, -16], grip: -158, other: [-9, 17], lean: -0.2 },
        { at: 1, hand: [10, -1], grip: -70, other: [-12, 13], lean: 0, hip: [0, 0], feet: [-11, 0, 11, 0] },
      ],
    },
    down: plunge(-7),
  },

  // Over his head into the ground, and back up like a golf club.
  hammer: {
    side: [
      {
        cut: [0.34, 0.54],
        both: -8,
        heavy: true,
        quake: true,
        moments: [
          { at: 0, hand: [9, 3], grip: -142, lean: -0.05, hip: [-1, 1], feet: [-12, 0, 12, 0] },
          { at: 0.3, hand: [-10, -16], grip: -212, lean: -0.38, hip: [-9, 3], feet: [-13, 0, 14, -11] },
          { at: 0.43, hand: [10, -20], grip: -84, lean: 0.02, hip: [3, -8], feet: [-15, 0, 17, -6] },
          { at: 0.53, hand: [16, 13], grip: 40, lean: 0.56, hip: [12, 9], feet: [-22, 0, 22, 0] },
          { at: 0.64, hand: [15, 10], grip: 32, lean: 0.5, hip: [11, 7] },
          { at: 0.76, hand: [16, 13], grip: 41, lean: 0.54, hip: [12, 9] },
          { at: 1, hand: [11, 9], grip: -70, lean: 0.05, hip: [2, 1], feet: [-12, 0, 13, 0] },
        ],
      },
      {
        cut: [0.33, 0.62],
        both: -8,
        moments: [
          { at: 0, hand: [6, 14], grip: 112, lean: 0.3, hip: [2, 4], feet: [-15, 0, 15, 0] },
          { at: 0.3, hand: [-15, 9], grip: 205, lean: 0.3, hip: [-6, 9] },
          { at: 0.45, hand: [6, 20], grip: 82, lean: 0.36, hip: [2, 8] },
          { at: 0.58, hand: [18, -10], grip: -44, lean: -0.18, hip: [10, -2], feet: [-16, -3, 17, 0] },
          { at: 0.76, hand: [0, -21], grip: -118, lean: -0.36, hip: [8, -3] },
          { at: 1, hand: [11, 6], grip: -140, lean: 0, hip: [1, 0], feet: [-12, 0, 12, 0] },
        ],
      },
    ],
    up: {
      cut: [0.34, 0.62],
      both: -8,
      heavy: true,
      moments: [
        { at: 0, hand: [10, 10], grip: 40, lean: 0.15, hip: [0, 4], feet: [-13, 0, 12, 0] },
        { at: 0.32, hand: [-5, 19], grip: 128, lean: 0.42, hip: [-2, 12] },
        { at: 0.48, hand: [18, -10], grip: -36, lean: -0.08, hip: [3, -5], feet: [-9, 0, 9, -4] },
        { at: 0.62, hand: [-1, -22], grip: -98, lean: -0.24, hip: [0, -8] },
        { at: 0.82, hand: [-3, -22], grip: -108, lean: -0.24, hip: [0, -5] },
        { at: 1, hand: [11, 7], grip: -140, lean: 0, hip: [0, 0], feet: [-12, 0, 12, 0] },
      ],
    },
    // Heels over head, and then into the ground.
    down: {
      cut: [0.06, 0.52],
      both: -8,
      heavy: true,
      moments: [
        { at: 0, hand: [11, -4], grip: -130, lean: 0, feet: TUCKED, roll: 0 },
        { at: 0.36, hand: [13, -12], grip: -80, lean: 0.25, hip: [0, 2], roll: 320 },
        { at: 0.5, hand: [10, 17], grip: 84, lean: 0.3, hip: [0, -4], roll: 360 },
        { at: 1, hand: [10, 16], grip: 84, lean: 0.25, roll: 360 },
      ],
    },
  },

  // Like a fencer: a lunge, a slap, and then it opens right in their face.
  umbrella: {
    side: [
      {
        cut: [0.15, 0.36],
        stab: true,
        moments: [
          { at: 0, hand: [3, 4], grip: -6, other: [-14, -8], lean: -0.05, hip: [-3, 2], feet: [-12, 0, 12, 0] },
          { at: 0.16, hand: [-10, 1], grip: -3, other: [-17, -12], lean: -0.2, hip: [-9, 5], feet: [-14, 0, 12, -5] },
          { at: 0.33, hand: [23, 0], grip: 0, other: [-21, -9], lean: 0.36, hip: [13, 8], feet: [-24, 0, 25, 0] },
          { at: 0.72, hand: [22, 1], grip: 1, lean: 0.34, hip: [13, 8] },
          { at: 1, hand: [14, 6], grip: 45, other: [-12, 8], lean: 0.05, hip: [2, 1], feet: [-11, 0, 12, 0] },
        ],
      },
      {
        cut: [0.16, 0.5],
        moments: [
          { at: 0, hand: [6, -14], grip: -80, other: [-13, 4], lean: 0, hip: [-1, 0], feet: [-11, 0, 11, 0] },
          { at: 0.17, hand: [-10, -17], grip: -158, other: [15, 0], lean: -0.22, hip: [-5, 0] },
          { at: 0.35, hand: [20, -8], grip: -26, other: [-14, 6], lean: 0.24, hip: [8, 3], feet: [-17, 0, 20, 0] },
          { at: 0.5, hand: [17, 13], grip: 58, other: [-20, 1], lean: 0.44, hip: [10, 6] },
          { at: 0.78, hand: [13, 16], grip: 74, lean: 0.4 },
          { at: 1, hand: [14, 6], grip: 70, other: [-12, 8], lean: 0.1, hip: [2, 1], feet: [-11, 0, 12, 0] },
        ],
      },
      {
        cut: [0.16, 0.34],
        stab: true,
        opens: true,
        heavy: true,
        both: -6,
        moments: [
          { at: 0, hand: [4, 7], grip: 0, lean: -0.05, hip: [-3, 3], feet: [-13, 0, 12, 0] },
          { at: 0.17, hand: [-7, 6], grip: 0, lean: -0.26, hip: [-9, 6] },
          { at: 0.32, hand: [19, 3], grip: 0, lean: 0.34, hip: [11, 7], feet: [-23, 0, 21, 0] },
          { at: 0.8, hand: [17, 3], grip: 0, lean: 0.3, hip: [9, 6] },
          { at: 1, hand: [14, 6], grip: 50, lean: 0.05, hip: [2, 1], feet: [-11, 0, 12, 0] },
        ],
      },
    ],
    up: {
      cut: [0.16, 0.38],
      stab: true,
      opens: true,
      moments: [
        { at: 0, hand: [9, 6], grip: -70, other: [-12, 12], lean: 0.1, hip: [0, 4], feet: [-11, 0, 11, 0] },
        { at: 0.17, hand: [7, 12], grip: -88, other: [-14, 6], lean: 0.12, hip: [0, 10] },
        { at: 0.35, hand: [6, -22], grip: -90, other: [-15, 14], lean: -0.05, hip: [0, -5], feet: [-7, 0, 7, -4] },
        { at: 0.8, hand: [6, -21], grip: -90, hip: [0, -3] },
        { at: 1, hand: [13, -2], grip: -40, other: [-12, 12], lean: 0, hip: [0, 0], feet: [-10, 0, 10, 0] },
      ],
    },
    down: plunge(-6),
  },

  // Low out of the hips, and then over the shoulder.
  spear: {
    side: [
      {
        cut: [0.18, 0.4],
        stab: true,
        both: 15,
        moments: [
          { at: 0, hand: [-4, 8], grip: 0, lean: -0.02, hip: [-3, 2], feet: [-14, 0, 13, 0] },
          { at: 0.19, hand: [-18, 5], grip: 0, lean: -0.24, hip: [-11, 6], feet: [-17, 0, 12, -5] },
          { at: 0.37, hand: [12, 2], grip: 0, lean: 0.42, hip: [13, 8], feet: [-25, 0, 25, 0] },
          { at: 0.7, hand: [10, 3], grip: 0, lean: 0.38, hip: [12, 8] },
          { at: 1, hand: [3, 12], grip: -11, lean: 0.06, hip: [1, 2], feet: [-13, 0, 12, 0] },
        ],
      },
      {
        cut: [0.18, 0.4],
        stab: true,
        heavy: true,
        moments: [
          { at: 0, hand: [-6, -12], grip: 2, other: [14, 0], lean: -0.08, hip: [-3, 1], feet: [-13, 0, 13, 0] },
          { at: 0.19, hand: [-20, -13], grip: 2, other: [21, -4], lean: -0.36, hip: [-11, 3], feet: [-14, 0, 14, -12] },
          { at: 0.37, hand: [19, -4], grip: 3, other: [-16, 8], lean: 0.5, hip: [14, 9], feet: [-26, -2, 26, 0] },
          { at: 0.7, hand: [18, -2], grip: 4, other: [-20, 2], lean: 0.46, hip: [13, 9] },
          { at: 1, hand: [4, 10], grip: -10, other: [16, 8], lean: 0.08, hip: [1, 2], feet: [-13, 0, 12, 0] },
        ],
      },
    ],
    up: {
      cut: [0.18, 0.4],
      stab: true,
      both: 15,
      moments: [
        { at: 0, hand: [7, 10], grip: -80, lean: 0.05, hip: [0, 4], feet: [-12, 0, 12, 0] },
        { at: 0.19, hand: [7, 20], grip: -90, lean: 0.12, hip: [0, 12] },
        { at: 0.37, hand: [6, -10], grip: -90, lean: -0.04, hip: [0, -6], feet: [-7, 0, 7, -4] },
        { at: 0.7, hand: [6, -7], grip: -90, hip: [0, -4] },
        { at: 1, hand: [4, 10], grip: -40, lean: 0, hip: [0, 1], feet: [-12, 0, 12, 0] },
      ],
    },
    down: plunge(-12),
  },

  boomerang: throwing,
  yoyo: throwing,

  // Too heavy for one hand: over his head, or up from between his knees.
  bomb: {
    side: [
      {
        cut: [0.28, 0.62],
        moments: [
          { at: 0, hand: [2, -10], grip: 0, other: [13, -8], lean: -0.05, hip: [-2, 1], feet: [-12, 0, 11, 0] },
          { at: 0.28, hand: [-13, -17], grip: -12, other: [-4, -22], lean: -0.42, hip: [-9, 2], feet: [-12, 0, 13, -12] },
          { at: 0.44, hand: [14, -17], grip: 0, other: [21, -10], lean: 0.18, hip: [6, 0], feet: [-18, 0, 19, 0] },
          { at: 0.64, hand: [14, 14], grip: 30, other: [18, 14], lean: 0.66, hip: [12, 8], feet: [-24, -8, 21, 0] },
          { at: 1, hand: [12, 14], grip: 0, other: [16, 12], lean: 0.2, hip: [4, 2], feet: [-13, 0, 13, 0] },
        ],
      },
    ],
    up: {
      cut: [0.28, 0.62],
      moments: [
        { at: 0, hand: [6, 13], grip: 0, other: [14, 15], lean: 0.15, hip: [0, 4], feet: [-14, 0, 13, 0] },
        { at: 0.28, hand: [-4, 21], grip: 10, other: [5, 21], lean: 0.46, hip: [-3, 13] },
        { at: 0.44, hand: [12, -15], grip: -10, other: [19, -9], lean: -0.05, hip: [2, -4], feet: [-9, 0, 9, -4] },
        { at: 0.64, hand: [0, -23], grip: -20, other: [9, -21], lean: -0.24, hip: [0, -7] },
        { at: 1, hand: [9, 2], grip: 0, other: [-9, 10], lean: 0, hip: [0, 0], feet: [-10, 0, 10, 0] },
      ],
    },
    down: {
      cut: [0.28, 0.6],
      moments: [
        { at: 0, hand: [2, -12], grip: 0, other: [13, -10], lean: 0, feet: AIR_FEET },
        { at: 0.28, hand: [-6, -22], grip: -10, other: [4, -23], lean: -0.25, hip: [-2, -4] },
        { at: 0.44, hand: [17, 4], grip: 20, other: [20, 10], lean: 0.4, hip: [3, 0] },
        { at: 0.62, hand: [6, 20], grip: 40, other: [12, 20], lean: 0.65, hip: [2, -2], feet: [-20, -14, 4, -18] },
        { at: 1, hand: [12, 14], grip: 0, other: [16, 10], lean: 0.2, hip: [0, 0], feet: AIR_FEET },
      ],
    },
  },

  // Three in a row, faster than anyone can look.
  dagger: {
    side: [
      {
        cut: [0.14, 0.4],
        stab: true,
        moments: [
          { at: 0, hand: [4, 3], grip: 0, other: [12, 8], lean: 0, hip: [-2, 3], feet: [-12, 0, 12, 0] },
          { at: 0.16, hand: [-10, 3], grip: 0, other: [17, 4], lean: -0.14, hip: [-6, 5] },
          { at: 0.36, hand: [23, -1], grip: 0, other: [-16, 9], lean: 0.44, hip: [15, 8], feet: [-24, 0, 26, 0] },
          { at: 0.75, hand: [21, 1], grip: 4, lean: 0.4, hip: [14, 8] },
          { at: 1, hand: [12, 8], grip: 40, other: [-12, 8], lean: 0.25, hip: [6, 5], feet: [-15, 0, 16, 0] },
        ],
      },
      {
        cut: [0.12, 0.55],
        moments: [
          { at: 0, hand: [6, 14], grip: 110, other: [-12, 8], lean: 0.3, hip: [5, 6], feet: [-15, 0, 16, 0] },
          { at: 0.16, hand: [-6, 14], grip: 172, other: [-15, 4], lean: 0.36, hip: [2, 7] },
          { at: 0.36, hand: [21, 1], grip: -4, other: [-16, 6], lean: 0.25, hip: [11, 4], feet: [-19, 0, 22, 0] },
          { at: 0.58, hand: [9, -20], grip: -112, other: [-18, 8], lean: 0.02, hip: [11, 0] },
          { at: 1, hand: [2, -18], grip: -130, other: [-14, 8], lean: 0, hip: [6, 2], feet: [-15, 0, 16, 0] },
        ],
      },
      {
        cut: [0.1, 0.62],
        heavy: true,
        moments: [
          { at: 0, hand: [-8, -17], grip: -160, other: [14, 2], lean: -0.1, hip: [2, 1], feet: [-15, 0, 15, 0] },
          { at: 0.16, hand: [-15, -9], grip: -215, other: [19, -4], lean: -0.18, hip: [-3, 1] },
          { at: 0.38, hand: [21, -4], grip: -10, other: [-14, 4], lean: 0.35, hip: [14, 5], feet: [-24, 0, 25, 0] },
          { at: 0.62, hand: [6, 19], grip: 120, other: [-21, -6], lean: 0.6, hip: [15, 10] },
          { at: 1, hand: [13, 8], grip: -10, other: [16, 0], lean: 0.2, hip: [4, 3], feet: [-13, 0, 14, 0] },
        ],
      },
    ],
    up: {
      cut: [0.14, 0.6],
      moments: [
        { at: 0, hand: [12, 12], grip: 40, other: [-10, 10], lean: 0.2, hip: [0, 6], feet: [-11, 0, 11, 0] },
        { at: 0.16, hand: [4, 18], grip: 90, other: [-13, 4], lean: 0.32, hip: [0, 11] },
        { at: 0.38, hand: [18, -13], grip: -42, other: [-14, 13], lean: -0.05, hip: [1, -5], feet: [-8, 0, 8, -4] },
        { at: 0.6, hand: [-4, -23], grip: -130, other: [-13, 17], lean: -0.2, hip: [0, -7] },
        { at: 1, hand: [13, 2], grip: -30, other: [14, 6], lean: 0.05, hip: [0, 1], feet: [-11, 0, 11, 0] },
      ],
    },
    down: plunge(-4),
  },

  // From one side over his head to the other, and back.
  scythe: {
    side: [
      {
        cut: [0.26, 0.62],
        both: -13,
        heavy: true,
        moments: [
          { at: 0, hand: [8, 2], grip: -110, lean: 0, hip: [-1, 1], feet: [-13, 0, 12, 0] },
          { at: 0.27, hand: [-15, 10], grip: -200, lean: -0.12, hip: [-8, 7], feet: [-18, 0, 12, 0] },
          { at: 0.42, hand: [-2, -21], grip: -108, lean: -0.05, hip: [0, -3], feet: [-15, 0, 15, -5] },
          { at: 0.6, hand: [17, 12], grip: 48, lean: 0.52, hip: [12, 9], feet: [-24, 0, 23, 0] },
          { at: 0.8, hand: [14, 17], grip: 66, lean: 0.5 },
          { at: 1, hand: [12, 8], grip: -50, lean: 0.1, hip: [2, 2], feet: [-13, 0, 13, 0] },
        ],
      },
      {
        cut: [0.26, 0.62],
        both: -13,
        heavy: true,
        moments: [
          { at: 0, hand: [15, 12], grip: 20, lean: 0.25, hip: [3, 3], feet: [-15, 0, 15, 0] },
          { at: 0.27, hand: [16, 15], grip: 66, lean: 0.52, hip: [8, 10], feet: [-18, 0, 19, 0] },
          { at: 0.42, hand: [12, -18], grip: -64, lean: 0, hip: [2, -3] },
          { at: 0.6, hand: [-17, 7], grip: -196, lean: -0.42, hip: [-10, 6], feet: [-22, 0, 18, 0] },
          { at: 0.8, hand: [-17, 11], grip: -206, lean: -0.4 },
          { at: 1, hand: [6, 3], grip: -112, lean: 0, hip: [0, 1], feet: [-13, 0, 12, 0] },
        ],
      },
    ],
    up: {
      cut: [0.26, 0.62],
      both: -13,
      heavy: true,
      moments: [
        { at: 0, hand: [13, 10], grip: 10, lean: 0.2, hip: [0, 5], feet: [-14, 0, 13, 0] },
        { at: 0.27, hand: [10, 18], grip: 62, lean: 0.4, hip: [0, 12] },
        { at: 0.44, hand: [14, -16], grip: -60, lean: -0.05, hip: [1, -5], feet: [-9, 0, 9, -4] },
        { at: 0.62, hand: [-10, -19], grip: -164, lean: -0.26, hip: [0, -7] },
        { at: 0.82, hand: [-14, -14], grip: -178, lean: -0.24 },
        { at: 1, hand: [8, 2], grip: -110, lean: 0, hip: [0, 0], feet: [-12, 0, 12, 0] },
      ],
    },
    // He turns into a wheel.
    down: {
      cut: [0.12, 0.76],
      both: -13,
      heavy: true,
      moments: [
        { at: 0, hand: [10, -8], grip: -90, lean: 0.1, feet: TUCKED, roll: 0 },
        { at: 0.16, hand: [12, -8], grip: -70, lean: 0.3, hip: [0, 2], roll: 10 },
        { at: 0.76, hand: [14, 2], grip: -20, lean: 0.4, roll: 390 },
        { at: 1, hand: [12, 4], grip: -30, lean: 0.2, hip: [0, 0], feet: AIR_FEET, roll: 360 },
      ],
    },
  },

  // The whip is drawn on its own, see `whipShape` in nounArt.ts.
  whip: {
    side: [
      {
        cut: [0.42, 0.6],
        stab: true,
        moments: [
          { at: 0, hand: [4, -8], grip: 0, other: [-10, 12], lean: -0.02, hip: [-1, 0], feet: [-12, 0, 11, 0] },
          { at: 0.24, hand: [-15, -17], grip: 0, other: [17, -2], lean: -0.32, hip: [-8, 2], feet: [-13, 0, 14, -7] },
          { at: 0.42, hand: [20, -8], grip: 0, other: [-14, 8], lean: 0.3, hip: [9, 3], feet: [-19, 0, 21, 0] },
          { at: 0.6, hand: [19, 1], grip: 0, other: [-20, 0], lean: 0.44, hip: [11, 6] },
          { at: 1, hand: [11, 11], grip: 0, other: [-12, 12], lean: 0.1, hip: [2, 1], feet: [-12, 0, 12, 0] },
        ],
      },
      {
        cut: [0.42, 0.6],
        stab: true,
        moments: [
          { at: 0, hand: [6, 15], grip: 0, other: [-12, 8], lean: 0.2, hip: [0, 4], feet: [-14, 0, 13, 0] },
          { at: 0.24, hand: [-17, 13], grip: 0, other: [16, 6], lean: 0.2, hip: [-7, 9] },
          { at: 0.42, hand: [20, 6], grip: 0, other: [-16, 2], lean: 0.2, hip: [9, 4], feet: [-19, 0, 21, 0] },
          { at: 0.6, hand: [20, -6], grip: 0, other: [-19, 7], lean: 0.12, hip: [10, 1] },
          { at: 1, hand: [11, 11], grip: 0, other: [-12, 12], lean: 0.1, hip: [2, 1], feet: [-12, 0, 12, 0] },
        ],
      },
    ],
    up: {
      cut: [0.42, 0.6],
      stab: true,
      moments: [
        { at: 0, hand: [6, 13], grip: -90, other: [-12, 8], lean: 0.12, hip: [0, 4], feet: [-12, 0, 12, 0] },
        { at: 0.24, hand: [-6, 19], grip: -90, other: [15, -4], lean: 0.32, hip: [0, 11] },
        { at: 0.42, hand: [11, -18], grip: -90, other: [-14, 10], lean: -0.05, hip: [1, -4], feet: [-8, 0, 8, -4] },
        { at: 0.6, hand: [5, -22], grip: -90, other: [-15, 15], lean: -0.12, hip: [0, -6] },
        { at: 1, hand: [11, 9], grip: -90, other: [-12, 12], lean: 0, hip: [0, 0], feet: [-11, 0, 11, 0] },
      ],
    },
    down: {
      cut: [0.42, 0.6],
      stab: true,
      moments: [
        { at: 0, hand: [5, -10], grip: 90, other: [-13, 4], lean: 0, feet: AIR_FEET },
        { at: 0.24, hand: [-4, -22], grip: 90, other: [16, -6], lean: -0.2, hip: [0, -4] },
        { at: 0.42, hand: [12, 12], grip: 90, other: [-16, -4], lean: 0.35, hip: [0, 0], feet: TUCKED },
        { at: 0.6, hand: [6, 20], grip: 90, other: [-20, -10], lean: 0.45, hip: [0, -4] },
        { at: 1, hand: [10, 12], grip: 90, other: [-14, 4], lean: 0.1, hip: [0, 0], feet: AIR_FEET },
      ],
    },
  },

  // All his weight behind it, and then the rim comes up under their chin.
  shield: {
    side: [
      {
        cut: [0.16, 0.38],
        stab: true,
        heavy: true,
        moments: [
          { at: 0, hand: [9, 4], grip: 0, other: [-13, 8], lean: -0.02, hip: [-2, 3], feet: [-13, 0, 12, 0] },
          { at: 0.18, hand: [3, 4], grip: 0, other: [-16, 2], lean: -0.24, hip: [-10, 6], feet: [-15, 0, 11, -5] },
          { at: 0.35, hand: [18, 1], grip: 0, other: [-20, 6], lean: 0.5, hip: [16, 8], feet: [-26, 0, 25, 0] },
          { at: 0.72, hand: [17, 2], grip: 0, lean: 0.46, hip: [15, 8] },
          { at: 1, hand: [13, 6], grip: 0, other: [-13, 10], lean: 0.08, hip: [2, 2], feet: [-13, 0, 13, 0] },
        ],
      },
      {
        cut: [0.16, 0.44],
        heavy: true,
        moments: [
          { at: 0, hand: [13, 12], grip: 25, other: [-13, 6], lean: 0.2, hip: [0, 5], feet: [-14, 0, 13, 0] },
          { at: 0.18, hand: [7, 18], grip: 62, other: [-16, 0], lean: 0.42, hip: [-3, 12] },
          { at: 0.42, hand: [18, -14], grip: -48, other: [-16, 13], lean: -0.1, hip: [11, -4], feet: [-16, -2, 17, 0] },
          { at: 0.72, hand: [16, -16], grip: -56, other: [-15, 14], lean: -0.16, hip: [10, -4] },
          { at: 1, hand: [13, 5], grip: 0, other: [-13, 10], lean: 0.04, hip: [2, 1], feet: [-13, 0, 13, 0] },
        ],
      },
    ],
    up: {
      cut: [0.16, 0.4],
      stab: true,
      heavy: true,
      moments: [
        { at: 0, hand: [10, 0], grip: -40, other: [-10, 6], lean: 0.05, hip: [0, 4], feet: [-12, 0, 12, 0] },
        { at: 0.18, hand: [6, 2], grip: -90, other: [-6, 4], lean: 0.1, hip: [0, 13] },
        { at: 0.36, hand: [4, -22], grip: -90, other: [-5, -21], lean: 0, hip: [0, -6], feet: [-7, 0, 7, -4] },
        { at: 0.75, hand: [4, -21], grip: -90, other: [-5, -20], hip: [0, -4] },
        { at: 1, hand: [13, 2], grip: -20, other: [-13, 10], lean: 0, hip: [0, 0], feet: [-11, 0, 11, 0] },
      ],
    },
    // He stands on it.
    down: {
      cut: [0.16, 0.38],
      stab: true,
      heavy: true,
      moments: [
        { at: 0, hand: [11, 6], grip: 40, other: [-14, -8], lean: 0.1, feet: TUCKED },
        { at: 0.18, hand: [8, 10], grip: 84, other: [-17, -12], lean: 0.2, hip: [0, -4], feet: [-9, -20, 8, -24] },
        { at: 0.36, hand: [5, 24], grip: 90, other: [-20, -14], lean: 0.35, hip: [0, -4], feet: [-9, -15, 9, -16] },
        { at: 1, hand: [5, 23], grip: 90, other: [-19, -10], lean: 0.3 },
      ],
    },
  },

  // One long line, with both hands.
  pencil: {
    side: [
      {
        cut: [0.26, 0.66],
        both: -10,
        moments: [
          { at: 0, hand: [6, -8], grip: -70, lean: -0.05, hip: [-2, 1], feet: [-12, 0, 12, 0] },
          { at: 0.26, hand: [-8, -19], grip: -120, lean: -0.3, hip: [-7, 0], feet: [-13, 0, 14, -7] },
          { at: 0.46, hand: [20, -6], grip: -16, lean: 0.28, hip: [8, 3], feet: [-18, 0, 20, 0] },
          { at: 0.66, hand: [16, 12], grip: 42, lean: 0.46, hip: [11, 7] },
          { at: 1, hand: [14, 5], grip: 38, lean: 0.1, hip: [2, 1], feet: [-12, 0, 12, 0] },
        ],
      },
    ],
    up: {
      cut: [0.26, 0.66],
      both: -10,
      moments: [
        { at: 0, hand: [10, 8], grip: -10, lean: 0.1, hip: [0, 4], feet: [-12, 0, 12, 0] },
        { at: 0.26, hand: [14, 12], grip: 20, lean: 0.25, hip: [0, 9] },
        { at: 0.46, hand: [14, -16], grip: -62, lean: -0.05, hip: [1, -4], feet: [-8, 0, 8, -4] },
        { at: 0.66, hand: [-4, -22], grip: -128, lean: -0.22, hip: [0, -7] },
        { at: 1, hand: [12, 2], grip: -10, lean: 0, hip: [0, 0], feet: [-11, 0, 11, 0] },
      ],
    },
    down: {
      cut: [0.26, 0.66],
      both: -10,
      moments: [
        { at: 0, hand: [10, -10], grip: -30, lean: 0, feet: AIR_FEET },
        { at: 0.26, hand: [14, -16], grip: -50, lean: -0.1, hip: [0, -3] },
        { at: 0.46, hand: [16, 12], grip: 48, lean: 0.4, hip: [0, 0], feet: TUCKED },
        { at: 0.66, hand: [-4, 20], grip: 126, lean: 0.5, hip: [0, -3] },
        { at: 1, hand: [12, 8], grip: 40, lean: 0.1, hip: [0, 0], feet: AIR_FEET },
      ],
    },
  },
};

/** The value at a moment, on a smooth line through the ones that are given. */
function between(points: [number, number][], at: number): number {
  const last = points.length - 1;
  if (at <= points[0][0]) return points[0][1];
  if (at >= points[last][0]) return points[last][1];
  const i = points.findIndex(([t]) => t > at) - 1;
  const [[t0, a], [t1, b]] = [points[i], points[i + 1]];
  const slope = (k: number) => {
    if (k === 0 || k === last) return 0;
    const [[x0, y0], [, y], [x1, y1]] = [points[k - 1], points[k], points[k + 1]];
    // Where it turns around it rests for an instant, and so it never goes too far.
    return (y - y0) * (y1 - y) <= 0 ? 0 : (y1 - y0) / (x1 - x0);
  };
  const long = t1 - t0;
  const t = (at - t0) / long;
  const [t2, t3] = [t * t, t * t * t];
  return a * (2 * t3 - 3 * t2 + 1) + slope(i) * long * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + slope(i + 1) * long * (t3 - t2);
}

const along = (from: Pt, degrees: number, far: number): Pt => ({ x: from.x + Math.cos((degrees * Math.PI) / 180) * far, y: from.y + Math.sin((degrees * Math.PI) / 180) * far });

/** What he looks like at this moment of an attack. */
export function poseAt({ moments, both }: Attack, at: number, air: boolean): Pose {
  const track = (value: (moment: Moment) => number | undefined, without = 0) => {
    const points = moments.flatMap((moment): [number, number][] => {
      const v = value(moment);
      return v === undefined ? [] : [[moment.at, v]];
    });
    return points.length ? between(points, at) : without;
  };
  const point = (value: (moment: Moment) => [number, number] | undefined, without: Pt): Pt => ({ x: track((m) => value(m)?.[0], without.x), y: track((m) => value(m)?.[1], without.y) });

  const hand = point((m) => m.hand, { x: 10, y: 10 });
  const grip = track((m) => m.grip);
  const hip = point((m) => m.hip, { x: 0, y: 0 });
  const foot = (i: 0 | 2): Pt => {
    // In the air there is nothing to stand on, his legs only swing along a little.
    const standing = moments[0].feet !== TUCKED && moments[0].feet !== AIR_FEET;
    if (air && standing) return { x: AIR_FEET![i] + hip.x * 0.5, y: AIR_FEET![i + 1] + hip.y * 0.6 };
    return { x: track((m) => m.feet?.[i]), y: track((m) => m.feet?.[i + 1]) };
  };
  return {
    hip: { x: hip.x, y: (air ? -28 : -27) + hip.y },
    lean: track((m) => m.lean),
    hands: [both === undefined ? point((m) => m.other, { x: -12, y: 12 }) : along(hand, grip, both), hand],
    feet: [foot(0), foot(2)],
    grip,
    roll: track((m) => m.roll),
  };
}

/** Where the noun is at this moment: his hand, measured from his feet, and which way it points. */
export const bladeAt = (attack: Attack, at: number, air: boolean) => handOf(poseAt(attack, at, air));
