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
  /** Most ticks run in one frame after a stall; the rest are dropped. */
  maxStepsPerFrame: 3,
  /** Seconds the game-over screen ignores confirm keys and taps. */
  overGuard: 0.75,
  /** Shortest swipe, in CSS pixels, that turns. */
  swipeMin: 24,
} as const
