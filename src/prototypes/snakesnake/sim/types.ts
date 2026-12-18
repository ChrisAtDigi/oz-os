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
  /** Whether hitting a wall ends the game (Classic) or only bumps (Wild). */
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
  /** Wild's extra rules (hearts, glow, bugs, the crack). Classic leaves it out. */
  wild?: WildConfig
}

/** One Wild cave's numbers. Radii are in cells, times in seconds. */
export interface WildConfig {
  /** 1-based depth. */
  cave: number
  /** Most hearts the snake can hold. */
  hearts: number
  /** The head's glow radius: where it starts, its cap, its floor, and how much it fades per second. */
  glow: { start: number; max: number; min: number; fade: number }
  /** Radius lit around each body segment. */
  bodyLight: number
  /** Radius lit around the crack once it is open. */
  crackLight: number
  bugs: { small: number; big: number; smallGlow: number; bigGlow: number; smallPoints: number; bigPoints: number }
  /** Bugs to eat in this cave before the crack opens. */
  seal: number
  /** Points for reaching this cave. */
  caveBonus: number
  puddles: number
  crystals: number
  crystalLight: number
}

export type BugKind = 'small' | 'big' | 'heart'

/** Wild's part of the game state. */
export interface WildState {
  hearts: number
  /** True after a bump, until a turn into an open cell. */
  stopped: boolean
  /** In the open crack, held there while the squeeze plays, until `descend` takes it down. */
  squeezing: boolean
  /** The head's glow radius now, in cells. */
  glow: number
  bugs: { cell: Cell; kind: BugKind }[]
  /** width * height; 1 once a cell has been lit. */
  seen: Uint8Array
  crack: { cell: Cell; open: boolean }
  /** Bugs eaten in this cave (heart-bugs count). */
  eatenHere: number
  /** Points banked from length lost on the way down. */
  banked: number
  puddles: Cell[]
  crystals: { cell: Cell; lit: boolean }[]
  /** In a puddle: skip every other move. */
  slowTick: boolean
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
  over: null | 'wall' | 'self' | 'won' | 'hearts'
  /** Wild only. */
  wild?: WildState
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
  | { type: 'bumped'; cell: Cell }
  | { type: 'bit'; cell: Cell; lost: number }
  | { type: 'bug'; cell: Cell; kind: BugKind }
  | { type: 'crackOpened'; cell: Cell }
  | { type: 'squeezing'; cell: Cell }
  | { type: 'squeezed'; cave: number; banked: number }
  | { type: 'crystalLit'; cell: Cell }
