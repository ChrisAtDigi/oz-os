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

  fireInterval: 0.34,
  dartSpeed: 34,
  /** How close along the road a dart must pass to hit. */
  dartReach: 0.6,

  /** Sarge's health and what each source of damage costs. `crate` is what a health crate gives back. */
  health: { max: 100, line: 20, projectile: 12, blast: 15, crate: 30 },
  /** Seconds Sarge cannot be hurt after a hit. */
  safeTime: 1.5,

  toaster: { hp: 3, speed: 4.2, points: 10 },

  /** Seconds between toasters at the start, and once the ramp is over. */
  spawnIntervalStart: 1.5,
  spawnIntervalEnd: 0.55,
  /** Seconds taken to go from the first interval to the second. */
  spawnRampTime: 90,

  /** How long the white hit flash lasts. */
  flashTime: 0.12,

  /**
   * Speed the road and scenery slide past, giving the feeling of running.
   * Crates ride the road at this speed. It must stay below every enemy's
   * speed, so enemies walk forwards over the ground and overtake crates.
   */
  scrollSpeed: 3.2,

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
  /** Darts needed to open a crate, by what is inside. */
  crateHits: { rapid: 6, double: 8, buddy: 7, health: 5 },
  /**
   * How often each kind turns up, relative to the others. Health is weighted up as
   * health falls: × (1 + `healthCrateBias` × the fraction of health missing).
   */
  crateWeights: { rapid: 3, double: 2, buddy: 2, health: 2 },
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
