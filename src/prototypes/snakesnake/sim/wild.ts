import { nextRandom } from '../../../game/random'
import { CONFIG } from '../config'
import { distances, generateCave, layoutSnake, solidGrid } from './cave'
import { markSeen } from './light'
import { createGame } from './snake'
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

/** A new Wild run in a fresh cave, generated from the seed. */
export function createWildGame(cave: number, seed: number, hearts?: number): GameState {
  const layout = generateCave(cave, seed)
  const state = startWild(caveConfig(cave, layout), layout.seed, layout.crack, hearts)
  placeBugs(state)
  return state
}

/**
 * The squeeze: down through the open crack into the next, deeper cave. The
 * snake arrives half as long (rounded up, at least 3), the lost segments
 * banked as points, plus the new cave's bonus. Hearts carry over; the glow is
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
    hearts: w.hearts,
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
  events.push({ type: 'squeezed', cave, banked })
}
