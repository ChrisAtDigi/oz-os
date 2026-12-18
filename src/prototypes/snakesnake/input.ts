import { CONFIG } from './config'
import type { Dir } from './sim/types'

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
}

/** Which way a key press turns: arrows and WASD. A held key's repeats and presses with Ctrl, Cmd or Alt do nothing. */
export function dirFromKey(e: { key: string; repeat: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): Dir | null {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return null
  return KEY_DIRS[e.key] ?? null
}

/** Which way a swipe turns: along its longer axis, if it went at least `CONFIG.swipeMin` pixels that way. */
export function dirFromSwipe(dx: number, dy: number): Dir | null {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (Math.max(ax, ay) < CONFIG.swipeMin) return null
  if (ax >= ay) return dx < 0 ? 'left' : 'right'
  return dy < 0 ? 'up' : 'down'
}

/** Enter and Space press Play, Resume and Play again. */
export function isConfirmKey(key: string): boolean {
  return key === 'Enter' || key === ' '
}

/** P and Escape pause and resume. */
export function isPauseKey(key: string): boolean {
  return key === 'p' || key === 'P' || key === 'Escape'
}

/** Whether a key is one of the game's, so it should not scroll the window or press a focused button. */
export function isGameKey(key: string): boolean {
  return key in KEY_DIRS || isConfirmKey(key) || isPauseKey(key)
}

/**
 * For a button's pointerdown: the press is not a swipe, and the button must not
 * take the keyboard from the game (once it disappears, focus would fall to the
 * page and P, Escape and Enter would stop working).
 */
export function holdFocus(e: { preventDefault(): void; stopPropagation(): void }): void {
  e.stopPropagation()
  e.preventDefault()
}
