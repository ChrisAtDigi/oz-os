import type { Steer } from './sim/types'

/**
 * Which way a key press steers. A held key (auto-repeat) steers nowhere:
 * one press is one lane.
 */
export function steerFromKey(event: { key: string; repeat: boolean }): Steer {
  if (event.repeat) return 0
  switch (event.key) {
    case 'ArrowLeft':
    case 'a':
    case 'A':
      return -1
    case 'ArrowRight':
    case 'd':
    case 'D':
      return 1
    default:
      return 0
  }
}

/** Which way a click or tap steers: towards the half of the playfield it landed in. */
export function steerFromPoint(x: number, width: number): Steer {
  return x < width / 2 ? -1 : 1
}
