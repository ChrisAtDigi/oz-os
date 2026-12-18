/**
 * Seeded random numbers as a pure function (mulberry32).
 *
 * A game keeps the seed in its own state and stores the returned seed after
 * every draw, so the same starting seed and inputs always give the same game.
 */
export function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) >>> 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next }
}
