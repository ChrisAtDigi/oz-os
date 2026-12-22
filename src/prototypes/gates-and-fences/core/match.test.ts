import { describe, expect, it } from 'vitest'
import { fromFences, type Gap } from './board'
import { canUndo, isComputerTurn, newMatch, nextStarter, reduce, type Match } from './match'

const h = (r: number, c: number): Gap => ({ dir: 'h', r, c })
const v = (r: number, c: number): Gap => ({ dir: 'v', r, c })

const fresh = (kind: 'computer' | 'two' = 'computer', starter: 0 | 1 = 0): Match =>
  newMatch({
    mode: kind === 'computer' ? { kind: 'computer', level: 'lamb' } : { kind: 'two' },
    size: 'small',
    seed: 1,
    colours: ['tomato', 'teal'],
    starter,
  })

/** Small board where player 0 can close pens 0 and 2, and the computer pen 8. */
function rigged(): Match {
  const m = fresh()
  const game = fromFences(3, ['h0,0', 'h1,0', 'v0,0', 'h0,2', 'h1,2', 'v0,2', 'h2,2', 'h3,2', 'v2,2'], undefined, 0)
  return { ...m, game, turnStarts: [game] }
}

describe('match', () => {
  it('undo restores a long child turn exactly', () => {
    let m = rigged()
    const before = m.game
    expect(canUndo(m)).toBe(false)
    m = reduce(m, { type: 'build', gap: v(0, 1) })
    m = reduce(m, { type: 'build', gap: v(0, 3) })
    expect(m.game.scores[0]).toBe(2)
    expect(m.lastClosed).toHaveLength(1)
    m = reduce(m, { type: 'toggleGate' })
    expect(m.gateArmed).toBe(true)
    m = reduce(m, { type: 'build', gap: h(2, 1) })
    expect(m.game.gates[0]).toBe(false)
    expect(m.game.turn).toBe(0)
    expect(canUndo(m)).toBe(true)
    m = reduce(m, { type: 'build', gap: h(3, 1) })
    expect(isComputerTurn(m)).toBe(true)
    m = reduce(m, { type: 'computer', move: { gap: v(2, 3), gate: false } })
    expect(m.game.scores[1]).toBe(1)
    expect(isComputerTurn(m)).toBe(true)
    m = reduce(m, { type: 'computer', move: { gap: v(1, 0), gate: false } })
    expect(m.game.turn).toBe(0)
    expect(canUndo(m)).toBe(true)
    m = reduce(m, { type: 'undo' })
    expect(m.game).toEqual(before)
    expect(m.game.gates[0]).toBe(true)
    expect(m.gateArmed).toBe(false)
    expect(m.lastClosed).toEqual([])
    expect(canUndo(m)).toBe(false)
  })

  it('mid-turn undo returns to the start of this turn', () => {
    let m = rigged()
    m = reduce(m, { type: 'build', gap: v(0, 1) })
    m = reduce(m, { type: 'undo' })
    expect(m.game.scores[0]).toBe(0)
    expect(Object.keys(m.game.fences)).toHaveLength(9)
  })

  it('undo is a no-op in two-player mode, on the computer turn and when over', () => {
    let t = fresh('two')
    t = reduce(t, { type: 'build', gap: h(0, 0) })
    expect(canUndo(t)).toBe(false)
    expect(reduce(t, { type: 'undo' })).toBe(t)
    let m = rigged()
    m = reduce(m, { type: 'build', gap: h(3, 1) })
    expect(isComputerTurn(m)).toBe(true)
    expect(reduce(m, { type: 'undo' })).toBe(m)
  })

  it('ignores taps on the computer turn and illegal actions', () => {
    let m = rigged()
    expect(reduce(m, { type: 'computer', move: { gap: h(3, 1), gate: false } })).toBe(m)
    expect(reduce(m, { type: 'build', gap: h(0, 0) })).toBe(m)
    m = reduce(m, { type: 'build', gap: h(3, 1) })
    expect(reduce(m, { type: 'build', gap: h(3, 0) })).toBe(m)
    expect(reduce(m, { type: 'toggleGate' })).toBe(m)
  })

  it('toggleGate twice leaves the gate unspent', () => {
    let m = fresh()
    m = reduce(reduce(m, { type: 'toggleGate' }), { type: 'toggleGate' })
    expect(m.gateArmed).toBe(false)
    expect(m.game.gates[0]).toBe(true)
  })

  it('who starts', () => {
    expect(nextStarter(0)).toBe(1)
    expect(nextStarter(1)).toBe(0)
    expect(fresh('computer', 1).game.turn).toBe(0)
    expect(fresh('two', 1).game.turn).toBe(1)
  })
})
