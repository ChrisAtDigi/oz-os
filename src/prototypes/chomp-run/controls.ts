/*
 * Rolling controls. Auto-roll keeps the ball moving on its own; with it off,
 * the ball rolls only while a finger holds and drags (like a phone ball game):
 * how far you drag sets the speed.
 */

export const AUTO_ROLL_KEY = 'oz.chomp-run.auto-roll'

/** Saved choice; on when nothing is saved or storage is blocked. */
export function loadAutoRoll(): boolean {
  try {
    return globalThis.localStorage.getItem(AUTO_ROLL_KEY) !== 'off'
  } catch {
    return true
  }
}

export function saveAutoRoll(on: boolean): void {
  try {
    globalThis.localStorage.setItem(AUTO_ROLL_KEY, on ? 'on' : 'off')
  } catch {
    // storage blocked: the choice lasts this session only
  }
}

/** A drag shorter than this, in CSS pixels, is a wobble, not a push. */
export const DEAD_ZONE = 8

/** The drag, in CSS pixels, that means full speed: a fifth of the game's height, at least 90. */
export function fullDrag(height: number): number {
  return Math.max(90, Math.round(height / 5))
}

/** Speed from 0 to 1 for a drag of `dist` pixels (up or down). */
export function throttleFromDrag(dist: number, full: number): number {
  const d = Math.abs(dist)
  if (d < DEAD_ZONE) return 0
  return Math.min(1, (d - DEAD_ZONE) / Math.max(1, full - DEAD_ZONE))
}

/** Seconds to go from stopped to full speed, and from full speed to stopped. */
const SPEED_UP = 1 / 6
const SLOW_DOWN = 0.3

/** Move the ball's speed towards what the finger asks for this frame. */
export function easeThrottle(current: number, want: number, dt: number): number {
  const rate = want > current ? 1 / SPEED_UP : 1 / SLOW_DOWN
  const step = rate * dt
  return want > current ? Math.min(want, current + step) : Math.max(want, current - step)
}
