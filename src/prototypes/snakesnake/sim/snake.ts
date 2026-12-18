import { nextRandom } from '../../../game/random'
import type { Cell, Dir, GameEvent, GameState, ModeConfig } from './types'

/**
 * The snake rules, shared by every mode. Pure and deterministic: all
 * randomness comes from the seed kept in the state, and time is counted in
 * ticks, never read from a clock.
 */

const STEP: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }

/** Turns remembered between ticks: two quick presses make an L. */
const QUEUE_MAX = 2

const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y

function key(c: Cell): number {
  return c.y * 65536 + c.x
}

/** Every cell nothing stands on: not the snake, a wall, the dot or the bonus. */
function freeCells(state: GameState): Cell[] {
  const { width, height, walls } = state.config
  const taken = new Set<number>()
  for (const c of state.snake) taken.add(key(c))
  for (const c of walls) taken.add(key(c))
  if (state.food) taken.add(key(state.food))
  if (state.bonus) taken.add(key(state.bonus.cell))
  const free: Cell[] = []
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (!taken.has(y * 65536 + x)) free.push({ x, y })
  return free
}

/** A random free cell, or null when the board is full. Advances the seed. */
function randomFreeCell(state: GameState): Cell | null {
  const free = freeCells(state)
  if (free.length === 0) return null
  const r = nextRandom(state.seed)
  state.seed = r.seed
  return free[Math.floor(r.value * free.length)]
}

/** What the bonus is worth with `left` ticks to go: less the longer you wait, never below one dot. */
export function bonusValue(config: ModeConfig, left: number): number {
  const bonus = config.bonus
  if (!bonus) return 0
  return Math.max(config.pointsPerDot, Math.ceil((bonus.points * left) / bonus.life))
}

export function createGame(config: ModeConfig, seed: number): GameState {
  const back = STEP[OPPOSITE[config.startDir]]
  const snake: Cell[] = []
  for (let i = 0; i < config.startLength; i++) {
    snake.push({ x: config.start.x + back.x * i, y: config.start.y + back.y * i })
  }
  const state: GameState = {
    config,
    seed: seed >>> 0,
    snake,
    dir: config.startDir,
    queue: [],
    grow: 0,
    food: null,
    bonus: null,
    dotsEaten: 0,
    score: 0,
    ticks: 0,
    over: null,
  }
  state.food = randomFreeCell(state)
  return state
}

/**
 * Ask to turn. Checked against the last turn already asked for (or the way the
 * snake is going), so a turn the same way, a reversal into the neck, or two
 * quick turns that add up to one are ignored, as is any press past two waiting.
 */
export function queueTurn(state: GameState, dir: Dir): void {
  if (state.over || state.queue.length >= QUEUE_MAX) return
  const last = state.queue.length > 0 ? state.queue[state.queue.length - 1] : state.dir
  if (dir === last || dir === OPPOSITE[last]) return
  state.queue.push(dir)
}

function inside(config: ModeConfig, c: Cell): boolean {
  return c.x >= 0 && c.y >= 0 && c.x < config.width && c.y < config.height
}

/** Advance one tick: take a waiting turn, move one cell, eat, grow, and check for the end. */
export function tick(state: GameState, events: GameEvent[]): void {
  if (state.over) return
  const { config } = state
  const turn = state.queue.shift()
  if (turn) state.dir = turn
  const step = STEP[state.dir]
  const head = state.snake[0]
  const next = { x: head.x + step.x, y: head.y + step.y }
  state.ticks++

  if (!inside(config, next) || config.walls.some((w) => same(w, next))) {
    // Wild will bump instead (`wallsDeadly` false); until then every wall is deadly.
    state.over = 'wall'
    events.push({ type: 'died', cause: 'wall', cell: next })
    return
  }

  const eating = state.food !== null && same(state.food, next)
  if (eating) state.grow += 1
  // The tail moves out of its cell this tick unless the snake is growing,
  // so the head may follow straight into it.
  const tailMoves = state.grow === 0
  const body = tailMoves ? state.snake.length - 1 : state.snake.length
  for (let i = 0; i < body; i++) {
    if (same(state.snake[i], next)) {
      state.over = 'self'
      events.push({ type: 'died', cause: 'self', cell: next })
      return
    }
  }

  state.snake.unshift(next)
  if (tailMoves) state.snake.pop()
  else state.grow -= 1
  events.push({ type: 'moved' })

  // The bonus: eaten, or one tick closer to leaving.
  if (state.bonus) {
    if (same(state.bonus.cell, next)) {
      const points = bonusValue(config, state.bonus.left)
      state.score += points
      events.push({ type: 'ateBonus', cell: next, points })
      state.bonus = null
    } else if (--state.bonus.left <= 0) {
      state.bonus = null
      events.push({ type: 'bonusGone' })
    }
  }

  if (eating) {
    state.dotsEaten++
    state.score += config.pointsPerDot
    events.push({ type: 'ate', cell: next })
    state.food = null
    state.food = randomFreeCell(state)
    if (!state.food) {
      state.over = 'won'
      events.push({ type: 'won' })
      return
    }
    const bonus = config.bonus
    if (bonus && !state.bonus && state.dotsEaten % bonus.every === 0) {
      const cell = randomFreeCell(state)
      if (cell) {
        state.bonus = { cell, left: bonus.life }
        events.push({ type: 'bonusAppeared', cell })
      }
    }
  }
}
