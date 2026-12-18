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
