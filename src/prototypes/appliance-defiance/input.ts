import type { Steer } from './sim/types'

/** Shortest swipe, in CSS pixels, that counts as a jump or duck. */
export const SWIPE_MIN = 30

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

/**
 * Which move a key press asks for: Up, W or Space jump; Down or S duck. A held
 * key (auto-repeat) or one pressed with Ctrl, Cmd or Alt does nothing.
 */
export function moveFromKey(event: {
  key: string
  repeat: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}): 'jump' | 'duck' | null {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return null
  switch (event.key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
    case ' ':
      return 'jump'
    case 'ArrowDown':
    case 's':
    case 'S':
      return 'duck'
    default:
      return null
  }
}

/**
 * Which move a swipe of `dx`, `dy` CSS pixels asks for (y grows downwards): up
 * is a jump, down a duck. It must be mostly vertical and at least `SWIPE_MIN` long.
 */
export function moveFromSwipe(dx: number, dy: number): 'jump' | 'duck' | null {
  if (Math.abs(dy) < SWIPE_MIN || Math.abs(dy) <= Math.abs(dx)) return null
  return dy < 0 ? 'jump' : 'duck'
}
