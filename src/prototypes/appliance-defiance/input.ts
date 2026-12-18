import { CONFIG } from './config'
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

/**
 * Which way a key press asks to dash: Shift with a direction, or the same
 * direction pressed twice within `CONFIG.dash.doubleTap` seconds. `lastSteer`
 * is the last steering key and when it was pressed (seconds, same clock as
 * `now`). 0 for no dash: the press is an ordinary steer. A held key never dashes.
 */
export function dashFromKey(
  event: { key: string; repeat: boolean; shiftKey: boolean },
  lastSteer: { key: string; at: number } | null,
  now: number
): Steer {
  if (event.repeat) return 0
  const dir = steerFromKey(event)
  if (dir === 0) return 0
  if (event.shiftKey) return dir
  if (!lastSteer) return 0
  return dashFromSteer(dir, { steer: steerFromKey({ key: lastSteer.key, repeat: false }), at: lastSteer.at }, now)
}

/**
 * The touch form of the double tap: a tap or sideways swipe to the same side
 * as the last one, within `CONFIG.dash.doubleTap` seconds, asks to dash that way.
 */
export function dashFromSteer(steer: Steer, last: { steer: Steer; at: number } | null, now: number): Steer {
  if (steer === 0 || !last || last.steer !== steer) return 0
  return now - last.at <= CONFIG.dash.doubleTap ? steer : 0
}

/**
 * Seconds the game-over screen ignores Enter, Space and its button after it
 * appears, so a jump pressed just as Sarge falls does not skip past the score.
 */
export const OVER_GUARD = 0.75

/** Whether a confirm press counts: not until `OVER_GUARD` seconds after `shownAt` (same clock as `now`; null for no guard). */
export function confirmReady(shownAt: number | null, now: number): boolean {
  return shownAt === null || now - shownAt >= OVER_GUARD
}
