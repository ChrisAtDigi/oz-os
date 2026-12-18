import { describe, expect, it } from 'vitest'
import { classicConfig } from './classic'
import { createGame, queueTurn, tick } from './snake'
import { startWild, wildConfig } from './wild'
import type { Cell, GameEvent, GameState, ModeConfig } from './types'

/** A small open Wild board, the head at (5, 5) moving right, the crack tucked in a corner. */
function board(over: Partial<ModeConfig> = {}): ModeConfig {
  return {
    width: 12,
    height: 10,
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

function game(over: Partial<ModeConfig> = {}, hearts?: number): GameState {
  return startWild(board(over), 1, { x: 0, y: 9 }, hearts)
}

function run(state: GameState, ticks = 1): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < ticks; i++) tick(state, events)
  return events
}

const bug = (cell: Cell, kind: 'small' | 'big' | 'heart' = 'small') => ({ cell, kind })

describe('Wild rules', () => {
  it('starts with no dot, full hearts and nothing eaten', () => {
    const s = game()
    expect(s.food).toBeNull()
    expect(s.wild!.hearts).toBe(3)
    expect(s.wild!.stopped).toBe(false)
    expect(s.wild!.eatenHere).toBe(0)
    expect(s.wild!.crack.open).toBe(false)
  })

  it('bumping a wall stops the snake and costs one heart', () => {
    const s = game({ walls: [{ x: 6, y: 5 }] })
    const events = run(s)
    expect(s.over).toBeNull()
    expect(s.wild!.stopped).toBe(true)
    expect(s.wild!.hearts).toBe(2)
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
    expect(events).toContainEqual({ type: 'bumped', cell: { x: 6, y: 5 } })
    // Stopped: further ticks without a turn do nothing and cost nothing.
    run(s, 5)
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
    expect(s.wild!.hearts).toBe(2)
  })

  it('the edge of the cave bumps like a wall', () => {
    const s = game({ start: { x: 11, y: 5 } })
    const events = run(s)
    expect(s.wild!.stopped).toBe(true)
    expect(events).toContainEqual({ type: 'bumped', cell: { x: 12, y: 5 } })
  })

  it('a turn back into the wall while stopped does nothing', () => {
    const s = game({ walls: [{ x: 6, y: 5 }, { x: 5, y: 4 }] })
    run(s)
    // The same way again is not even queued.
    queueTurn(s, 'right')
    expect(s.queue).toEqual([])
    // A turn into another wall is dropped at the tick, free.
    queueTurn(s, 'up')
    const events = run(s)
    expect(events).toEqual([])
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
    expect(s.wild!.hearts).toBe(2)
    expect(s.wild!.stopped).toBe(true)
    expect(s.queue).toEqual([])
  })

  it('a turn into open space moves on', () => {
    const s = game({ walls: [{ x: 6, y: 5 }] })
    run(s)
    queueTurn(s, 'down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 6 })
    expect(s.wild!.stopped).toBe(false)
    expect(s.dir).toBe('down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 7 })
    expect(s.wild!.hearts).toBe(2)
  })

  it('queued turns are cleared by a bump', () => {
    const s = game({ walls: [{ x: 5, y: 4 }] })
    queueTurn(s, 'up')
    queueTurn(s, 'left')
    const events = run(s)
    expect(events).toContainEqual({ type: 'bumped', cell: { x: 5, y: 4 } })
    expect(s.queue).toEqual([])
    expect(s.wild!.hearts).toBe(2)
    // The way it last moved is kept, so Down (not a reversal of that) is allowed.
    expect(s.dir).toBe('right')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
    queueTurn(s, 'down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 6 })
    expect(s.wild!.hearts).toBe(2)
  })

  it('biting the body costs a heart and drops the tail', () => {
    const s = game()
    s.snake = [
      { x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 },
      { x: 4, y: 6 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 3, y: 4 },
    ]
    s.dir = 'left'
    const events = run(s)
    expect(s.over).toBeNull()
    expect(s.wild!.hearts).toBe(2)
    expect(events).toContainEqual({ type: 'bit', cell: { x: 4, y: 5 }, lost: 3 })
    expect(s.snake).toEqual([
      { x: 4, y: 5 }, { x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 },
    ])
    expect(s.wild!.stopped).toBe(false)
  })

  it('a bite never leaves fewer than 3 segments', () => {
    const s = game()
    s.snake = [{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 4, y: 3 }]
    s.dir = 'up'
    queueTurn(s, 'left')
    run(s)
    expect(s.wild!.hearts).toBe(2)
    expect(s.snake).toEqual([{ x: 4, y: 4 }, { x: 5, y: 4 }, { x: 5, y: 5 }])

    // Shortest case: a 4-long loop on a growing tick bites its own tail.
    const t = game()
    t.snake = [{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 4 }]
    t.dir = 'up'
    t.grow = 1
    queueTurn(t, 'left')
    run(t)
    expect(t.wild!.hearts).toBe(2)
    expect(t.snake.length).toBeGreaterThanOrEqual(3)
    expect(t.snake[0]).toEqual({ x: 4, y: 4 })
  })

  it('losing the last heart ends the run', () => {
    const s = game({ walls: [{ x: 6, y: 5 }] }, 1)
    const events = run(s)
    expect(s.wild!.hearts).toBe(0)
    expect(s.over).toBe('hearts')
    expect(events).toContainEqual({ type: 'bumped', cell: { x: 6, y: 5 } })
    queueTurn(s, 'down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
  })

  it('a heart-bug restores a heart, never above 3', () => {
    const s = game({}, 2)
    s.wild!.bugs = [bug({ x: 6, y: 5 }, 'heart'), bug({ x: 7, y: 5 }, 'heart')]
    const events = run(s)
    expect(s.wild!.hearts).toBe(3)
    expect(events).toContainEqual({ type: 'bug', cell: { x: 6, y: 5 }, kind: 'heart' })
    run(s)
    expect(s.wild!.hearts).toBe(3)
    expect(s.wild!.eatenHere).toBe(2)
    expect(s.wild!.bugs).toEqual([])
  })

  it('the crack opens after `seal` bugs', () => {
    const s = game()
    const seal = s.config.wild!.seal
    expect(seal).toBe(5)
    s.wild!.bugs = [6, 7, 8, 9, 10].map((x) => bug({ x, y: 5 }))
    const before = run(s, 4)
    expect(s.wild!.crack.open).toBe(false)
    expect(before.some((e) => e.type === 'crackOpened')).toBe(false)
    const events = run(s)
    expect(s.wild!.crack.open).toBe(true)
    expect(events).toContainEqual({ type: 'crackOpened', cell: { x: 0, y: 9 } })
    expect(s.wild!.eatenHere).toBe(5)
    expect(s.score).toBe(5)
    // Each bug grows the snake by one.
    run(s)
    expect(s.snake).toHaveLength(9)
  })

  it('Classic still dies on a wall', () => {
    const s = createGame(classicConfig(1, 'landscape'), 1)
    s.food = { x: 0, y: 0 }
    expect(s.wild).toBeUndefined()
    const events = run(s, 20)
    expect(s.over).toBe('wall')
    expect(events.some((e) => e.type === 'died')).toBe(true)
    expect(events.some((e) => e.type === 'bumped')).toBe(false)
  })
})
