import { nextRandom } from '../../../game/random'
import { markSeen } from './light'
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
  // Wild has bugs (placed by wild.ts) instead of a dot.
  state.food = config.wild ? null : randomFreeCell(state)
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
  if (dir === OPPOSITE[last]) return
  if (dir === last) {
    // Stopped in Wild (arriving in a new cave), straight on sets the snake off if the way is open.
    const head = state.snake[0]
    const ahead = { x: head.x + STEP[dir].x, y: head.y + STEP[dir].y }
    const waiting = state.wild?.stopped === true && state.queue.length === 0
    if (!waiting || blocked(state.config, ahead)) return
  }
  state.queue.push(dir)
}

function inside(config: ModeConfig, c: Cell): boolean {
  return c.x >= 0 && c.y >= 0 && c.x < config.width && c.y < config.height
}

function blocked(config: ModeConfig, c: Cell): boolean {
  return !inside(config, c) || config.walls.some((w) => same(w, c))
}

/** Wild: lose a heart; true when that was the last one and the run is over. */
function loseHeart(state: GameState): boolean {
  const wild = state.wild!
  wild.hearts = Math.max(0, wild.hearts - 1)
  if (wild.hearts > 0) return false
  state.over = 'hearts'
  return true
}

/** Wild: whether `c` is in a puddle. */
export function isPuddle(state: GameState, c: Cell): boolean {
  const puddles = state.wild?.puddles
  return puddles !== undefined && puddles.some((p) => same(p, c))
}

/** Wild: light every crystal the head is next to (diagonals too), for good. */
function brushCrystals(state: GameState, events: GameEvent[]): void {
  const head = state.snake[0]
  for (const crystal of state.wild!.crystals) {
    if (crystal.lit || Math.max(Math.abs(crystal.cell.x - head.x), Math.abs(crystal.cell.y - head.y)) > 1) continue
    crystal.lit = true
    events.push({ type: 'crystalLit', cell: { ...crystal.cell } })
  }
}

/** Wild: eat the bug at `index` (its growth is already counted); open the crack once enough are eaten. */
function eatBug(state: GameState, index: number, events: GameEvent[]): void {
  const wild = state.wild!
  const wc = state.config.wild!
  const { cell, kind } = wild.bugs[index]
  wild.bugs.splice(index, 1)
  const big = kind === 'big'
  wild.glow = Math.min(wc.glow.max, wild.glow + (big ? wc.bugs.bigGlow : wc.bugs.smallGlow))
  state.score += big ? wc.bugs.bigPoints : wc.bugs.smallPoints
  if (kind === 'heart') wild.hearts = Math.min(wc.hearts, wild.hearts + 1)
  wild.eatenHere += 1
  events.push({ type: 'bug', cell: { ...cell }, kind })
  if (!wild.crack.open && wild.eatenHere >= wc.seal) {
    wild.crack.open = true
    events.push({ type: 'crackOpened', cell: { ...wild.crack.cell } })
  }
}

/** Advance one tick: take a waiting turn, move one cell, eat, grow, and check for the end. */
export function tick(state: GameState, events: GameEvent[]): void {
  if (state.over) return
  const { config } = state
  const wild = state.wild
  const head = state.snake[0]

  // In the crack: held there, turns and all, until the squeeze takes it down (`descend`).
  if (wild?.squeezing) {
    state.queue.length = 0
    return
  }

  // Wading: while the head is in a puddle the snake moves only every other
  // tick. The held tick keeps any waiting turn for the move after it.
  if (wild && !wild.stopped) {
    if (isPuddle(state, head)) {
      wild.slowTick = !wild.slowTick
      if (wild.slowTick) {
        state.ticks++
        return
      }
    } else wild.slowTick = false
  }

  const turn = state.queue.shift()
  if (wild?.stopped) {
    // Stopped after a bump: only a turn into open ground moves on. A turn
    // into rock is dropped, free; with no turn waiting, nothing happens.
    if (!turn || blocked(config, { x: head.x + STEP[turn].x, y: head.y + STEP[turn].y })) {
      state.ticks++
      return
    }
    wild.stopped = false
  }

  const moved = state.dir
  if (turn) state.dir = turn
  const step = STEP[state.dir]
  const next = { x: head.x + step.x, y: head.y + step.y }
  state.ticks++

  if (blocked(config, next)) {
    if (!config.wallsDeadly && wild) {
      // A bump: stop, lose a heart, forget waiting turns. `dir` stays the way
      // the snake last moved, so turning back the way it came is still a reversal.
      state.dir = moved
      state.queue.length = 0
      wild.stopped = true
      events.push({ type: 'bumped', cell: next })
      loseHeart(state)
      return
    }
    state.over = 'wall'
    events.push({ type: 'died', cause: 'wall', cell: next })
    return
  }

  const eating = state.food !== null && same(state.food, next)
  if (eating) state.grow += 1
  const bugAt = wild ? wild.bugs.findIndex((b) => same(b.cell, next)) : -1
  if (bugAt >= 0) state.grow += 1
  // The tail moves out of its cell this tick unless the snake is growing,
  // so the head may follow straight into it.
  const tailMoves = state.grow === 0
  const body = tailMoves ? state.snake.length - 1 : state.snake.length
  for (let i = 0; i < body; i++) {
    if (same(state.snake[i], next)) {
      if (wild) {
        // A bite: lose a heart and the tail from the bitten segment on, keeping
        // at least 3 segments; then move on into the freed cell.
        if (loseHeart(state)) {
          events.push({ type: 'bit', cell: next, lost: 0 })
          return
        }
        const keep = Math.max(i, 3)
        const lost = state.snake.length - keep
        state.snake.length = keep
        events.push({ type: 'bit', cell: next, lost })
        if (keep > i) {
          // Too short to drop the bitten segment (cannot happen on a grid): stay put.
          state.dir = moved
          state.queue.length = 0
          wild.stopped = true
          return
        }
        break
      }
      state.over = 'self'
      events.push({ type: 'died', cause: 'self', cell: next })
      return
    }
  }

  state.snake.unshift(next)
  if (tailMoves) state.snake.pop()
  else state.grow -= 1
  events.push({ type: 'moved' })

  if (wild) {
    if (bugAt >= 0) eatBug(state, bugAt, events)
    brushCrystals(state, events)
    markSeen(state)
    // Into the open crack: the squeeze begins. A sealed crack is just floor.
    if (wild.crack.open && same(wild.crack.cell, next)) {
      wild.squeezing = true
      state.queue.length = 0
      events.push({ type: 'squeezing', cell: { ...next } })
    }
    return
  }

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
