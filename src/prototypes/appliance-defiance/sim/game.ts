import { CONFIG } from '../config'
import { moveEnemies } from './enemies'
import { dash, fire, moveDarts, moveSarge, steerPlayer } from './player'
import { moveHoles, spawnHole } from './holes'
import { moveProjectiles } from './projectiles'
import { advanceStage, moveCrates, rollRoad, spawnCrate, spawnEnemy } from './stages'
import type { GameEvent, GameState, Input } from './types'

export { buddyLane, fireInterval } from './player'

/** A fresh game: Sarge in the middle lane, full health, no upgrades, an empty road. */
export function createGame(seed: number): GameState {
  const middle = Math.floor(CONFIG.lanes / 2)
  return {
    seed: seed >>> 0,
    time: 0,
    nextId: 1,
    spawnTimer: 1,
    crateTimer: CONFIG.crateFirst,
    score: 0,
    stage: 1,
    stageTime: 0,
    soloLeft: 0,
    over: false,
    player: {
      lane: middle,
      fromLane: middle,
      slide: 1,
      queued: 0,
      fireCooldown: 0,
      health: CONFIG.health.max,
      upgrades: [],
      safe: 0,
      buddyTime: 0,
      buddyCooldown: 0,
      move: 'run',
      moveTime: 0,
      dashCooldown: 0,
      dashTime: 0,
      moveAge: Infinity,
    },
    enemies: [],
    crates: [],
    darts: [],
    projectiles: [],
    holes: [],
    holeTimer: CONFIG.holes.every[0],
    scroll: CONFIG.scrollSpeed,
    road: 0,
  }
}

/**
 * Advance the game by one fixed step (`CONFIG.step` seconds). Changes `state`
 * in place and appends what happened to `events`. Does nothing once the game
 * is over.
 */
export function step(state: GameState, input: Input, events: GameEvent[]): void {
  if (state.over) return
  const p = state.player
  // The safe period is counted down first, so a hit taken this step keeps its full length.
  p.safe = Math.max(0, p.safe - CONFIG.step)
  rollRoad(state)
  // A dash, when one is asked for and can happen, takes the place of this step's steer.
  if (!dash(state, input.dash ?? 0, events, input.double)) steerPlayer(state, input.steer)
  moveSarge(state, input, events)
  fire(state, events)
  moveDarts(state, events)
  moveEnemies(state, events)
  moveProjectiles(state, events)
  moveHoles(state, events)
  moveCrates(state)
  if (!state.over) {
    advanceStage(state, events)
    spawnEnemy(state)
    spawnCrate(state)
    spawnHole(state)
  }
  state.time += CONFIG.step
}
