import { describe, expect, it } from 'vitest'
import { advanceGlow, litCells } from './light'
import { queueTurn, tick } from './snake'
import { startWild, wildConfig } from './wild'
import type { GameEvent, GameState, ModeConfig } from './types'

function board(over: Partial<ModeConfig> = {}): ModeConfig {
  return {
    width: 20,
    height: 12,
    walls: [],
    wallsDeadly: false,
    startLength: 4,
    startDir: 'right',
    start: { x: 5, y: 5 },
    tick: 0.16,
    pointsPerDot: 1,
    bonus: null,
    wild: wildConfig(1),
    ...over,
  }
}

function game(over: Partial<ModeConfig> = {}): GameState {
  return startWild(board(over), 1, { x: 0, y: 11 })
}

function run(state: GameState, ticks = 1): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < ticks; i++) tick(state, events)
  return events
}

const at = (s: GameState, x: number, y: number) => litCells(s)[y * s.config.width + x]

describe('Wild light', () => {
  it('the glow fades with time, also while stopped', () => {
    const s = game({ walls: [{ x: 6, y: 5 }] })
    const w = s.config.wild!
    expect(s.wild!.glow).toBe(w.glow.start)
    advanceGlow(s, 10)
    expect(s.wild!.glow).toBeCloseTo(w.glow.start - 10 * w.glow.fade)
    run(s)
    expect(s.wild!.stopped).toBe(true)
    const before = s.wild!.glow
    advanceGlow(s, 5)
    expect(s.wild!.glow).toBeCloseTo(before - 5 * w.glow.fade)
    // Time never runs backwards.
    advanceGlow(s, -100)
    expect(s.wild!.glow).toBeCloseTo(before - 5 * w.glow.fade)
  })

  it('the glow never drops below min at cave 20', () => {
    const s = game({ wild: wildConfig(20) })
    const w = s.config.wild!
    expect(w.glow.min).toBeGreaterThanOrEqual(1)
    for (let i = 0; i < 100; i++) advanceGlow(s, 60)
    expect(s.wild!.glow).toBe(w.glow.min)
    expect(s.wild!.glow).toBeGreaterThan(0)
    advanceGlow(s, Number.POSITIVE_INFINITY)
    expect(s.wild!.glow).toBe(w.glow.min)
    // Nearly blind, never fully dark: the head and its neighbours stay lit.
    expect(at(s, 5, 5)).toBe(1)
    expect(at(s, 6, 5)).toBe(1)
    expect(at(s, 5, 4)).toBe(1)
  })

  it('eating a big bug brightens up to max', () => {
    const s = game()
    const w = s.config.wild!
    s.wild!.glow = w.glow.max - 1
    s.wild!.bugs = [{ cell: { x: 6, y: 5 }, kind: 'big' }, { cell: { x: 7, y: 5 }, kind: 'small' }]
    run(s)
    expect(s.wild!.glow).toBe(w.glow.max)
    expect(s.score).toBe(w.bugs.bigPoints)
    s.wild!.glow = 2
    run(s)
    expect(s.wild!.glow).toBeCloseTo(2 + w.bugs.smallGlow)
  })

  it('body segments light around themselves', () => {
    const s = game({ startLength: 10, start: { x: 14, y: 5 } })
    s.wild!.glow = s.config.wild!.glow.min
    // The tail is at (5, 5), far from the head's glow.
    expect(s.snake[9]).toEqual({ x: 5, y: 5 })
    expect(at(s, 5, 6)).toBe(1)
    expect(at(s, 4, 5)).toBe(1)
    expect(at(s, 7, 4)).toBe(1)
    // Two cells from the body is dark.
    expect(at(s, 3, 5)).toBe(0)
    expect(at(s, 8, 8)).toBe(0)
  })

  it('seen cells stay seen after the light moves on', () => {
    const s = game()
    const i = 5 * s.config.width + 1
    expect(at(s, 1, 5)).toBe(1)
    expect(s.wild!.seen[i]).toBe(1)
    expect(s.wild!.seen[11 * s.config.width + 19]).toBe(0)
    run(s, 4)
    queueTurn(s, 'down')
    run(s, 2)
    expect(at(s, 1, 5)).toBe(0)
    expect(s.wild!.seen[i]).toBe(1)
    // Newly lit ground is marked as seen too.
    expect(s.wild!.seen[8 * s.config.width + 9]).toBe(1)
  })

  it('the open crack lights itself from anywhere', () => {
    const s = game()
    expect(at(s, 0, 11)).toBe(0)
    s.wild!.crack.open = true
    expect(at(s, 0, 11)).toBe(1)
  })

  it('a lit crystal lights the cells around it', () => {
    const s = game()
    s.wild!.glow = s.config.wild!.glow.min
    s.wild!.crystals = [{ cell: { x: 12, y: 4 }, lit: false }]
    // Two cells above the crystal: far from the head's glow and the body's light.
    expect(at(s, 12, 2)).toBe(0)
    // Brushed as the head passes (11, 5), then left behind.
    run(s, 9)
    expect(s.snake[0]).toEqual({ x: 14, y: 5 })
    expect(s.wild!.crystals[0].lit).toBe(true)
    expect(at(s, 12, 2)).toBe(1)
    expect(s.wild!.seen[2 * s.config.width + 12]).toBe(1)
    run(s, 4)
    expect(at(s, 12, 2)).toBe(1)
  })
})
