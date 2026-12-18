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

  hearts: 3,
  /** Seconds Sarge cannot be hurt after losing a heart. */
  safeTime: 1.5,

  toaster: { hp: 3, speed: 4.2, points: 10 },

  /** Seconds between toasters at the start, and once the ramp is over. */
  spawnIntervalStart: 1.5,
  spawnIntervalEnd: 0.55,
  /** Seconds taken to go from the first interval to the second. */
  spawnRampTime: 90,

  /** How long the white hit flash lasts. */
  flashTime: 0.12,

  /** Speed the road and scenery slide past, giving the feeling of running. */
  scrollSpeed: 6,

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
}
