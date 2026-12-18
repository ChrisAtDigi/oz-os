/**
 * Timing for the hand-animated look. Characters and drawn effects change
 * drawing only a dozen times a second ("on twos", as in animated films),
 * while the camera and movement through the world stay smooth.
 */

/** `t` held back to the start of the current drawing, at `fps` drawings a second. */
export function onTwos(t: number, fps: number): number {
  return Math.floor(t * fps + 1e-9) / fps
}

/** Which frame of a `frames`-long drawn effect shows at `age` seconds, or null once it has played. */
export function effectFrame(age: number, fps: number, frames: number): number | null {
  const frame = Math.floor(age * fps + 1e-9)
  return frame < frames ? frame : null
}

/**
 * Sarge's stride clock: the `road` run so far, counted in seconds at the road's
 * `base` speed, so his legs quicken as the road does. Like `onTwos`, it is held
 * at the start of the current drawing (`now`, at `fps`); `scroll` is the road's speed now.
 */
export function strideClock(road: number, scroll: number, base: number, now: number, fps: number): number {
  return Math.max(0, road - (now - onTwos(now, fps)) * scroll) / base
}

/**
 * How many feet came down between `from` and `to` seconds, for a walk cycle
 * of `sin(t * rate)`: one foot lands each time the stride crosses zero.
 */
export function footfalls(from: number, to: number, rate: number): number {
  if (to <= from) return 0
  const beat = Math.PI / rate
  return Math.floor(to / beat) - Math.floor(from / beat)
}

/** How white Sarge is held while safe after a hit under reduced motion, in place of the blink. */
export const HURT_TINT = 0.4

/**
 * Whether something that flickers `rate` times a second shows at `now`. Held
 * on under reduced motion, so nothing flashes.
 */
export function blinkOn(now: number, rate: number, reduced: boolean): boolean {
  return reduced || Math.floor(now * rate) % 2 === 0
}

/**
 * How Sarge looks while safe after a hit: blinking ten times a second, or under
 * reduced motion shown steadily with a pale `tint` (0 to 1, for the white hit
 * flash). Not through the short safety of a dash, nor once the run is over.
 */
export function hurtLook(
  safe: number,
  dashTime: number,
  over: boolean,
  now: number,
  reduced: boolean
): { visible: boolean; tint: number } {
  if (safe <= dashTime || over) return { visible: true, tint: 0 }
  if (reduced) return { visible: true, tint: HURT_TINT }
  return { visible: blinkOn(now, 10, false), tint: 0 }
}
