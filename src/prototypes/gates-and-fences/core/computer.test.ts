import { describe, expect, it } from 'vitest'
import { allGaps, fromFences, gapKey, pensOf, sides, type Gap } from './board'
import { closingGaps, giveaway, safeGaps } from './analysis'
import { chooseMove, tryChooseMove } from './computer'
import { makeRng } from './rng'

const ks = (...k: string[]) => k
/** Pen 0 (top-left of a 3x3) has three sides; v0,1 closes it. */
const oneClosable = () => fromFences(3, ks('h0,0', 'h1,0', 'v0,0'))
const thirdSide = (g: ReturnType<typeof oneClosable>, gap: Gap) =>
  pensOf(g.n, gap).some((p) => sides({ ...g, fences: { ...g.fences, [gapKey(gap)]: { by: 0, gate: false } } }, p) === 3)

describe('analysis', () => {
  it('giveaway follows a chain of sheep, cow and goose', () => {
    const g = fromFences(3, ks('h0,0', 'h0,1', 'h0,2', 'h1,0', 'h1,1', 'h1,2'), ['sheep', 'cow', 'goose', 'sheep', 'sheep', 'sheep', 'sheep', 'sheep', 'sheep'])
    expect(giveaway(g, { dir: 'v', r: 0, c: 0 })).toBe(6)
  })
  it('lists closing and safe gaps', () => {
    const g = oneClosable()
    expect(closingGaps(g).map(gapKey)).toEqual(['v0,1'])
    expect(safeGaps(g).every((gap) => !thirdSide(g, gap))).toBe(true)
  })
})

describe('Lamb', () => {
  it('takes a closable pen about half the time', () => {
    const g = oneClosable()
    const rng = makeRng(7)
    let took = 0
    for (let i = 0; i < 400; i++) if (gapKey(chooseMove(g, 'lamb', rng).gap) === 'v0,1') took++
    expect(took / 400).toBeGreaterThanOrEqual(0.35)
    expect(took / 400).toBeLessThanOrEqual(0.65)
  })
  it('never gives a third side when a safe gap exists, and never uses a gate', () => {
    const g = fromFences(3, ks('h0,0'), ['goose', 'goose', 'goose', 'goose', 'goose', 'goose', 'goose', 'goose', 'goose'])
    const rng = makeRng(3)
    for (let i = 0; i < 200; i++) {
      const m = chooseMove(g, 'lamb', rng)
      expect(m.gate).toBe(false)
      expect(thirdSide(g, m.gap)).toBe(false)
    }
  })
})

describe('Sheepdog', () => {
  it('closes the highest-value closable pen', () => {
    // pen 0 (sheep) and pen 2 (goose) both have three sides.
    const g = fromFences(3, ks('h0,0', 'h1,0', 'v0,0', 'h0,2', 'h1,2', 'v0,3'), ['sheep', 'sheep', 'goose', 'sheep', 'sheep', 'sheep', 'sheep', 'sheep', 'sheep'])
    for (let s = 0; s < 20; s++) {
      const m = chooseMove(g, 'sheepdog', makeRng(s))
      expect(gapKey(m.gap)).toBe('v0,2')
      expect(m.gate).toBe(false)
    }
  })
  it('never builds a third side while safe gaps exist', () => {
    const g = oneClosable()
    const open = fromFences(3, ks('h0,0', 'h1,0'))
    for (let s = 0; s < 50; s++) {
      expect(thirdSide(open, chooseMove(open, 'sheepdog', makeRng(s)).gap)).toBe(false)
    }
    expect(g).toBeTruthy()
  })

  // 2x2 board where every open gap gives a third side: each pen has exactly 2 sides.
  const stuck = (gateLeft: boolean, animals: ('sheep' | 'cow' | 'goose')[]) => {
    const g = fromFences(2, ks('h0,0', 'h2,0', 'h0,1', 'h2,1'), animals)
    // Pens: top row has top fence + needs another; bottom row has bottom fence.
    g.fences['v0,0'] = { by: 0, gate: false }
    g.fences['v1,0'] = { by: 0, gate: false }
    g.fences['v0,2'] = { by: 0, gate: false }
    g.fences['v1,2'] = { by: 0, gate: false }
    g.gates = [gateLeft, gateLeft]
    return g
  }
  it('has no safe gaps on the stuck board', () => {
    expect(safeGaps(stuck(true, ['sheep', 'sheep', 'sheep', 'sheep']))).toEqual([])
  })
  it('uses its gate on the gap that opens the highest-value chain', () => {
    const g = stuck(true, ['goose', 'goose', 'sheep', 'sheep'])
    const best = Math.max(...openGapsOf(g).map((gap) => giveaway(g, gap)))
    const m = chooseMove(g, 'sheepdog', makeRng(1))
    expect(m.gate).toBe(true)
    expect(giveaway(g, m.gap)).toBe(best)
  })
  it('without a gate, picks the lowest giveaway', () => {
    const g = stuck(false, ['goose', 'goose', 'sheep', 'sheep'])
    const lowest = Math.min(...openGapsOf(g).map((gap) => giveaway(g, gap)))
    const m = chooseMove(g, 'sheepdog', makeRng(1))
    expect(m.gate).toBe(false)
    expect(giveaway(g, m.gap)).toBe(lowest)
  })
})

import { openGaps } from './board'
function openGapsOf(g: ReturnType<typeof oneClosable>) {
  return openGaps(g)
}

describe('Lamb only avoids giving away geese', () => {
  const goose = (g: ReturnType<typeof oneClosable>, gap: Gap) =>
    pensOf(g.n, gap).some((p) => g.animals[p] === 'goose' && sides({ ...g, fences: { ...g.fences, [gapKey(gap)]: { by: 0, gate: false } } }, p) === 3)
  it('sometimes gives a sheep third side, never a goose one', () => {
    // pen 0 goose and pen 8 sheep each have two sides; plenty of other safe gaps.
    const animals = Array.from({ length: 9 }, (_, i) => (i === 0 ? 'goose' : 'sheep')) as ('goose' | 'sheep')[]
    const g = fromFences(3, ks('h0,0', 'v0,0', 'h3,2', 'v2,3'), animals)
    const rng = makeRng(11)
    let sheepThird = 0
    for (let i = 0; i < 600; i++) {
      const m = chooseMove(g, 'lamb', rng)
      expect(goose(g, m.gap)).toBe(false)
      if (thirdSide(g, m.gap)) sheepThird++
    }
    expect(sheepThird).toBeGreaterThan(0)
  })
  it('with no safe gaps, still avoids goose-giving gaps when it can', () => {
    const g = fromFences(2, ks('h0,0', 'h2,0', 'h0,1', 'h2,1', 'v0,0', 'v1,0', 'v0,2', 'v1,2'), ['goose', 'goose', 'sheep', 'sheep'])
    expect(safeGaps(g)).toEqual([])
    const rng = makeRng(5)
    for (let i = 0; i < 200; i++) expect(goose(g, chooseMove(g, 'lamb', rng).gap)).toBe(false)
  })
})

describe('tryChooseMove', () => {
  it('returns null instead of stalling when no gap is open', () => {
    const full = fromFences(3, allGaps(3).map(gapKey))
    for (const level of ['lamb', 'sheepdog', 'fox'] as const) expect(tryChooseMove(full, level, makeRng(1))).toBeNull()
  })
  it('matches chooseMove when a gap is open', () => {
    const g = oneClosable()
    expect(tryChooseMove(g, 'sheepdog', makeRng(3))).toEqual(chooseMove(g, 'sheepdog', makeRng(3)))
  })
})
