import { CONFIG } from '../config'
import { crateDamaged } from './damage'
import { enemyDamaged, hitLane } from './enemies'
import { dartCount, fireLevel } from './upgrades'
import type { Crate, Enemy, GameEvent, GameState, Input, Player, Steer } from './types'

/** The lane the buddy stands in: beside Sarge, on his right unless Sarge is at the right edge. */
export function buddyLane(player: Player): number {
  return player.lane < CONFIG.lanes - 1 ? player.lane + 1 : player.lane - 1
}

/** Seconds between Sarge's volleys at his current rapid-fire level. */
export function fireInterval(player: Player): number {
  return CONFIG.fireInterval * CONFIG.rapidFireFactor ** fireLevel(player)
}

function startMove(state: GameState, steer: Steer): void {
  const p = state.player
  const target = p.lane + steer
  if (steer === 0 || target < 0 || target >= CONFIG.lanes) return
  p.fromLane = p.lane
  p.lane = target
  p.slide = 0
}

export function steerPlayer(state: GameState, steer: Steer): void {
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

/**
 * Jumps and ducks: short timed moves that start only from running, so a press
 * during one is ignored. The current one is counted down first, so a press on
 * the step it ends starts the next at once.
 */
export function moveSarge(state: GameState, input: Input, events: GameEvent[]): void {
  const p = state.player
  if (p.move !== 'run') {
    p.moveTime = Math.max(0, p.moveTime - CONFIG.step)
    if (p.moveTime === 0) {
      if (p.move === 'jump') events.push({ type: 'landed' })
      p.move = 'run'
    }
  }
  if (p.move !== 'run') return
  if (input.jump) {
    p.move = 'jump'
    p.moveTime = CONFIG.moves.jump
    events.push({ type: 'jumped' })
  } else if (input.duck) {
    p.move = 'duck'
    p.moveTime = CONFIG.moves.duck
    events.push({ type: 'ducked' })
  }
}

/** Add up to `count` darts side by side in `lane`, as far as the dart limit allows. */
function volley(state: GameState, lane: number, count: number): boolean {
  let fired = false
  for (let i = 0; i < count && state.darts.length < CONFIG.maxDarts; i++) {
    state.darts.push({ id: state.nextId++, lane, z: 0, dx: (i - (count - 1) / 2) * CONFIG.dartSpread })
    fired = true
  }
  return fired
}

export function fire(state: GameState, events: GameEvent[]): void {
  const p = state.player
  if (p.fireCooldown <= 0) {
    if (volley(state, p.lane, dartCount(p))) events.push({ type: 'dartFired', lane: p.lane, by: 'sarge' })
    p.fireCooldown += fireInterval(p)
  }
  p.fireCooldown -= CONFIG.step

  if (p.buddyTime <= 0) return
  if (p.buddyCooldown <= 0) {
    const lane = buddyLane(p)
    if (volley(state, lane, 1)) events.push({ type: 'dartFired', lane, by: 'buddy' })
    p.buddyCooldown += CONFIG.buddyFireInterval
  }
  p.buddyCooldown -= CONFIG.step
  p.buddyTime = Math.max(0, p.buddyTime - CONFIG.step)
  if (p.buddyTime === 0) p.buddyCooldown = 0
}

export function moveDarts(state: GameState, events: GameEvent[]): void {
  const travel = CONFIG.dartSpeed * CONFIG.step
  const kept = []
  for (const dart of state.darts) {
    const from = dart.z - CONFIG.dartReach
    const to = dart.z + travel + CONFIG.dartReach
    // The whole stretch covered this step is checked, so a fast dart cannot skip anything.
    // Whatever is nearest to Sarge in the lane takes the hit, enemy or crate.
    let enemy: Enemy | null = null
    for (const e of state.enemies) {
      if (e.hp <= 0 || hitLane(e) !== dart.lane || e.z < from || e.z > to) continue
      if (!enemy || e.z < enemy.z) enemy = e
    }
    let crate: Crate | null = null
    for (const c of state.crates) {
      if (c.hits <= 0 || c.lane !== dart.lane || c.z < from || c.z > to) continue
      if (!crate || c.z < crate.z) crate = c
    }
    if (crate && (!enemy || crate.z < enemy.z)) {
      crateDamaged(state, crate, 1, events)
      continue
    }
    if (enemy) {
      enemyDamaged(state, enemy, 1, events)
      continue
    }
    dart.z += travel
    if (dart.z <= CONFIG.roadLength) kept.push(dart)
  }
  state.darts = kept
  state.enemies = state.enemies.filter((e) => e.hp > 0)
  state.crates = state.crates.filter((c) => c.hits > 0)
}
