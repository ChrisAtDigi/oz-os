/** Size of one maze cell and the height of its walls, in world units. */
export const T = 2.4
export const WH = 2.2
export const TAU = Math.PI * 2

/** North, east, south, west as (x, z) steps. A direction is an index into this list. */
export const DIRS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]

export type PowerUpKind = 'chomp' | 'turbo' | 'xray' | 'magnet' | 'time' | 'compass' | 'shield' | 'shell'
/** Power-ups that last a while and show a chip while they do. */
export type TimedKind = 'chomp' | 'turbo' | 'xray' | 'magnet' | 'compass' | 'shell'
export type AbilityKind = 'fireball' | 'seek' | 'shell'

export interface PowerUp {
  name: string
  desc: string
  color: string
  /** Seconds it lasts; 0 for instant ones. */
  dur: number
  /** How often it turns up, relative to the others. 0 never spawns. */
  w: number
}

export const PU: Record<PowerUpKind, PowerUp> = {
  chomp: { name: 'Chomp', desc: 'Spikes out. Mobs flee, munch them for 25', color: '#f5f0ff', dur: 8, w: 3 },
  turbo: { name: 'Turbo', desc: 'Double speed', color: '#ff5a36', dur: 8, w: 2 },
  xray: { name: 'X-Ray', desc: 'See through walls, wider map', color: '#5fe3ff', dur: 10, w: 2 },
  magnet: { name: 'Magnet', desc: 'Pulls in nearby coins', color: '#c77dff', dur: 10, w: 2 },
  time: { name: 'Hourglass', desc: '+20 seconds on the clock', color: '#7dff9a', dur: 0, w: 2 },
  compass: { name: 'Compass', desc: 'Map points to the stairwell', color: '#ffd23f', dur: 12, w: 1 },
  shield: { name: 'Shield', desc: 'Gear. Glowing barrier, blocks one hit', color: '#8fb2ff', dur: 0, w: 1 },
  shell: { name: 'Shell', desc: 'Repels mobs', color: '#7ff0ff', dur: 5, w: 0 },
}

export const PU_KINDS = Object.keys(PU) as PowerUpKind[]
export const TIMED: readonly TimedKind[] = ['chomp', 'turbo', 'xray', 'magnet', 'compass', 'shell']

export interface Ability {
  name: string
  /** Recharge in seconds. */
  cd: number
  color: string
}

export const ABIL: Record<AbilityKind, Ability> = {
  fireball: { name: 'Fire', cd: 8, color: '#ff7a2a' },
  seek: { name: 'Seek', cd: 30, color: '#e46bff' },
  shell: { name: 'Shell', cd: 20, color: '#7ff0ff' },
}

export const ABIL_KINDS = Object.keys(ABIL) as AbilityKind[]

/** Size of the round mini-map, in CSS pixels. */
export const MINI_SIZE = 112

/** Colours shared by the scene, the mini-map and the HUD. */
export const COLOURS = {
  fog: 0x0d0b14,
  gold: '#ffc83d',
  danger: '#ff3d6e',
  exit: '#e46bff',
  ink: '#f4efe6',
}
