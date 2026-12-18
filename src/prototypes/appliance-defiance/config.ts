/**
 * Every tunable number in the game. Distances are metres along the road,
 * times are seconds. Change values here, never inside the game logic.
 */
export const CONFIG = {
  /** Length of one simulation step. The game always advances in these. */
  step: 1 / 60,
  /** Most steps run in one frame after a stall; the rest are dropped. */
  maxStepsPerFrame: 5,

  lanes: 3,
  laneWidth: 2.2,
  /** Distance from Sarge's line to where enemies appear. */
  roadLength: 34,

  /** Time Sarge takes to slide one lane. */
  slideTime: 0.12,

  /** Seconds between volleys of the basic dart. Other weapons have their own, in `weapons`. */
  fireInterval: 0.34,
  dartSpeed: 34,
  /** How close along the road a dart must pass to hit. */
  dartReach: 0.6,

  /** Sarge's health and what each source of damage costs. `crate` is what a health crate gives back. */
  health: { max: 100, line: 20, projectile: 12, blast: 15, hole: 20, crate: 30 },
  /** Seconds a jump and a duck last, and how high a jump goes. */
  moves: { jump: 0.6, duck: 0.6, jumpHeight: 1.4 },
  /**
   * Holes in the road: `length` metres long, one every `every` seconds (a random
   * span), none before `stage1From` of stage 1 has gone. Sarge only falls in with
   * the hole under his feet past its `lip`, the edge he can still step over.
   */
  holes: { length: 1.6, every: [5, 9] as const, stage1From: 0.5, lip: 0.5 },
  /** Seconds Sarge cannot be hurt after a hit. */
  safeTime: 1.5,

  /**
   * The cast. `hp` is darts to destroy, `speed` metres a second down the road.
   * A kettle below full health is angry and runs at `angrySpeed`.
   */
  enemies: {
    toaster: { hp: 3, speed: 4.2, points: 10 },
    kettle: { hp: 4, speed: 3.4, angrySpeed: 6, points: 25 },
    /** Changes lane every `laneChangeEvery` seconds, after a sideways wind-up of `windUp`. */
    vacuum: { hp: 2, speed: 6.5, points: 20, laneChangeEvery: 2.2, windUp: 0.35 },
    /**
     * Walks to `stopAt` metres from Sarge's line, then fires `shots` times, `between`
     * seconds apart, before walking on.
     */
    microwave: { hp: 5, speed: 3.2, points: 35, stopAt: 18, shots: 3, between: 1.1 },
    /** Slow and tough; slides ice cubes along the ground. */
    fridge: { hp: 12, speed: 2.2, points: 60, stopAt: 20, shots: 2, between: 1.6 },
    /** Sprays the whole of its lane once, then walks on. */
    blender: { hp: 6, speed: 3.6, points: 50, stopAt: 16, shots: 1, between: 0 },
  },
  /** A kettle's explosion: reach in metres (lanes are `laneWidth` apart) and the hits it deals appliances and crates. */
  blast: { radius: 2.6, damage: 3 },
  /** What appliances fire: `speed` in metres a second; the spray fills its lane, blender to line, for `life` seconds. */
  projectiles: { popcorn: { speed: 11 }, ice: { speed: 8 }, spray: { life: 0.6 } },
  /**
   * How a shooter fires: it hops into Sarge's lane over `sidestep` seconds, then
   * shows its tell for `tell` seconds (shortened by later laps, never below `minTell`).
   */
  shooting: { tell: 0.8, minTell: 0.6, sidestep: 0.35 },
  /** In stage 1, kettles join the toasters after this many seconds. */
  kettleFrom: 15,

  /** Seconds of play in each stage. */
  stageLength: 75,
  /** What each lap of five stages adds to appliances' health, numbers and rate of fire (0.25 = +25%). Speed is `speedRamp`'s. */
  lap: { hp: 0.25, spawn: 0.12, fire: 0.15 },
  /**
   * Every stage after the first runs faster: the road (Sarge's pace, and so crates
   * and holes) by `road` a stage up to `roadMax` times its base speed, appliances
   * by `enemies` a stage with no ceiling. Each change is eased in over `ease`
   * seconds from the stage's start.
   */
  speedRamp: { road: 0.06, roadMax: 1.6, enemies: 0.08, ease: 2 },
  /** A stage's new appliance first turns up alone this many times. */
  newcomerSolo: 2,

  /**
   * Seconds between arrivals at the start of stage 1, and the least it ramps
   * down to. Each stage starts `spawnStageStep` quicker, never below
   * `spawnStageFloor`; each lap divides both by its `spawn` scale.
   */
  spawnIntervalStart: 1.5,
  spawnIntervalEnd: 0.55,
  spawnStageStep: 0.15,
  spawnStageFloor: 0.75,
  /** Seconds taken, within a stage, to go from its first interval to the end one. */
  spawnRampTime: 90,

  /** How long the white hit flash lasts. */
  flashTime: 0.12,

  /**
   * Speed the road and scenery slide past in stage 1, giving the feeling of
   * running; later stages multiply it (`speedRamp`). Crates and holes ride the road.
   */
  scrollSpeed: 3.2,

  /**
   * The weapons beyond the basic dart. `interval` is seconds between volleys (rapid
   * fire shortens every one). The water stream passes through everything in its lane,
   * doing `damage` to each; a bomb hops up the lane at `speed` and goes off at the
   * first thing it meets, doing `damage` to every appliance and crate within `radius`.
   */
  weapons: {
    spread: { interval: 0.42 },
    water: { interval: 0.12, damage: 0.4 },
    bomb: { interval: 0.9, radius: 2.4, damage: 3, speed: 20 },
  },
  /**
   * The dash: Sarge rolls one lane at once and cannot be hurt for `time` seconds,
   * then must wait `cooldown`. The same direction twice within `doubleTap` seconds
   * (keys, taps or swipes) asks for one.
   */
  dash: { time: 0.4, cooldown: 3, doubleTap: 0.25 },

  /** Most rapid-fire steps Sarge can hold. */
  rapidFireMax: 4,
  /** Each rapid-fire step multiplies the time between volleys by this. */
  rapidFireFactor: 0.84,
  /** Most darts in one volley. */
  dartCountMax: 3,
  /** Sideways gap between darts in a volley. */
  dartSpread: 0.36,

  /** Seconds a buddy stays. */
  buddyTime: 15,
  buddyFireInterval: 0.34,

  /** Seconds until the first crate, and between crates after that. */
  crateFirst: 5,
  crateInterval: 7,
  /** A crate and a new enemy never appear in the same lane within this distance of the far end. */
  crateClearance: 5,
  /** Darts needed to open a crate, by what is inside. The magnet halves these, rounded up. */
  crateHits: { rapid: 6, double: 8, buddy: 7, health: 5, spread: 7, water: 7, bomb: 8, shield: 6, magnet: 6, dash: 6 },
  /**
   * How often each kind turns up, relative to the others. Health is weighted up as
   * health falls: × (1 + `healthCrateBias` × the fraction of health missing).
   */
  crateWeights: {
    rapid: 3,
    double: 2,
    buddy: 2,
    health: 2,
    spread: 1.2,
    water: 1.2,
    bomb: 1.2,
    shield: 1.2,
    magnet: 1,
    dash: 1,
  },
  healthCrateBias: 2,

  maxEnemies: 40,
  maxDarts: 60,

  camera: {
    /** Vertical field of view in degrees when the window is portrait. */
    fov: 46,
    /** Height above the road. */
    height: 9.5,
    /** Distance behind Sarge's line. */
    back: 9.5,
    /** Distance up the road the camera looks at. */
    lookAhead: 12,
  },
  maxPixelRatio: 2,

  /** The hand-animated finish. */
  style: {
    /** Drawings per second for characters' poses, as in films animated "on twos". */
    animationFps: 12,
  },
}
