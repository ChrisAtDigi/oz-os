import { nextRandom } from '../../../game/random'
import { CONFIG } from '../config'
import { distances, generateCave, inStartRoom, layoutSnake, solidGrid } from './cave'
import { markSeen } from './light'
import { createGame, isPuddle } from './snake'
import type { BugKind, Cell, GameEvent, GameState, ModeConfig, WildConfig } from './types'

/**
 * Wild: a dark generated cave, hearts instead of one life, a fading glow fed
 * by glow-bugs, and a sealed crack that opens once enough bugs are eaten. The
 * moving, bumping and biting live in the shared rules (`snake.ts`); this file
 * builds the configuration and the starting state.
 */

const depth = (cave: number) => Math.max(1, Math.floor(cave) || 1)

/** The numbers for one cave, from `CONFIG.wild`. */
export function wildConfig(cave: number): WildConfig {
  const c = CONFIG.wild
  const n = depth(cave)
  const seal = c.seal(n)
  return {
    cave: n,
    hearts: c.hearts,
    glow: { start: c.glow.start, max: c.glow.max, min: c.glow.min, fade: c.glow.fade(n) },
    bodyLight: c.bodyLight,
    crackLight: c.crackLight,
    bugs: {
      small: c.bugs.small(seal),
      big: c.bugs.big,
      smallGlow: c.bugs.smallGlow,
      bigGlow: c.bugs.bigGlow,
      smallPoints: c.bugs.smallPoints,
      bigPoints: c.bugs.bigPoints,
    },
    seal,
    caveBonus: c.caveBonus(n),
    puddles: c.puddles(n),
    crystals: c.crystals(n),
    crystalLight: c.crystalLight,
  }
}

/**
 * A Wild game on a given board (no bugs yet), with the crack at `crack`.
 * The board is the caller's: tests use small open ones, `createWildGame` a cave.
 */
export function startWild(config: ModeConfig, seed: number, crack: Cell, hearts?: number): GameState {
  const wc = config.wild
  if (!wc) throw new Error('startWild needs a Wild configuration')
  const state = createGame(config, seed)
  state.wild = {
    hearts: Math.min(wc.hearts, hearts ?? wc.hearts),
    stopped: false,
    squeezing: false,
    glow: wc.glow.start,
    bugs: [],
    seen: new Uint8Array(config.width * config.height),
    crack: { cell: { ...crack }, open: false },
    eatenHere: 0,
    banked: 0,
    puddles: [],
    crystals: [],
    slowTick: false,
  }
  markSeen(state)
  return state
}

/**
 * Scatter this cave's bugs over free open cells, away from the start where
 * there is room: the big ones, then the small, then a heart-bug when one is due.
 */
export function placeBugs(state: GameState): void {
  const w = state.wild
  const wc = state.config.wild
  if (!w || !wc) return
  const { width, height, walls } = state.config
  const solid = solidGrid(width, height, walls)
  const dist = distances(width, height, solid, state.snake[0])
  const taken = new Uint8Array(width * height)
  for (const c of state.snake) taken[c.y * width + c.x] = 1
  for (const b of w.bugs) taken[b.cell.y * width + b.cell.x] = 1
  taken[w.crack.cell.y * width + w.crack.cell.x] = 1

  const away: number[] = []
  const near: number[] = []
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] < 0 || taken[i]) continue
    if (dist[i] >= CONFIG.wild.bugsAway) away.push(i)
    else near.push(i)
  }
  const pick = (): Cell | null => {
    const pool = away.length > 0 ? away : near
    if (pool.length === 0) return null
    const r = nextRandom(state.seed)
    state.seed = r.seed
    const j = Math.floor(r.value * pool.length)
    const i = pool[j]
    pool[j] = pool[pool.length - 1]
    pool.pop()
    return { x: i % width, y: Math.floor(i / width) }
  }
  const add = (kind: BugKind, n: number) => {
    for (let k = 0; k < n; k++) {
      const cell = pick()
      if (cell) w.bugs.push({ cell, kind })
    }
  }
  add('big', wc.bugs.big)
  add('small', wc.bugs.small)
  if (wc.cave >= CONFIG.wild.heartBugFrom && w.hearts < wc.hearts) add('heart', 1)
}

/** Puddle cells next to each other (one puddle's patch), right, down and diagonal. */
const PATCH: Cell[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
]

/**
 * Lay this cave's puddles (from cave 3) and crystals (from cave 5) on free
 * open floor: never in the start chamber, on or next to the crack, on the
 * snake or a bug. A puddle is a small patch of up to four cells round a 2 x 2
 * block; a crystal grows from rock, on a floor cell beside it, spread apart
 * where there is room so their light covers more of the cave.
 */
export function placeFeatures(state: GameState): void {
  const w = state.wild
  const wc = state.config.wild
  if (!w || !wc || (wc.puddles <= 0 && wc.crystals <= 0)) return
  const { width, height, walls, start } = state.config
  const solid = solidGrid(width, height, walls)
  const taken = new Uint8Array(width * height)
  for (const c of state.snake) taken[c.y * width + c.x] = 1
  for (const b of w.bugs) taken[b.cell.y * width + b.cell.x] = 1
  const crack = w.crack.cell
  const free = (x: number, y: number) =>
    x >= 0 &&
    y >= 0 &&
    x < width &&
    y < height &&
    !solid[y * width + x] &&
    !taken[y * width + x] &&
    Math.max(Math.abs(x - crack.x), Math.abs(y - crack.y)) > 1 &&
    !inStartRoom(start, { x, y })
  const random = () => {
    const r = nextRandom(state.seed)
    state.seed = r.seed
    return r.value
  }
  /** Take a random cell from `pool` (swapped out), or null if it is empty. */
  const take = (pool: number[]): number | null => {
    if (pool.length === 0) return null
    const j = Math.floor(random() * pool.length)
    const i = pool[j]
    pool[j] = pool[pool.length - 1]
    pool.pop()
    return i
  }
  const cellOf = (i: number): Cell => ({ x: i % width, y: Math.floor(i / width) })

  const open: number[] = []
  for (let i = 0; i < solid.length; i++) if (free(i % width, Math.floor(i / width))) open.push(i)

  for (let k = 0; k < wc.puddles; k++) {
    let i = take(open)
    while (i !== null && taken[i]) i = take(open)
    if (i === null) break
    const c = cellOf(i)
    taken[i] = 1
    w.puddles.push(c)
    for (const d of PATCH) {
      const x = c.x + d.x
      const y = c.y + d.y
      if (free(x, y) && random() < CONFIG.wild.puddleWet) {
        taken[y * width + x] = 1
        w.puddles.push({ x, y })
      }
    }
  }

  const besideRock = (c: Cell) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => solid[(c.y + dy) * width + c.x + dx] === 1)
  const pool = open.filter((i) => !taken[i] && besideRock(cellOf(i)))
  for (let k = 0; k < wc.crystals; k++) {
    const spaced = pool.filter((i) => {
      const c = cellOf(i)
      return w.crystals.every((o) => Math.max(Math.abs(o.cell.x - c.x), Math.abs(o.cell.y - c.y)) >= CONFIG.wild.crystalSpacing)
    })
    const i = take(spaced.length > 0 ? spaced : pool)
    if (i === null) break
    const at = pool.indexOf(i)
    if (at >= 0) pool.splice(at, 1)
    w.crystals.push({ cell: cellOf(i), lit: false })
  }
}

/**
 * How the head's last move should be drawn while wading: 'into' a puddle (the
 * next tick is held, so the move is drawn over both), 'held' (the second half
 * of that move), or null for an ordinary move.
 */
export function wadeStep(state: GameState): 'into' | 'held' | null {
  const w = state.wild
  if (!w) return null
  if (w.slowTick) return 'held'
  if (w.stopped || w.squeezing || state.over) return null
  return isPuddle(state, state.snake[0]) ? 'into' : null
}

/** The Wild configuration for a generated cave. */
function caveConfig(cave: number, layout: ReturnType<typeof generateCave>): ModeConfig {
  const wc = wildConfig(cave)
  return {
    width: layout.width,
    height: layout.height,
    walls: layout.walls,
    wallsDeadly: false,
    startLength: CONFIG.wild.startLength,
    startDir: layout.startDir,
    start: layout.start,
    tick: CONFIG.wild.tick(wc.cave),
    pointsPerDot: wc.bugs.smallPoints,
    bonus: null,
    wild: wc,
  }
}

/** A new Wild run in a fresh cave, generated from the seed. The snake waits for the player's first direction. */
export function createWildGame(cave: number, seed: number, hearts?: number): GameState {
  const layout = generateCave(cave, seed)
  const state = startWild(caveConfig(cave, layout), layout.seed, layout.crack, hearts)
  // Waits for the first direction, as on arriving in a deeper cave: the start chamber has little room ahead.
  state.wild!.stopped = true
  placeBugs(state)
  placeFeatures(state)
  return state
}

/**
 * The squeeze: down through the open crack into the next, deeper cave. The
 * snake arrives half as long (rounded up, at least 3), the lost segments
 * banked as points, plus the new cave's bonus. Hearts refill; the glow is
 * at least its starting radius. The new cave comes from the state's seed and
 * the snake is laid out from its start, straight back or coiled. It arrives
 * stopped, waiting for the player's first direction (straight on included).
 */
export function descend(state: GameState, events: GameEvent[]): void {
  const w = state.wild
  const wc = state.config.wild
  if (!w || !wc) return
  const cave = wc.cave + 1
  const layout = generateCave(cave, state.seed)
  const config = caveConfig(cave, layout)
  const length = Math.max(3, Math.ceil(state.snake.length / 2))
  const banked = Math.max(0, state.snake.length - length) * wc.bugs.smallPoints
  const solid = solidGrid(layout.width, layout.height, layout.walls)

  state.config = config
  state.seed = layout.seed
  state.snake = layoutSnake(layout.width, layout.height, solid, layout.start, layout.startDir, length)
  state.dir = layout.startDir
  state.queue.length = 0
  state.grow = 0
  state.score += banked + config.wild!.caveBonus
  state.wild = {
    // every new cave starts with full hearts
    hearts: config.wild!.hearts,
    // Arrives waiting for a direction, so the fade and the burst word never hide a bump.
    stopped: true,
    squeezing: false,
    glow: Math.max(w.glow, config.wild!.glow.start),
    bugs: [],
    seen: new Uint8Array(layout.width * layout.height),
    crack: { cell: { ...layout.crack }, open: false },
    eatenHere: 0,
    banked: w.banked + banked,
    puddles: [],
    crystals: [],
    slowTick: false,
  }
  markSeen(state)
  placeBugs(state)
  placeFeatures(state)
  events.push({ type: 'squeezed', cave, banked })
}
