import { describe, expect, it } from 'vitest'
import { classicConfig } from './classic'
import { bonusValue, createGame, tick } from './snake'
import type { GameEvent, GameState } from './types'

function run(state: GameState, ticks = 1): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < ticks; i++) tick(state, events)
  return events
}

/** A Classic game on a board stretched wide, so the snake can run straight for a long while. */
function longRun(level = 1): GameState {
  const s = createGame({ ...classicConfig(level, 'landscape'), width: 80 }, 3)
  s.food = { x: 0, y: 0 }
  return s
}

/** Put a dot right in front of the head and eat it. */
function feed(s: GameState): GameEvent[] {
  s.food = { x: s.snake[0].x + 1, y: s.snake[0].y }
  const events = run(s)
  s.food = { x: 0, y: 0 }
  return events
}

describe('Classic', () => {
  it('level 1 ticks at 0.30s and level 9 at 0.10s', () => {
    expect(classicConfig(1, 'landscape').tick).toBeCloseTo(0.3)
    expect(classicConfig(9, 'landscape').tick).toBeCloseTo(0.1)
    expect(classicConfig(5, 'portrait').tick).toBeLessThan(classicConfig(4, 'portrait').tick)
    expect(classicConfig(9, 'landscape').pointsPerDot).toBeGreaterThan(classicConfig(1, 'landscape').pointsPerDot)
  })

  it('portrait boards are taller than wide', () => {
    const p = classicConfig(1, 'portrait')
    const l = classicConfig(1, 'landscape')
    expect(p.height).toBeGreaterThan(p.width)
    expect(l.width).toBeGreaterThan(l.height)
    expect(l.walls).toEqual([])
    expect(l.wallsDeadly).toBe(true)
  })

  it('the snake starts with 4 segments in the middle, moving right', () => {
    for (const orientation of ['portrait', 'landscape'] as const) {
      const config = classicConfig(1, orientation)
      const s = createGame(config, 1)
      expect(s.snake).toHaveLength(4)
      expect(s.dir).toBe('right')
      expect(s.snake[0].y).toBe(Math.floor(config.height / 2))
      const middle = (s.snake[0].x + s.snake[3].x) / 2
      expect(Math.abs(middle - (config.width - 1) / 2)).toBeLessThanOrEqual(1)
      for (let i = 1; i < 4; i++) expect(s.snake[i]).toEqual({ x: s.snake[0].x - i, y: s.snake[0].y })
    }
  })

  it('a bonus appears after every 5 dots and leaves after its life', () => {
    const s = longRun()
    const life = s.config.bonus!.life
    for (let i = 0; i < 4; i++) {
      feed(s)
      expect(s.bonus).toBeNull()
    }
    const events = feed(s)
    expect(s.bonus).not.toBeNull()
    expect(s.bonus!.left).toBe(life)
    expect(events).toContainEqual({ type: 'bonusAppeared', cell: s.bonus!.cell })
    // Out of the snake's way.
    s.bonus!.cell = { x: 0, y: 1 }
    run(s, life - 1)
    expect(s.bonus).not.toBeNull()
    expect(s.bonus!.left).toBe(1)
    const gone = run(s)
    expect(s.bonus).toBeNull()
    expect(gone).toContainEqual({ type: 'bonusGone' })
    expect(s.over).toBeNull()
  })

  it('the bonus is worth less the longer you wait, never below the level', () => {
    const config = classicConfig(3, 'landscape')
    expect(bonusValue(config, 30)).toBe(15)
    expect(bonusValue(config, 15)).toBe(8)
    expect(bonusValue(config, 1)).toBe(3)
    for (let left = 1; left < 30; left++) {
      expect(bonusValue(config, left)).toBeLessThanOrEqual(bonusValue(config, left + 1))
      expect(bonusValue(config, left)).toBeGreaterThanOrEqual(3)
    }

    // Eaten in the game: worth its value at that moment, and it does not grow the snake.
    const s = longRun(3)
    for (let i = 0; i < 5; i++) feed(s)
    const before = { score: s.score, length: s.snake.length }
    s.bonus!.cell = { x: s.snake[0].x + 11, y: s.snake[0].y }
    run(s, 10)
    const left = s.bonus!.left
    const events = run(s)
    const points = bonusValue(s.config, left)
    expect(events).toContainEqual({ type: 'ateBonus', cell: s.snake[0], points })
    expect(s.score).toBe(before.score + points)
    expect(s.bonus).toBeNull()
    expect(s.snake).toHaveLength(before.length)
  })
})
