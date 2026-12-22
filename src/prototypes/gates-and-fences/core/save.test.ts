import { describe, expect, it } from 'vitest'
import { allGaps, build, gapKey } from './board'
import { newMatch, type Match } from './match'
import { GAME_KEY, RECORD_KEY, addResult, clearMatch, loadMatch, loadRecord, saveMatch } from './save'

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

function midGame(): Match {
  const m = newMatch({ mode: { kind: 'computer', level: 'fox' }, size: 'small', seed: 7, colours: ['violet', 'tomato'], starter: 0 })
  const { game } = build(m.game, { dir: 'h', r: 0, c: 0 }, false)
  return { ...m, game, turnStarts: [m.game], lastClosed: [] }
}

describe('save', () => {
  it('round-trips a mid-game match, computer to move', () => {
    const s = memory()
    const m = midGame()
    expect(m.game.turn).toBe(1)
    saveMatch(m, s)
    expect(JSON.parse(s.data.get(GAME_KEY)!).v).toBe(1)
    expect(loadMatch(s)).toEqual(m)
  })

  it('rejects junk, wrong versions and blocked storage', () => {
    expect(loadMatch(memory({ [GAME_KEY]: '{"v":2}' }))).toBeNull()
    expect(loadMatch(memory({ [GAME_KEY]: 'nope' }))).toBeNull()
    expect(loadMatch(memory())).toBeNull()
    expect(loadMatch(memory({ [GAME_KEY]: JSON.stringify({ v: 1, match: { game: { n: 9 } } }) }))).toBeNull()
    expect(
      loadMatch({
        getItem: () => {
          throw new Error('blocked')
        },
      }),
    ).toBeNull()
  })

  it('rejects a damaged match', () => {
    const load = (edit: (m: any) => void) => {
      const m = JSON.parse(JSON.stringify(midGame()))
      edit(m)
      return loadMatch(memory({ [GAME_KEY]: JSON.stringify({ v: 1, match: m }) }))
    }
    expect(load(() => {})).not.toBeNull()
    expect(load((m) => (m.colours[0] = 'pink'))).toBeNull()
    expect(load((m) => (m.colours[1] = 'toString'))).toBeNull()
    expect(load((m) => (m.game.animals[0] = 'dragon'))).toBeNull()
    expect(
      load((m) => {
        for (const gap of allGaps(m.game.n)) m.game.fences[gapKey(gap)] = { by: 0, gate: false }
      }),
    ).toBeNull()
  })

  it('swallows write and clear failures', () => {
    const boom = () => {
      throw new Error('blocked')
    }
    expect(() => saveMatch(midGame(), { setItem: boom })).not.toThrow()
    expect(() => clearMatch({ removeItem: boom })).not.toThrow()
  })

  it('clears a saved match', () => {
    const s = memory()
    saveMatch(midGame(), s)
    clearMatch(s)
    expect(loadMatch(s)).toBeNull()
  })

  it('counts results per level', () => {
    const s = memory()
    addResult('fox', 'won', s)
    const r = addResult('fox', 'won', s)
    expect(r.fox.won).toBe(2)
    expect(loadRecord(s).fox.won).toBe(2)
    expect(loadRecord(s).lamb).toEqual({ won: 0, lost: 0, tied: 0 })
    expect(JSON.parse(s.data.get(RECORD_KEY)!).v).toBe(1)
  })

  it('reads a junk record as empty', () => {
    expect(loadRecord(memory({ [RECORD_KEY]: 'nope' })).fox.won).toBe(0)
  })
})
