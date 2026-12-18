/** A direction on the grid. Up is towards smaller y (the far edge of the board). */
export type Dir = 'up' | 'down' | 'left' | 'right'

/** A grid cell. x grows to the right, y grows downwards (towards the player). */
export interface Cell {
  x: number
  y: number
}

/** Everything that makes one mode differ from another. The rules in `snake.ts` read only this. */
export interface ModeConfig {
  /** Board size, in cells. */
  width: number
  height: number
  /** Blocked cells inside the board. Classic has none: its border is outside the board. */
  walls: Cell[]
  /** Whether hitting a wall ends the game (Classic) or only bumps (Wild, later). */
  wallsDeadly: boolean
  startLength: number
  startDir: Dir
  /** Where the head starts; the body trails behind it, away from `startDir`. */
  start: Cell
  /** Seconds per tick. */
  tick: number
  pointsPerDot: number
  /** A bonus after every `every` dots, staying `life` ticks, worth up to `points`. Null for none. */
  bonus: { every: number; life: number; points: number } | null
}

export interface GameState {
  config: ModeConfig
  /** The random seed, advanced after every draw. */
  seed: number
  /** The snake's cells; [0] is the head. */
  snake: Cell[]
  /** The way the snake moved on the last tick. */
  dir: Dir
  /** Turns asked for but not yet taken, oldest first; at most 2. */
  queue: Dir[]
  /** Segments still to add: while above 0 the tail stays put. */
  grow: number
  food: Cell | null
  /** The bonus critter and the ticks it has left. */
  bonus: { cell: Cell; left: number } | null
  dotsEaten: number
  score: number
  ticks: number
  over: null | 'wall' | 'self' | 'won'
}

/** What happened during a tick, for the renderer's effects. */
export type GameEvent =
  | { type: 'moved' }
  | { type: 'ate'; cell: Cell }
  | { type: 'ateBonus'; cell: Cell; points: number }
  | { type: 'bonusAppeared'; cell: Cell }
  | { type: 'bonusGone' }
  | { type: 'died'; cause: 'wall' | 'self'; cell: Cell }
  | { type: 'won' }
