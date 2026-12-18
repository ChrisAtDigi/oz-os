import { describe, expect, it } from 'vitest'
import { createGame, queueTurn, tick } from './snake'
import type { Cell, GameEvent, GameState, ModeConfig } from './types'

/** A plain open board with no bonus, the head at (5, 5) moving right. */
function board(over: Partial<ModeConfig> = {}): ModeConfig {
  return {
    width: 12,
    height: 10,
    walls: [],
    wallsDeadly: true,
    startLength: 4,
    startDir: 'right',
    start: { x: 5, y: 5 },
    tick: 0.2,
    pointsPerDot: 1,
    bonus: null,
    ...over,
  }
}

/** A game with the dot tucked away in a corner, out of the snake's path. */
function game(over: Partial<ModeConfig> = {}, seed = 1): GameState {
  const state = createGame(board(over), seed)
  state.food = { x: 0, y: 0 }
  return state
}

function run(state: GameState, ticks = 1): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < ticks; i++) tick(state, events)
  return events
}

const has = (cells: Cell[], c: Cell) => cells.some((s) => s.x === c.x && s.y === c.y)

describe('snake rules', () => {
  it('starts with the body trailing behind the head', () => {
    const s = game()
    expect(s.snake).toEqual([
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 3, y: 5 },
      { x: 2, y: 5 },
    ])
  })

  it('moves one cell per tick', () => {
    const s = game()
    const events = run(s)
    expect(s.snake[0]).toEqual({ x: 6, y: 5 })
    expect(s.snake).toHaveLength(4)
    expect(s.snake[3]).toEqual({ x: 3, y: 5 })
    expect(events).toContainEqual({ type: 'moved' })
    expect(s.ticks).toBe(1)
  })

  it('ignores a reversal', () => {
    const s = game()
    queueTurn(s, 'left')
    expect(s.queue).toEqual([])
    run(s)
    expect(s.snake[0]).toEqual({ x: 6, y: 5 })
    expect(s.over).toBeNull()
  })

  it('two quick turns make an L over two ticks', () => {
    const s = game()
    queueTurn(s, 'up')
    queueTurn(s, 'left')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 4 })
    run(s)
    expect(s.snake[0]).toEqual({ x: 4, y: 4 })
    expect(s.dir).toBe('left')
    expect(s.over).toBeNull()
  })

  it('a third queued turn is ignored', () => {
    const s = game()
    queueTurn(s, 'up')
    queueTurn(s, 'left')
    queueTurn(s, 'down')
    expect(s.queue).toEqual(['up', 'left'])
  })

  it('Up then Down within one tick: Down is ignored', () => {
    const s = game()
    queueTurn(s, 'up')
    queueTurn(s, 'down')
    expect(s.queue).toEqual(['up'])
    run(s, 2)
    expect(s.snake[0]).toEqual({ x: 5, y: 3 })
  })

  it('eating grows by one and the tail stays that tick', () => {
    const s = game()
    s.food = { x: 6, y: 5 }
    const events = run(s)
    expect(s.snake).toHaveLength(5)
    expect(s.snake[4]).toEqual({ x: 2, y: 5 })
    expect(s.score).toBe(1)
    expect(s.dotsEaten).toBe(1)
    expect(events).toContainEqual({ type: 'ate', cell: { x: 6, y: 5 } })
    // The next tick moves the tail again.
    s.food = { x: 0, y: 0 }
    run(s)
    expect(s.snake).toHaveLength(5)
    expect(s.snake[4]).toEqual({ x: 3, y: 5 })
  })

  it('a new dot never lands on the snake', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = createGame(board({ width: 6, height: 4, start: { x: 4, y: 1 } }), seed)
      expect(s.food).not.toBeNull()
      expect(has(s.snake, s.food!)).toBe(false)
      // A long snake filling most of the board, about to eat.
      s.snake = [
        { x: 4, y: 1 }, { x: 3, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 1 },
        { x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 },
      ]
      s.food = { x: 5, y: 1 }
      run(s)
      expect(s.over).toBeNull()
      expect(s.food).not.toBeNull()
      expect(has(s.snake, s.food!)).toBe(false)
    }
  })

  it('hitting the wall ends the game', () => {
    const s = game({ start: { x: 10, y: 5 } })
    run(s)
    expect(s.over).toBeNull()
    const events = run(s)
    expect(s.over).toBe('wall')
    expect(events).toContainEqual({ type: 'died', cause: 'wall', cell: { x: 12, y: 5 } })
    // Nothing moves once it is over.
    const head = { ...s.snake[0] }
    run(s, 3)
    expect(s.snake[0]).toEqual(head)
    expect(s.ticks).toBe(2)
  })

  it('biting the body ends the game', () => {
    const s = game({ startLength: 6 })
    queueTurn(s, 'up')
    queueTurn(s, 'left')
    run(s, 2)
    queueTurn(s, 'down')
    const events = run(s)
    expect(s.over).toBe('self')
    expect(events).toContainEqual({ type: 'died', cause: 'self', cell: { x: 4, y: 5 } })
  })

  it('moving into the leaving tail cell is safe', () => {
    const s = game()
    // A 2 x 2 loop: the head chases the tail round it.
    s.snake = [
      { x: 5, y: 4 },
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 4, y: 4 },
    ]
    s.dir = 'up'
    queueTurn(s, 'left')
    run(s)
    expect(s.over).toBeNull()
    expect(s.snake[0]).toEqual({ x: 4, y: 4 })
  })

  it('moving into the tail cell on a growing tick is not', () => {
    const s = game()
    s.snake = [
      { x: 5, y: 4 },
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 4, y: 4 },
    ]
    s.dir = 'up'
    s.grow = 1
    queueTurn(s, 'left')
    run(s)
    expect(s.over).toBe('self')
  })

  it('a full board ends as won', () => {
    const s = createGame(board({ width: 3, height: 1, startLength: 2, start: { x: 1, y: 0 } }), 7)
    expect(s.food).toEqual({ x: 2, y: 0 })
    const events = run(s)
    expect(s.snake).toHaveLength(3)
    expect(s.over).toBe('won')
    expect(s.food).toBeNull()
    expect(events).toContainEqual({ type: 'won' })
  })

  it('same seed, same game', () => {
    const play = (seed: number) => {
      const s = createGame(board(), seed)
      const foods: (Cell | null)[] = [s.food]
      // Feed it dots placed right in front of it, and record where each new dot lands.
      for (let i = 0; i < 4; i++) {
        s.food = { x: s.snake[0].x + 1, y: 5 }
        run(s)
        foods.push(s.food)
      }
      return { foods, seed: s.seed }
    }
    expect(play(42)).toEqual(play(42))
    expect(play(42)).not.toEqual(play(43))
  })
})
