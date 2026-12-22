import { describe, expect, it } from 'vitest'
import { ANIMAL_MIX, PENS, type Size } from '../config'
import { makeRng } from './rng'
import { placeAnimals } from './animals'

const SIZES: Size[] = ['small', 'medium', 'large']
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1)

describe('makeRng', () => {
  it('is deterministic and within [0, 1)', () => {
    const a = makeRng(7)
    const b = makeRng(7)
    for (let i = 0; i < 100; i++) {
      const x = a()
      expect(x).toBe(b())
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
    }
  })
})

describe('placeAnimals', () => {
  for (const size of SIZES) {
    const n = PENS[size]
    describe(size, () => {
      it('has the right length and mix', () => {
        for (const seed of SEEDS) {
          const pens = placeAnimals(size, makeRng(seed))
          expect(pens).toHaveLength(n * n)
          const geese = pens.filter((k) => k === 'goose').length
          const cows = pens.filter((k) => k === 'cow').length
          const sheep = pens.filter((k) => k === 'sheep').length
          const mix = ANIMAL_MIX[size]
          expect(geese).toBeGreaterThanOrEqual(mix.goose[0])
          expect(geese).toBeLessThanOrEqual(mix.goose[1])
          expect(cows).toBeGreaterThanOrEqual(mix.cow[0])
          expect(cows).toBeLessThanOrEqual(mix.cow[1])
          expect(sheep).toBe(n * n - geese - cows)
        }
      })

      it('gives the same result for the same seed', () => {
        for (const seed of SEEDS) {
          expect(placeAnimals(size, makeRng(seed))).toEqual(placeAnimals(size, makeRng(seed)))
        }
      })

      it('keeps geese apart', () => {
        for (const seed of SEEDS) {
          const pens = placeAnimals(size, makeRng(seed))
          const geese = pens.flatMap((k, i) => (k === 'goose' ? [i] : []))
          for (let a = 0; a < geese.length; a++) {
            for (let b = a + 1; b < geese.length; b++) {
              const dr = Math.abs(Math.floor(geese[a] / n) - Math.floor(geese[b] / n))
              const dc = Math.abs((geese[a] % n) - (geese[b] % n))
              expect(dr + dc).toBeGreaterThan(1)
              if (size === 'large') expect(Math.max(dr, dc)).toBeGreaterThan(1)
            }
          }
        }
      })
    })
  }
})
