import { nextRandom } from '../../../game/random'
import { CONFIG } from '../config'
import type { Enemy, GameEvent, GameState, Input, Steer } from './types'

/** A fresh game: Sarge in the middle lane, full hearts, an empty road. */
export function createGame(seed: number): GameState {
  const middle = Math.floor(CONFIG.lanes / 2)
  return {
    seed: seed >>> 0,
    time: 0,
    nextId: 1,
    spawnTimer: 1,
    score: 0,
    over: false,
    player: {
      lane: middle,
      fromLane: middle,
      slide: 1,
      queued: 0,
      fireCooldown: 0,
      hearts: CONFIG.hearts,
      safe: 0,
    },
    enemies: [],
    darts: [],
  }
}

/** Seconds between toasters at `time`: starts slow, speeds up, then holds. */
function spawnInterval(time: number): number {
  const t = Math.min(1, time / CONFIG.spawnRampTime)
  return CONFIG.spawnIntervalStart + (CONFIG.spawnIntervalEnd - CONFIG.spawnIntervalStart) * t
}

function startMove(state: GameState, steer: Steer): void {
  const p = state.player
  const target = p.lane + steer
  if (steer === 0 || target < 0 || target >= CONFIG.lanes) return
  p.fromLane = p.lane
  p.lane = target
  p.slide = 0
}

function steerPlayer(state: GameState, steer: Steer): void {
  const p = state.player
  if (p.slide < 1) {
    if (steer !== 0) p.queued = steer
    p.slide = Math.min(1, p.slide + CONFIG.step / CONFIG.slideTime)
    if (p.slide === 1 && p.queued !== 0) {
      const queued = p.queued
      p.queued = 0
      startMove(state, queued)
    }
    return
  }
  startMove(state, steer)
  if (p.slide < 1) p.slide = Math.min(1, p.slide + CONFIG.step / CONFIG.slideTime)
}

function fire(state: GameState, events: GameEvent[]): void {
  const p = state.player
  if (p.fireCooldown <= 0 && state.darts.length < CONFIG.maxDarts) {
    state.darts.push({ id: state.nextId++, lane: p.lane, z: 0 })
    events.push({ type: 'dartFired', lane: p.lane })
    p.fireCooldown += CONFIG.fireInterval
  }
  p.fireCooldown -= CONFIG.step
}

function moveDarts(state: GameState, events: GameEvent[]): void {
  const travel = CONFIG.dartSpeed * CONFIG.step
  const kept = []
  for (const dart of state.darts) {
    const from = dart.z - CONFIG.dartReach
    const to = dart.z + travel + CONFIG.dartReach
    // The whole stretch covered this step is checked, so a fast dart cannot skip an enemy.
    let target: Enemy | null = null
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || enemy.lane !== dart.lane || enemy.z < from || enemy.z > to) continue
      if (!target || enemy.z < target.z) target = enemy
    }
    if (target) {
      target.hp -= 1
      target.flash = 1
      events.push({ type: 'enemyHit', id: target.id })
      if (target.hp <= 0) {
        state.score += CONFIG[target.kind].points
        events.push({ type: 'enemyDefeated', id: target.id, lane: target.lane, z: target.z })
      }
      continue
    }
    dart.z += travel
    if (dart.z <= CONFIG.roadLength) kept.push(dart)
  }
  state.darts = kept
  state.enemies = state.enemies.filter((e) => e.hp > 0)
}

function moveEnemies(state: GameState, events: GameEvent[]): void {
  const p = state.player
  const kept = []
  for (const enemy of state.enemies) {
    enemy.z -= CONFIG[enemy.kind].speed * CONFIG.step
    enemy.flash = Math.max(0, enemy.flash - CONFIG.step / CONFIG.flashTime)
    if (enemy.z > 0) {
      kept.push(enemy)
      continue
    }
    // Reached Sarge's line. It is gone either way; it only hurts outside the safe period.
    if (p.safe > 0 || state.over) continue
    p.hearts -= 1
    p.safe = CONFIG.safeTime
    events.push({ type: 'heartLost', hearts: p.hearts })
    if (p.hearts <= 0) {
      state.over = true
      events.push({ type: 'gameOver' })
    }
  }
  state.enemies = kept
}

function spawn(state: GameState): void {
  state.spawnTimer -= CONFIG.step
  if (state.spawnTimer > 0) return
  state.spawnTimer += spawnInterval(state.time)
  if (state.enemies.length >= CONFIG.maxEnemies) return
  const roll = nextRandom(state.seed)
  state.seed = roll.seed
  state.enemies.push({
    id: state.nextId++,
    kind: 'toaster',
    lane: Math.floor(roll.value * CONFIG.lanes),
    z: CONFIG.roadLength,
    hp: CONFIG.toaster.hp,
    flash: 0,
  })
}

/**
 * Advance the game by one fixed step (`CONFIG.step` seconds). Changes `state`
 * in place and appends what happened to `events`. Does nothing once the game
 * is over.
 */
export function step(state: GameState, input: Input, events: GameEvent[]): void {
  if (state.over) return
  const p = state.player
  // The safe period is counted down first, so a heart lost this step keeps its full length.
  p.safe = Math.max(0, p.safe - CONFIG.step)
  steerPlayer(state, input.steer)
  fire(state, events)
  moveDarts(state, events)
  moveEnemies(state, events)
  if (!state.over) spawn(state)
  state.time += CONFIG.step
}
