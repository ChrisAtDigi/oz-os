/**
 * How bright each Wild cell is drawn. The simulation says which cells are lit
 * now and which have ever been seen; here each cell's drawn light and sketch
 * ease towards that over a few frames, so the pool of light slides smoothly
 * as the snake moves. Pure: plain arrays in, plain arrays out, no allocation.
 */

export const LIGHT = {
  /** How fast a cell's light and sketch catch up, per second (most of the way in about a sixth of a second). */
  rate: 14,
  /** Brightness of lit cells far from the head: the body's trail and the open crack. */
  trail: 0.62,
}

/** `current` moved towards `target` for `dt` seconds, never past it. */
export function easeToward(current: number, target: number, dt: number, rate: number): number {
  if (!(dt > 0)) return current
  return target + (current - target) * Math.exp(-rate * dt)
}

/**
 * How bright a cell should be: dark if nothing lights it, else brightest under
 * the head, dimming towards the glow's edge, never below the trail level.
 */
export function lightTarget(lit: boolean, dist: number, glow: number): number {
  if (!lit) return 0
  const k = dist / Math.max(glow + 0.5, 0.5)
  return Math.max(LIGHT.trail, 1 - (1 - LIGHT.trail) * k * k)
}

/** How full the light gauge is: 0 at the glow's floor, 1 at its cap. */
export function glowShare(glow: number, min: number, max: number): number {
  if (max <= min) return 1
  return Math.min(1, Math.max(0, (glow - min) / (max - min)))
}

export interface Shade {
  /** 0 to 1 per cell: how lit it is drawn. */
  light: Float32Array
  /** 0 to 1 per cell: how strongly its remembered sketch shows. */
  sketch: Float32Array
}

/**
 * Ease every cell towards what it should show now. `head` is where the head is
 * drawn (between cells while it glides), in cells. Returns the largest step any
 * cell took, so the caller can tell when the light has settled.
 */
export function shadeCells(
  shade: Shade,
  lit: Uint8Array,
  seen: Uint8Array,
  width: number,
  head: { x: number; y: number },
  glow: number,
  dt: number,
  rate = LIGHT.rate
): number {
  const k = dt > 0 ? Math.exp(-rate * dt) : 1
  const { light, sketch } = shade
  let moved = 0
  for (let i = 0; i < light.length; i++) {
    const on = lit[i] === 1
    let target = 0
    if (on) {
      const dx = (i % width) - head.x
      const dy = Math.floor(i / width) - head.y
      target = lightTarget(true, Math.sqrt(dx * dx + dy * dy), glow)
    }
    const s = !on && seen[i] === 1 ? 1 : 0
    const l = target + (light[i] - target) * k
    const m = s + (sketch[i] - s) * k
    moved = Math.max(moved, Math.abs(l - light[i]), Math.abs(m - sketch[i]))
    light[i] = l
    sketch[i] = m
  }
  return moved
}
