/** One lane left, none, or one lane right. */
export type Steer = -1 | 0 | 1

/** What the player asked for during one step. */
export interface Input {
  steer: Steer
  /** A press of jump this step. Left out, it is no press. */
  jump?: boolean
  /** A press of duck this step. */
  duck?: boolean
  /**
   * A dash asked for this step, and which way. It happens only when Sarge holds
   * the dash and it has recharged; otherwise `steer` is used as usual. Left out, no dash.
   */
  dash?: Steer
  /**
   * Whether the dash is the second press of a double tap. Its first press has
   * already started a lane move that way, so the dash turns that move into the
   * roll instead of adding another lane. Shift+direction leaves this out.
   */
  double?: boolean
}

/** Running along, in the air for a jump, or ducked low. Jumps and ducks are short timed moves. */
export type Move = 'run' | 'jump' | 'duck'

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
  /** 0 to `CONFIG.health.max`. The run ends at 0. */
  health: number
  /** Upgrades held, oldest first. A hit takes the last one. Never holds 'buddy' or 'health'. */
  upgrades: UpgradeKind[]
  /** Seconds of safety left after a hit. */
  safe: number
  /** Seconds the buddy has left. 0 means no buddy. */
  buddyTime: number
  /** Seconds until the buddy's next dart. */
  buddyCooldown: number
  move: Move
  /** Seconds left in the current jump or duck; 0 when running. */
  moveTime: number
  /** Seconds until the dash can be used again; 0 when ready. */
  dashCooldown: number
  /** Seconds left of the current dash, for drawing it; 0 when not dashing. */
  dashTime: number
  /** Seconds since the last lane move began, so a double tap's second press can find its first. */
  moveAge: number
}

export type BoostKind = 'rapid' | 'double'
export type WeaponKind = 'dart' | 'spread' | 'water' | 'bomb'
export type AbilityKind = 'shield' | 'magnet' | 'dash'
/** What a crate can hold. Only the first three groups go on the list. */
export type UpgradeKind = BoostKind | Exclude<WeaponKind, 'dart'> | AbilityKind | 'buddy' | 'health'

export type DamageSource = 'line' | 'projectile' | 'blast' | 'hole'

export interface Crate {
  id: number
  lane: number
  /** Distance up the road from Sarge's line. */
  z: number
  /** Darts still needed to open it. */
  hits: number
  upgrade: UpgradeKind
  /** 1 when just hit, fading to 0. */
  flash: number
}

/** The scenery a stage is played in. */
export type ThemeId = 'garden' | 'street' | 'junkyard' | 'showroom' | 'factory'

export type EnemyKind = 'toaster' | 'kettle' | 'vacuum' | 'microwave' | 'fridge' | 'blender'

/** What an appliance is doing: walking, changing lane, warning it is about to fire, or firing. */
export type EnemyState = 'walk' | 'sidestep' | 'tell' | 'fire'

export interface Enemy {
  id: number
  kind: EnemyKind
  lane: number
  /** Distance up the road from Sarge's line. */
  z: number
  /** Hits left. At 0 or below it is destroyed and is never hit again. */
  hp: number
  /** Hits it started with. */
  maxHp: number
  /** 1 when just hit, fading to 0. */
  flash: number
  state: EnemyState
  /** Seconds left in the current state, or until the next change of state. */
  timer: number
  /** Shots fired so far, for appliances that shoot. */
  shots: number
  /** During a sidestep, the lane it is leaving. `lane` is where it is going. */
  fromLane: number
}

/** Things appliances fire at Sarge. Each travels straight down its shooter's lane. */
export type ProjectileKind = 'popcorn' | 'ice' | 'spray'

export interface Projectile {
  id: number
  kind: ProjectileKind
  lane: number
  /** Distance up the road from Sarge's line. */
  z: number
  /** Seconds since it was fired. */
  age: number
}

/** A hole in one lane of the road, scrolling with it. Sarge falls in unless he jumps it. */
export interface Hole {
  id: number
  lane: number
  /** Distance from Sarge's line up the road to its near edge. */
  z: number
  /** Metres along the road. */
  length: number
  /** Whether it has already caught Sarge (or had its one chance to). */
  sprung: boolean
}

export interface Dart {
  id: number
  lane: number
  z: number
  /** Sideways offset from the lane centre, so a volley flies side by side. */
  dx: number
  /** What fired it. It keeps this even if Sarge loses the weapon while it flies. */
  weapon: WeaponKind
  /** For the water stream, which passes through: the ids it has already hit. */
  pierced: number[]
}

/** What hurt an appliance or crate: one of the weapons, or a blast. */
export type HitCause = WeaponKind | 'blast'

export interface GameState {
  /** Seed for the next random draw. */
  seed: number
  /** Seconds played. */
  time: number
  nextId: number
  /** Seconds until the next enemy appears. */
  spawnTimer: number
  /** Seconds until the next crate appears. */
  crateTimer: number
  score: number
  /** 1-based, with no end. */
  stage: number
  /** Seconds played in the current stage. */
  stageTime: number
  /** Times the stage's new appliance must still arrive alone before the others join it. */
  soloLeft: number
  over: boolean
  player: Player
  enemies: Enemy[]
  crates: Crate[]
  darts: Dart[]
  projectiles: Projectile[]
  holes: Hole[]
  /** Seconds until the next hole. */
  holeTimer: number
  /** Metres a second the road (and with it crates, holes and scenery) moves just now. */
  scroll: number
  /** Metres the road has moved since the start, for the scenery and Sarge's stride. */
  road: number
}

/** Things that happened during a step, for the picture and (later) sound. */
export type GameEvent =
  | { type: 'dartFired'; lane: number; by: 'sarge' | 'buddy' }
  | { type: 'enemyHit'; id: number; cause: HitCause }
  | { type: 'enemyDefeated'; id: number; lane: number; z: number; kind: EnemyKind }
  | { type: 'blast'; lane: number; z: number; radius: number }
  | { type: 'crateHit'; id: number; cause: HitCause }
  | { type: 'crateOpened'; id: number; lane: number; z: number; upgrade: UpgradeKind }
  | { type: 'upgradeGained'; upgrade: UpgradeKind }
  | { type: 'damaged'; amount: number; source: DamageSource; health: number; lost: UpgradeKind | null }
  | { type: 'shieldPopped' }
  | { type: 'upgradeLost'; upgrade: UpgradeKind }
  | { type: 'shotWarned'; id: number; lane: number }
  | { type: 'shotFired'; id: number; kind: ProjectileKind; lane: number }
  | { type: 'dashed'; lane: number }
  | { type: 'bombLanded'; lane: number; z: number }
  | { type: 'jumped' }
  | { type: 'landed' }
  | { type: 'ducked' }
  | { type: 'fellIn'; lane: number }
  | { type: 'stageStarted'; stage: number; theme: ThemeId }
  | { type: 'gameOver' }
