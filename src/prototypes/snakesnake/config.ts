/**
 * Every tunable number in SnakeSnake. Sizes are in cells, times in seconds.
 * Change values here, never inside the game logic.
 */
export const CONFIG = {
  classic: {
    /** Board size by window shape. The orientation is chosen as a game starts and kept to its end. */
    landscape: { width: 20, height: 13 },
    portrait: { width: 13, height: 20 },
    startLength: 4,
    /** Speed levels the title screen offers. */
    levels: { min: 1, max: 9 },
    /** Seconds per tick: 0.30 at level 1 down to 0.10 at level 9. */
    tick: (level: number) => 0.3 - 0.025 * (level - 1),
    pointsPerDot: (level: number) => level,
    /** A bonus critter after every `every` dots, staying `life` ticks, worth up to `points`. */
    bonus: { every: 5, life: 30, points: (level: number) => 5 * level },
  },
  wild: {
    /** Seconds per tick: a little faster each cave down, never below 0.10. */
    tick: (cave: number) => Math.max(0.1, 0.16 * 0.97 ** (cave - 1)),
    hearts: 3,
    startLength: 4,
    /** The head's glow radius in cells; it fades by `fade` cells a second, faster deeper down (eased from 0.12 after play: the light ran out too soon to explore). */
    glow: { start: 4.5, max: 6, min: 1, fade: (cave: number) => 0.08 + 0.015 * (cave - 1) },
    /** Radius lit round each body segment (1.5 lights the 3 x 3 block round it). */
    bodyLight: 1.5,
    /** Radius lit round the crack once it is open, seen from anywhere. */
    crackLight: 1.5,
    bugs: {
      small: (seal: number) => seal * 2 + 4,
      big: 3,
      smallGlow: 0.8,
      bigGlow: 2.5,
      smallPoints: 1,
      bigPoints: 5,
    },
    /** One heart-bug per cave from this cave on, placed only if a heart is missing on arrival (hearts now refill each cave, so it is not placed). */
    heartBugFrom: 2,
    /** Bugs are placed at least this many steps (by path) from the start. */
    bugsAway: 6,
    /** Caves are square, this many cells a side. */
    size: (cave: number) => Math.min(60, 24 + 4 * (cave - 1)),
    /** About one chamber per this many cells of cave. */
    cellsPerChamber: 160,
    chamberRadius: { min: 2, max: 4 },
    seal: (cave: number) => 5 + 2 * (cave - 1),
    caveBonus: (cave: number) => 25 * cave,
    puddles: (cave: number) => (cave >= 3 ? 3 + cave : 0),
    crystals: (cave: number) => (cave >= 5 ? 2 + Math.floor(cave / 2) : 0),
    /** How likely each further cell of a puddle's 2 x 2 patch is to be wet (the first always is). */
    puddleWet: 0.75,
    crystalLight: 2.5,
    /** Crystals are kept at least this many cells apart (either way) where the cave has room. */
    crystalSpacing: 5,
    /** The squeeze down the crack, in seconds: the snake goes in and the screen fades; then the fade back in the new cave. */
    squeeze: { time: 0.9, timeReduced: 0.6, fadeOut: 0.4 },
  },
  /** Most ticks run in one frame after a stall; the rest are dropped. */
  maxStepsPerFrame: 3,
  /** Seconds the game-over screen ignores confirm keys and taps. */
  overGuard: 0.75,
  /** Shortest swipe, in CSS pixels, that turns. */
  swipeMin: 24,
} as const
