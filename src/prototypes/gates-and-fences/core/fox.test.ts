import { describe, expect, it } from 'vitest'
import type { AnimalKind } from '../config'
import { allGaps, build, emptyGame, fromFences, gapKey, isOver, sides, type Game, type Player } from './board'
import { closedBy, closingGaps, safeGaps } from './analysis'
import { placeAnimals } from './animals'
import { chooseMove } from './computer'
import { components, foxMove, solveEndgame } from './fox'
import { makeRng } from './rng'

/** A board where only the listed gaps are open. Fully fenced pens count as already scored (by nobody's points). */
function position(n: number, open: string[], animals?: AnimalKind[], turn: Player = 0): Game {
  const g = fromFences(n, allGaps(n).map(gapKey).filter((k) => !open.includes(k)), animals, turn)
  g.owners = g.owners.map((o, pen) => (sides(g, pen) === 4 ? 0 : o))
  return g
}
const play = (g: Game, key: string, gate = false) => {
  const gap = allGaps(g.n).find((x) => gapKey(x) === key)!
  return build(g, gap, gate).game
}

// 4x4. Chain of 3 along the top row, open to the left wall and the top edge.
const CHAIN3 = ['v0,0', 'v0,1', 'v0,2', 'h0,2']
// Chain of 5: row 2 left to right, then down into (3,3), open at the left wall and the bottom edge.
const CHAIN5 = ['v2,0', 'v2,1', 'v2,2', 'v2,3', 'h3,3', 'h4,3']
// Chain of 3 along the bottom row.
const BOTTOM3 = ['v3,0', 'v3,1', 'v3,2', 'h4,2']

const FOX: Player = 1

/** The textbook position: the child (0) has just opened the chain of 3 at its end; Fox (1) to move. */
function textbook(gates: [boolean, boolean]): Game {
  const g = play(position(4, [...CHAIN3, ...CHAIN5]), 'v0,0')
  return { ...g, gates }
}

/** Runs Fox's whole turn, returning the game after it. */
function foxTurn(g: Game, seed = 1): Game {
  const rng = makeRng(seed)
  while (g.turn === FOX && !isOver(g)) {
    const m = foxMove(g, rng)
    g = build(g, m.gap, m.gate).game
  }
  return g
}

describe('components', () => {
  it('finds two chains of 3 and 5 on a 4x4 board', () => {
    const g = position(4, [...CHAIN3, ...CHAIN5])
    expect(safeGaps(g)).toEqual([])
    const comps = components(g)
    expect(comps.map((c) => c.loop)).toEqual([false, false])
    expect(comps.map((c) => c.pens.length).sort()).toEqual([3, 5])
    for (const c of comps) expect(c.values).toHaveLength(c.pens.length)
  })
  it('finds one loop of 4 on a 2x2 ring', () => {
    const g = position(2, ['h1,0', 'h1,1', 'v0,1', 'v1,1'])
    expect(safeGaps(g)).toEqual([])
    const comps = components(g)
    expect(comps).toHaveLength(1)
    expect(comps[0].loop).toBe(true)
    expect(comps[0].pens).toHaveLength(4)
  })
  it('lists values in taking order', () => {
    const animals: AnimalKind[] = Array.from({ length: 16 }, () => 'sheep')
    animals[0] = 'goose'
    animals[2] = 'cow'
    const [chain] = components(position(4, CHAIN3, animals))
    const order = chain.values.join(',')
    expect(['3,1,2', '2,1,3']).toContain(order)
  })
})

describe('Fox endgame', () => {
  it('with no gates, takes all but 2 of the first chain and wins the second', () => {
    let g = foxTurn(textbook([false, false]))
    // Fox took one pen, then left the last two as a pair the child must take.
    expect(g.scores).toEqual([0, 1])
    expect(g.turn).toBe(0)
    const closing = closingGaps(g)
    expect(closing).toHaveLength(1)
    expect(closedBy(g, closing[0])).toHaveLength(2)
    // The child (Sheepdog) takes the pair and has to open the chain of 5.
    const rng = makeRng(2)
    while (!isOver(g)) {
      if (g.turn === FOX) g = foxTurn(g)
      else {
        const m = chooseMove(g, 'sheepdog', rng)
        g = build(g, m.gap, m.gate).game
      }
    }
    expect(g.scores).toEqual([2, 6])
  })

  it('does not double-deal when the child still has a gate', () => {
    // Fox has taken the first pen; now it could leave the last two.
    const atChoice = (gates: [boolean, boolean]) => play(textbook(gates), 'v0,1')
    const noGate = foxMove(atChoice([false, false]), makeRng(1))
    const childGate = foxMove(atChoice([true, false]), makeRng(1))
    expect(gapKey(noGate.gap)).toBe('h0,2') // the double-dealing fence
    expect(gapKey(childGate.gap)).toBe('v0,2') // takes the pen instead
    expect(noGate.gate || childGate.gate).toBe(false)
  })

  it('opens the most valuable chain with its gate and takes it all when every opening loses', () => {
    const animals: AnimalKind[] = Array.from({ length: 16 }, (_, p) => (p < 3 ? 'goose' : 'sheep'))
    const start: Game = { ...position(4, [...CHAIN3, ...BOTTOM3], animals, FOX), gates: [true, true] }
    expect(safeGaps(start)).toEqual([])
    const first = foxMove(start, makeRng(1))
    expect(first.gate).toBe(true)
    expect(CHAIN3).toContain(gapKey(first.gap))
    const after = foxTurn(start)
    expect(after.owners.slice(0, 3)).toEqual([FOX, FOX, FOX])
    expect(after.scores[FOX]).toBe(9)
    expect(after.gates).toEqual([true, false])
    expect(after.turn).toBe(0)
  })

  it('chooseMove routes fox to foxMove', () => {
    const g = play(textbook([false, false]), 'v0,1')
    expect(gapKey(chooseMove(g, 'fox', makeRng(1)).gap)).toBe('h0,2')
  })
})

/** Plays random safe fences until none are left. */
function randomEndgame(seed: number): Game {
  const rng = makeRng(seed)
  let g = emptyGame(5, placeAnimals('large', rng), 0)
  for (;;) {
    const safe = safeGaps(g)
    if (safe.length === 0) return g
    g = build(g, safe[Math.floor(rng() * safe.length)], false).game
  }
}

describe('Fox speed', () => {
  it('solves 20 random 5x5 endgames in under 50 ms each', () => {
    let slowest = 0
    for (let seed = 1; seed <= 20; seed++) {
      const g = randomEndgame(seed)
      const comps = components(g)
      const unowned = g.owners.filter((o) => o === null).length
      expect(comps.reduce((sum, c) => sum + c.pens.length, 0)).toBe(unowned)
      // Each call starts cold (no shared memo). Best of 3 filters out other test files hogging the CPU.
      let ms = Infinity
      for (let run = 0; run < 3; run++) {
        const t0 = performance.now()
        const margin = solveEndgame(comps, [true, true], g.turn, 0)
        ms = Math.min(ms, performance.now() - t0)
        expect(Number.isFinite(margin)).toBe(true)
      }
      slowest = Math.max(slowest, ms)
    }
    expect(slowest).toBeLessThan(50)
  })
})
