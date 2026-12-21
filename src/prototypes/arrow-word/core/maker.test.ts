import { describe, expect, it } from 'vitest'
import { GENERAL } from './bank'
import { SA_WORDS } from './bankSa'
import { FIXED } from './fixed'
import { MAKER, makePuzzle, tryMake } from './maker'
import { PICTURES } from './pictureAnswers'
import { checkPuzzle } from './rules'
import { SIZES } from './types'
import type { Puzzle, Size } from './types'

const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1)
const SIZE_LIST: Size[] = ['small', 'medium']
const LEVEL_2 = new Set(GENERAL.filter((w) => w.level === 2).map((w) => w.word))
const SA = new Set(SA_WORDS.map((w) => w.word))

// Made once and shared: every test below reads these.
const made: Record<Size, Puzzle[]> = { small: [], medium: [] }
const times: Record<Size, number[]> = { small: [], medium: [] }
for (const size of SIZE_LIST) {
  for (const s of SEEDS) {
    const t0 = performance.now()
    made[size].push(makePuzzle(size, false, s))
    times[size].push(performance.now() - t0)
  }
}
// Small with the SA set on, seeds 1-50.
const smallSa = SEEDS.slice(0, 50).map((s) => makePuzzle('small', true, s))

describe('makePuzzle', () => {
  it('gives the same puzzle for the same arguments, a different one for another seed', () => {
    expect(makePuzzle('small', false, 42)).toEqual(makePuzzle('small', false, 42))
    expect(makePuzzle('small', false, 43)).not.toEqual(makePuzzle('small', false, 42))
    expect(makePuzzle('medium', true, 7)).toEqual(makePuzzle('medium', true, 7))
  })

  for (const size of SIZE_LIST) {
    it(`${size}: seeds 1-100 all pass the grid rules at the right size`, () => {
      made[size].forEach((p, k) => {
        expect(checkPuzzle(p), `seed ${SEEDS[k]}`).toEqual([])
        expect([p.rows, p.cols, p.cells.length, p.cells[0].length], `seed ${SEEDS[k]}`).toEqual([SIZES[size].rows, SIZES[size].cols, SIZES[size].rows, SIZES[size].cols])
        expect(p.size).toBe(size)
        expect(p.seed).toBe(SEEDS[k])
      })
    })

    it(`${size}: the maker fills at least 95 of seeds 1-100 without the fallback`, () => {
      // makePuzzle returns tryMake's puzzle when there is one, so the made ones are those not fixed.
      const ok = made[size].filter((p) => !p.fixed).length
      console.log(`[maker] ${size}: ${ok}/100 filled without fallback`)
      expect(ok).toBeGreaterThanOrEqual(95)
      for (const s of [1, 2, 3]) expect(tryMake(size, false, s)).toEqual(made[size][s - 1].fixed ? null : made[size][s - 1])
    })

    it(`${size}: picture answers come from PICTURES and are clued by their enumeration only`, () => {
      for (const p of made[size]) {
        const pics = p.answers.filter((a) => a.from.kind === 'picture')
        expect(pics.length).toBe(SIZES[size].pictures)
        for (const a of pics) {
          const id = a.from.kind === 'picture' ? a.from.pictureId : ''
          const pic = PICTURES.find((x) => x.id === id)!
          expect(pic, id).toBeDefined()
          expect(a.word).toBe(pic.answer)
          expect(a.lengths).toEqual(pic.lengths)
          expect(a.clue).toBe(`(${pic.lengths.join(',')})`)
        }
      }
    })
  }

  it('Small puzzles use no level-2 words', () => {
    for (const p of [...made.small.filter((x) => !x.fixed), ...smallSa.filter((x) => !x.fixed)]) {
      for (const a of p.answers) expect(LEVEL_2.has(a.word), `seed ${p.seed}: ${a.word}`).toBe(false)
    }
  })

  it('with the SA set on, Small puzzles average at least 2 SA answers', () => {
    let total = 0
    for (const p of smallSa) {
      expect(checkPuzzle(p)).toEqual([])
      expect(p.sa).toBe(true)
      total += p.answers.filter((a) => SA.has(a.word)).length
    }
    console.log(`[maker] small SA: ${(total / 50).toFixed(2)} SA answers per puzzle`)
    expect(total / 50).toBeGreaterThanOrEqual(2)
  })

  it('logs timings (not asserted)', () => {
    for (const size of SIZE_LIST) {
      const t = times[size]
      const mean = t.reduce((a, b) => a + b, 0) / t.length
      console.log(`[maker] ${size}: mean ${mean.toFixed(1)} ms, worst ${Math.max(...t).toFixed(1)} ms over seeds 1-100`)
    }
    expect(true).toBe(true)
  })
})

describe('FIXED fallbacks', () => {
  it('has at least 3 per size, all legal', () => {
    for (const size of SIZE_LIST) {
      expect(FIXED[size].length).toBeGreaterThanOrEqual(3)
      for (const p of FIXED[size]) {
        expect(checkPuzzle(p), `${size} ${p.seed}`).toEqual([])
        expect(p.fixed).toBe(true)
        expect([p.rows, p.cols]).toEqual([SIZES[size].rows, SIZES[size].cols])
      }
    }
  })

  it('makePuzzle falls back to a fixed puzzle picked by the seed, carrying the requested sa and seed', () => {
    const tries = MAKER.tries
    MAKER.tries = 0
    try {
      for (const size of SIZE_LIST) {
        const list = FIXED[size]
        for (const seed of [0, 1, 7]) {
          const p = makePuzzle(size, true, seed)
          expect(p.fixed).toBe(true)
          expect([p.sa, p.seed]).toEqual([true, seed])
          expect(p.cells).toEqual(list[seed % list.length].cells)
          expect(checkPuzzle(p)).toEqual([])
        }
      }
    } finally {
      MAKER.tries = tries
    }
  })
})
