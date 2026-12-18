/** One lane left, none, or one lane right. */
export type Steer = -1 | 0 | 1

/** What the player asked for during one step. */
export interface Input {
  steer: Steer
}

export interface Player {
  /** The lane he counts as being in. During a slide this is where he is going. */
  lane: number
  /** The lane the current slide started from. */
  fromLane: number
  /** Progress of the slide, 0 to 1. 1 means he has arrived. */
  slide: number
  /** One move remembered while a slide was under way. */
  queued: Steer
  /** Seconds until the next dart. */
  fireCooldown: number
  hearts: number
  /** Seconds of safety left after losing a heart. */
  safe: number
}

export interface Enemy {
  id: number
  kind: 'toaster'
  lane: number
  /** Distance up the road from Sarge's line. */
  z: number
  hp: number
  /** 1 when just hit, fading to 0. */
  flash: number
}

export interface Dart {
  id: number
  lane: number
  z: number
}

export interface GameState {
  /** Seed for the next random draw. */
  seed: number
  /** Seconds played. */
  time: number
  nextId: number
  /** Seconds until the next enemy appears. */
  spawnTimer: number
  score: number
  over: boolean
  player: Player
  enemies: Enemy[]
  darts: Dart[]
}

/** Things that happened during a step, for the picture and (later) sound. */
export type GameEvent =
  | { type: 'dartFired'; lane: number }
  | { type: 'enemyHit'; id: number }
  | { type: 'enemyDefeated'; id: number; lane: number; z: number }
  | { type: 'heartLost'; hearts: number }
  | { type: 'gameOver' }
