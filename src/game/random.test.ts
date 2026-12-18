import { describe, expect, it } from 'vitest'
import { nextRandom } from './random'

describe('nextRandom', () => {
  it('gives the same sequence for the same seed', () => {
    const a = nextRandom(42)
    const b = nextRandom(42)
    expect(a).toEqual(b)
    expect(nextRandom(a.seed)).toEqual(nextRandom(b.seed))
  })

  it('stays in [0, 1) and changes the seed', () => {
    let seed = 1
    for (let i = 0; i < 1000; i++) {
      const r = nextRandom(seed)
      expect(r.value).toBeGreaterThanOrEqual(0)
      expect(r.value).toBeLessThan(1)
      expect(r.seed).not.toBe(seed)
      seed = r.seed
    }
  })
})
