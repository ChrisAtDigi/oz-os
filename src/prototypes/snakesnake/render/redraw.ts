/**
 * Whether a frame needs drawing. The game loop runs on every display frame
 * (120 a second on some phones), but the picture only changes when a tick
 * runs, an event fires, the on-twos drawing turns over (12 a second), the
 * window is resized, something glides or eases, or an effect plays. Drawing
 * only then saves most of the GPU's work, and the battery with it.
 */

/** Drawings a second for the hand-animated parts ("on twos"). */
export const DRAWINGS = 12
/** Room in the key for off-the-beat looks (a critter blink, a gulp's swell). */
const LOOKS = 8

/** What a picture showed, to compare with the next. */
export interface Drawn {
  /** The game drawn; a new one is always drawn. */
  state: object
  ticks: number
  /** From `drawingKey`. */
  drawing: number
  reduced: boolean
}

/** What happened since the last picture. */
export interface Changes {
  /** Events since the last frame. */
  events: number
  resized: boolean
  /** The glide, the light's easing or the camera is still moving. */
  moving: boolean
  /** A drawn effect is still playing. */
  effects: boolean
}

/** Whether `now` looks different from the `last` picture drawn (null: nothing drawn yet). */
export function shouldDraw(last: Drawn | null, now: Drawn, changes: Changes): boolean {
  if (!last) return true
  return (
    now.state !== last.state ||
    now.ticks !== last.ticks ||
    now.drawing !== last.drawing ||
    now.reduced !== last.reduced ||
    changes.events > 0 ||
    changes.resized ||
    changes.moving ||
    changes.effects
  )
}

/**
 * Which drawing shows at `now` seconds: the on-twos frame, combined with `look`
 * (0 to 7), a small number for looks that change off the beat.
 */
export function drawingKey(now: number, look: number): number {
  return Math.floor(now * DRAWINGS + 1e-9) * LOOKS + (look % LOOKS)
}
