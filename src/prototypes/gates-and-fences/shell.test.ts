import { describe, expect, it } from 'vitest'
import { INPUT_LOCK_MAX_MS } from './config'
import { gapKey } from './core/board'
import { newMatch, type Match } from './core/match'
import { computerMayMove, homePost, idleSpot, lockMs, moveFocus, resultFor, walksHome } from './shell'

const clear = { computerTurn: true, paused: false, visible: true, pageHidden: false, locked: false }

function finished(mode: Match['mode'], scores: [number, number]): Match {
  const m = newMatch({ mode, size: 'small', seed: 1, colours: ['tomato', 'teal'], starter: 0 })
  return { ...m, game: { ...m.game, owners: m.game.owners.map(() => 0), scores } }
}

describe('computerMayMove', () => {
  it('is true only on the computer turn with nothing in the way', () => {
    expect(computerMayMove(clear)).toBe(true)
    expect(computerMayMove({ ...clear, computerTurn: false })).toBe(false)
  })

  it.each([
    ['paused', { paused: true }],
    ['hidden window', { visible: false }],
    ['hidden page', { pageHidden: true }],
    ['input lock', { locked: true }],
  ])('is false when blocked by %s', (_, block) => {
    expect(computerMayMove({ ...clear, ...block })).toBe(false)
  })
})

describe('lockMs', () => {
  it('never locks input for longer than the cap', () => {
    expect(lockMs(450, false)).toBeLessThanOrEqual(INPUT_LOCK_MAX_MS)
    expect(lockMs(450, false)).toBeGreaterThan(450)
  })

  it('is one short fade when motion is reduced', () => {
    expect(lockMs(450, true)).toBeLessThan(lockMs(450, false))
  })
})

describe('resultFor', () => {
  it('reads a finished computer match from the child’s side', () => {
    expect(resultFor(finished({ kind: 'computer', level: 'lamb' }, [5, 4]))).toBe('won')
    expect(resultFor(finished({ kind: 'computer', level: 'fox' }, [3, 9]))).toBe('lost')
    expect(resultFor(finished({ kind: 'computer', level: 'sheepdog' }, [6, 6]))).toBe('tied')
  })

  it('is null for two players or an unfinished game', () => {
    expect(resultFor(finished({ kind: 'two' }, [5, 4]))).toBeNull()
    const m = newMatch({ mode: { kind: 'computer', level: 'lamb' }, size: 'small', seed: 1, colours: ['tomato', 'teal'], starter: 0 })
    expect(resultFor(m)).toBeNull()
  })
})

describe('moveFocus', () => {
  it('starts on the first gap', () => {
    expect(gapKey(moveFocus(3, null, 'ArrowRight')!)).toBe('h0,0')
  })

  it('moves to the nearest gap in the arrow’s direction', () => {
    expect(gapKey(moveFocus(3, { dir: 'h', r: 0, c: 0 }, 'ArrowRight')!)).toBe('h0,1')
    expect(gapKey(moveFocus(3, { dir: 'h', r: 0, c: 0 }, 'ArrowDown')!)).toBe('h1,0')
    expect(gapKey(moveFocus(3, { dir: 'h', r: 1, c: 1 }, 'ArrowUp')!)).toBe('h0,1')
  })

  it('stays put at the edge', () => {
    expect(gapKey(moveFocus(3, { dir: 'v', r: 0, c: 0 }, 'ArrowLeft')!)).toBe('v0,0')
  })
})

describe('idleSpot', () => {
  const l = { cell: 80, x0: 50, y0: 80 }
  it('puts Pip off the bottom-left corner and Moss off the top-right', () => {
    const pip = idleSpot(0, 3, l, { w: 400, h: 400 })
    const moss = idleSpot(1, 3, l, { w: 400, h: 400 })
    expect(pip.x).toBeLessThan(l.x0)
    expect(pip.y).toBeGreaterThan(l.y0 + 3 * l.cell - 1)
    expect(moss.x).toBeGreaterThan(l.x0 + 3 * l.cell)
    expect(moss.y).toBeLessThan(l.y0 + 1)
  })

  it('stays inside the box', () => {
    const tight = { cell: 100, x0: 0, y0: 0 }
    const pip = idleSpot(0, 3, tight, { w: 300, h: 300 })
    expect(pip.x).toBeGreaterThanOrEqual(0)
    expect(pip.y).toBeLessThanOrEqual(300)
  })
})

describe('homePost', () => {
  it('is Pip’s bottom-left corner and Moss’s top-right corner', () => {
    expect(homePost(0, 4)).toEqual({ r: 4, c: 0 })
    expect(homePost(1, 4)).toEqual({ r: 0, c: 4 })
  })
})

describe('walksHome', () => {
  it('sends the builder home when the turn passes', () => {
    expect(walksHome(0, 1, false)).toBe(true)
    expect(walksHome(1, 0, false)).toBe(true)
  })

  it('keeps the builder on the board while they build again (a pen closed, or a gate)', () => {
    expect(walksHome(0, 0, false)).toBe(false)
    expect(walksHome(1, 1, false)).toBe(false)
  })

  it('sends the builder home when the game ends, even on their own turn', () => {
    expect(walksHome(0, 0, true)).toBe(true)
  })
})
