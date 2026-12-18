/** 8×8 Bayer matrix: the threshold pattern for ordered dithering. */
const BAYER_8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30,
  54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23,
  61, 29, 53, 21,
]

/** Threshold between 0 and 1 for the cell at column `i`, row `j`. */
export function bayerThreshold(i: number, j: number): number {
  return (BAYER_8[(j & 7) * 8 + (i & 7)] + 0.5) / 64
}

/** Repeatable pseudo-random number between 0 and 1 for a grid position. */
export function hash(i: number, j: number, seed: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453
  return s - Math.floor(s)
}

const LIGHT = normalise(-0.55, -0.62, 0.56)

function normalise(x: number, y: number, z: number): [number, number, number] {
  const l = Math.hypot(x, y, z)
  return [x / l, y / l, z / l]
}

/**
 * The picture that gets dithered: a lit sphere with a tilted ring around it and
 * a faint glow, all worked out from formulas (no image file).
 *
 * `u` and `v` run from -1 to 1 across the picture; the result is brightness
 * from 0 to 1.
 */
export function brightness(u: number, v: number): number {
  const R = 0.62
  const r = Math.hypot(u, v)

  // Ring: an ellipse tilted a little, passing in front of the lower half of the sphere.
  const tilt = -0.32
  const ru = u * Math.cos(tilt) - v * Math.sin(tilt)
  const rv = u * Math.sin(tilt) + v * Math.cos(tilt)
  const ringDist = Math.abs(Math.hypot(ru / 0.96, rv / 0.26) - 1)
  const onRing = ringDist < 0.075
  const ringInFront = rv > 0

  if (onRing && (ringInFront || r > R)) {
    // Brighter on the lit side, fading round the back.
    return 0.5 + 0.42 * Math.max(0, -ru * 0.9 + 0.35)
  }

  if (r <= R) {
    const nx = u / R
    const ny = v / R
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
    const diffuse = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2])
    const rim = Math.pow(1 - nz, 3) * 0.22
    // The ring's shadow falls across the sphere just above the ring.
    const shadow = ringDist < 0.22 && !ringInFront ? 0.72 : 1
    return Math.min(1, (0.05 + 0.95 * Math.pow(diffuse, 0.85)) * shadow + rim)
  }

  // Glow that thins out with distance; dithering turns it into scattered dots.
  return 0.22 * Math.exp(-(r - R) / 0.16)
}
