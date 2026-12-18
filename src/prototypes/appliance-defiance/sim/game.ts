import { nextRandom } from '../../../game/random'
import { CONFIG } from '../config'
import type { Crate, Enemy, GameEvent, GameState, Input, Player, Steer, UpgradeKind } from './types'

/** A fresh game: Sarge in the middle lane, full hearts, an empty road. */
export function createGame(seed: number): GameState {
  const middle = Math.floor(CONFIG.lanes / 2)
  return {
    seed: seed >>> 0,
    time: 0,
    nextId: 1,
    spawnTimer: 1,
    crateTimer: CONFIG.crateFirst,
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
      fireLevel: 0,
      dartCount: 1,
      buddyTime: 0,
      buddyCooldown: 0,
    },
    enemies: [],
    crates: [],
    darts: [],
  }
}

/** The lane the buddy stands in: beside Sarge, on his right unless Sarge is at the right edge. */
export function buddyLane(player: Player): number {
  return player.lane < CONFIG.lanes - 1 ? player.lane + 1 : player.lane - 1
}

/** Seconds between Sarge's volleys at his current rapid-fire level. */
export function fireInterval(player: Player): number {
  return CONFIG.fireInterval * CONFIG.rapidFireFactor ** player.fireLevel
}

/** Seconds between toasters at `time`: starts slow, speeds up, then holds. */
function spawnInterval(time: number): number {
  const t = Math.min(1, time / CONFIG.spawnRampTime)
  return CONFIG.spawnIntervalStart + (CONFIG.spawnIntervalEnd - CONFIG.spawnIntervalStart) * t
}

function random(state: GameState): number {
  const roll = nextRandom(state.seed)
  state.seed = roll.seed
  return roll.value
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

/** Add up to `count` darts side by side in `lane`, as far as the dart limit allows. */
function volley(state: GameState, lane: number, count: number): boolean {
  let fired = false
  for (let i = 0; i < count && state.darts.length < CONFIG.maxDarts; i++) {
    state.darts.push({ id: state.nextId++, lane, z: 0, dx: (i - (count - 1) / 2) * CONFIG.dartSpread })
    fired = true
  }
  return fired
}

function fire(state: GameState, events: GameEvent[]): void {
  const p = state.player
  if (p.fireCooldown <= 0) {
    if (volley(state, p.lane, p.dartCount)) events.push({ type: 'dartFired', lane: p.lane, by: 'sarge' })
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

function grant(state: GameState, upgrade: UpgradeKind, events: GameEvent[]): void {
  const p = state.player
  if (upgrade === 'rapid') p.fireLevel = Math.min(CONFIG.rapidFireMax, p.fireLevel + 1)
  else if (upgrade === 'double') p.dartCount = Math.min(CONFIG.dartCountMax, p.dartCount + 1)
  else if (upgrade === 'buddy') p.buddyTime = CONFIG.buddyTime
  else p.hearts = Math.min(CONFIG.hearts, p.hearts + 1)
  events.push({ type: 'upgradeGained', upgrade })
}

function moveDarts(state: GameState, events: GameEvent[]): void {
  const travel = CONFIG.dartSpeed * CONFIG.step
  const kept = []
  for (const dart of state.darts) {
    const from = dart.z - CONFIG.dartReach
    const to = dart.z + travel + CONFIG.dartReach
    // The whole stretch covered this step is checked, so a fast dart cannot skip anything.
    // Whatever is nearest to Sarge in the lane takes the hit, enemy or crate.
    let enemy: Enemy | null = null
    for (const e of state.enemies) {
      if (e.hp <= 0 || e.lane !== dart.lane || e.z < from || e.z > to) continue
      if (!enemy || e.z < enemy.z) enemy = e
    }
    let crate: Crate | null = null
    for (const c of state.crates) {
      if (c.hits <= 0 || c.lane !== dart.lane || c.z < from || c.z > to) continue
      if (!crate || c.z < crate.z) crate = c
    }
    if (crate && (!enemy || crate.z < enemy.z)) {
      crate.hits -= 1
      crate.flash = 1
      events.push({ type: 'crateHit', id: crate.id })
      if (crate.hits <= 0) {
        events.push({ type: 'crateOpened', id: crate.id, lane: crate.lane, z: crate.z, upgrade: crate.upgrade })
        grant(state, crate.upgrade, events)
      }
      continue
    }
    if (enemy) {
      enemy.hp -= 1
      enemy.flash = 1
      events.push({ type: 'enemyHit', id: enemy.id })
      if (enemy.hp <= 0) {
        state.score += CONFIG[enemy.kind].points
        events.push({ type: 'enemyDefeated', id: enemy.id, lane: enemy.lane, z: enemy.z })
      }
      continue
    }
    dart.z += travel
    if (dart.z <= CONFIG.roadLength) kept.push(dart)
  }
  state.darts = kept
  state.enemies = state.enemies.filter((e) => e.hp > 0)
  state.crates = state.crates.filter((c) => c.hits > 0)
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

/** Crates ride the road. One that reaches Sarge's line unopened is simply lost. */
function moveCrates(state: GameState): void {
  const kept = []
  for (const crate of state.crates) {
    crate.z -= CONFIG.scrollSpeed * CONFIG.step
    crate.flash = Math.max(0, crate.flash - CONFIG.step / CONFIG.flashTime)
    if (crate.z > 0) kept.push(crate)
  }
  state.crates = kept
}

/** Lanes whose far end is clear of `things`, so a new arrival is neither hiding nor hidden. */
function clearLanes(things: { lane: number; z: number }[]): number[] {
  const lanes = []
  for (let lane = 0; lane < CONFIG.lanes; lane++) {
    const blocked = things.some((t) => t.lane === lane && t.z > CONFIG.roadLength - CONFIG.crateClearance)
    if (!blocked) lanes.push(lane)
  }
  return lanes
}

function spawnEnemy(state: GameState): void {
  state.spawnTimer -= CONFIG.step
  if (state.spawnTimer > 0) return
  state.spawnTimer += spawnInterval(state.time)
  if (state.enemies.length >= CONFIG.maxEnemies) return
  // Never appear just behind a crate: it would arrive hidden.
  const lanes = clearLanes(state.crates)
  if (lanes.length === 0) return
  state.enemies.push({
    id: state.nextId++,
    kind: 'toaster',
    lane: lanes[Math.floor(random(state) * lanes.length)],
    z: CONFIG.roadLength,
    hp: CONFIG.toaster.hp,
    flash: 0,
  })
}

/** What the next crate holds: weighted, and never something Sarge cannot use. */
function pickUpgrade(state: GameState): UpgradeKind {
  const p = state.player
  const useful: UpgradeKind[] = ['buddy']
  if (p.fireLevel < CONFIG.rapidFireMax) useful.push('rapid')
  if (p.dartCount < CONFIG.dartCountMax) useful.push('double')
  if (p.hearts < CONFIG.hearts) useful.push('heart')
  const total = useful.reduce((sum, kind) => sum + CONFIG.crateWeights[kind], 0)
  let roll = random(state) * total
  for (const kind of useful) {
    roll -= CONFIG.crateWeights[kind]
    if (roll < 0) return kind
  }
  return useful[useful.length - 1]
}

function spawnCrate(state: GameState): void {
  state.crateTimer -= CONFIG.step
  if (state.crateTimer > 0) return
  // Wait for a lane with nothing at the far end, so the crate does not land on an enemy.
  const lanes = clearLanes(state.enemies)
  if (lanes.length === 0) return
  state.crateTimer += CONFIG.crateInterval
  const upgrade = pickUpgrade(state)
  state.crates.push({
    id: state.nextId++,
    lane: lanes[Math.floor(random(state) * lanes.length)],
    z: CONFIG.roadLength,
    hits: CONFIG.crateHits[upgrade],
    upgrade,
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
  moveCrates(state)
  if (!state.over) {
    spawnEnemy(state)
    spawnCrate(state)
  }
  state.time += CONFIG.step
}
