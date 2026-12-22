import { describe, expect, it } from 'vitest'
import { ANIMAL_POINTS, type AnimalKind } from '../config'
import { allGaps, build, emptyGame, fromFences, gapKey, isOver, openGaps, pensOf, sides, winner } from './board'

const sheep = (n: number): AnimalKind[] => Array.from({ length: n * n }, () => 'sheep')
// Three sides of pen 0 on a 4x4 board; the fourth is h1,0.
const threeSides = ['h0,0', 'v0,0', 'v0,1']

describe('board geometry', () => {
  it('counts every gap', () => {
    expect(allGaps(4)).toHaveLength(40)
    expect(allGaps(3)).toHaveLength(24)
  })

  it('finds the pens beside a gap', () => {
    expect(pensOf(4, { dir: 'h', r: 0, c: 2 })).toEqual([2])
    expect(pensOf(4, { dir: 'v', r: 1, c: 2 })).toEqual([5, 6])
  })

  it('counts the sides of a pen and lists open gaps', () => {
    const g = fromFences(4, threeSides)
    expect(sides(g, 0)).toBe(3)
    expect(openGaps(g)).toHaveLength(37)
    expect(openGaps(g).map(gapKey)).toContain('h1,0')
  })
})

describe('build', () => {
  it('passes the turn when nothing closes', () => {
    const { game, closed } = build(emptyGame(4, sheep(4), 0), { dir: 'h', r: 0, c: 0 }, false)
    expect(closed).toEqual([])
    expect(game.turn).toBe(1)
  })

  it('claims a closed pen, scores it and keeps the turn', () => {
    const animals = sheep(4)
    animals[0] = 'cow'
    const { game, closed } = build(fromFences(4, threeSides, animals, 0), { dir: 'h', r: 1, c: 0 }, false)
    expect(closed).toEqual([0])
    expect(game.owners[0]).toBe(0)
    expect(game.scores).toEqual([ANIMAL_POINTS.cow, 0])
    expect(game.turn).toBe(0)
  })

  it('claims both pens when one fence closes two', () => {
    const animals = sheep(4)
    animals[0] = 'cow'
    animals[1] = 'goose'
    const keys = ['h0,0', 'v0,0', 'h1,0', 'h0,1', 'v0,2', 'h1,1'] // the shared v0,1 closes both
    const { game, closed } = build(fromFences(4, keys, animals, 1), { dir: 'v', r: 0, c: 1 }, false)
    expect(closed.sort()).toEqual([0, 1])
    expect(game.scores).toEqual([0, ANIMAL_POINTS.cow + ANIMAL_POINTS.goose])
    expect(game.turn).toBe(1)
  })

  it('a gate that closes nothing keeps the turn and spends the gate', () => {
    const { game, closed } = build(emptyGame(4, sheep(4), 0), { dir: 'h', r: 2, c: 2 }, true)
    expect(closed).toEqual([])
    expect(game.turn).toBe(0)
    expect(game.gates).toEqual([false, true])
    expect(game.fences['h2,2']).toEqual({ by: 0, gate: true })
  })

  it('a gate that closes a pen claims it and keeps the turn', () => {
    const { game, closed } = build(fromFences(4, threeSides, sheep(4), 0), { dir: 'h', r: 1, c: 0 }, true)
    expect(closed).toEqual([0])
    expect(game.owners[0]).toBe(0)
    expect(game.turn).toBe(0)
    expect(game.gates[0]).toBe(false)
  })

  it('rejects a taken gap and a spent gate', () => {
    const g = fromFences(4, threeSides)
    expect(() => build(g, { dir: 'h', r: 0, c: 0 }, false)).toThrow('gap taken')
    const spent = build(emptyGame(4, sheep(4), 0), { dir: 'h', r: 2, c: 2 }, true).game
    expect(() => build(spent, { dir: 'h', r: 3, c: 3 }, true)).toThrow('no gate')
  })

  it('does not mutate its input', () => {
    const g = fromFences(4, threeSides, sheep(4), 0)
    const before = structuredClone(g)
    build(g, { dir: 'h', r: 1, c: 0 }, true)
    expect(g).toEqual(before)
  })
})

describe('ending the game', () => {
  it('is over once every gap is built, with scores summing to all animal points', () => {
    const animals = sheep(4)
    animals[0] = 'goose'
    animals[5] = 'cow'
    let g = emptyGame(4, animals, 0)
    expect(isOver(g)).toBe(false)
    for (const gap of allGaps(4)) g = build(g, gap, false).game
    expect(isOver(g)).toBe(true)
    const total = animals.reduce((s, a) => s + ANIMAL_POINTS[a], 0)
    expect(g.scores[0] + g.scores[1]).toBe(total)
    expect(g.owners.every((o) => o !== null)).toBe(true)
  })

  it('reports the winner or a tie', () => {
    const g = emptyGame(3, sheep(3), 0)
    expect(winner({ ...g, scores: [3, 2] })).toBe(0)
    expect(winner({ ...g, scores: [2, 5] })).toBe(1)
    expect(winner({ ...g, scores: [4, 4] })).toBe('tie')
  })
})
