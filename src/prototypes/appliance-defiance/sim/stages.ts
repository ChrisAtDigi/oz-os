import { nextRandom } from '../../../game/random'
import { CONFIG } from '../config'
import { newEnemy } from './enemies'
import { canUse } from './upgrades'
import type { GameState } from './types'

/** What a crate may hold at the moment. */
type CrateKind = keyof typeof CONFIG.crateWeights

/** Seconds between toasters at `time`: starts slow, speeds up, then holds. */
function spawnInterval(time: number): number {
  const t = Math.min(1, time / CONFIG.spawnRampTime)
  return CONFIG.spawnIntervalStart + (CONFIG.spawnIntervalEnd - CONFIG.spawnIntervalStart) * t
}

export function random(state: GameState): number {
  const roll = nextRandom(state.seed)
  state.seed = roll.seed
  return roll.value
}

/** Crates ride the road. One that reaches Sarge's line unopened is simply lost. */
export function moveCrates(state: GameState): void {
  const kept = []
  for (const crate of state.crates) {
    crate.z -= CONFIG.scrollSpeed * CONFIG.step
    crate.flash = Math.max(0, crate.flash - CONFIG.step / CONFIG.flashTime)
    if (crate.z > 0 && crate.hits > 0) kept.push(crate)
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

export function spawnEnemy(state: GameState): void {
  state.spawnTimer -= CONFIG.step
  if (state.spawnTimer > 0) return
  state.spawnTimer += spawnInterval(state.time)
  if (state.enemies.length >= CONFIG.maxEnemies) return
  // Never appear just behind a crate: it would arrive hidden.
  const lanes = clearLanes(state.crates)
  if (lanes.length === 0) return
  const lane = lanes[Math.floor(random(state) * lanes.length)]
  const kettle = state.time >= CONFIG.kettleFrom && random(state) < CONFIG.kettleShare
  state.enemies.push(newEnemy(state, kettle ? 'kettle' : 'toaster', lane, CONFIG.roadLength))
}

/** What the next crate holds: weighted, never something Sarge cannot use, and health more often as health falls. */
function pickUpgrade(state: GameState): CrateKind {
  const p = state.player
  const missing = 1 - p.health / CONFIG.health.max
  const weight = (kind: CrateKind) =>
    CONFIG.crateWeights[kind] * (kind === 'health' ? 1 + CONFIG.healthCrateBias * missing : 1)
  const useful = (Object.keys(CONFIG.crateWeights) as CrateKind[]).filter((kind) => canUse(p, kind))
  const total = useful.reduce((sum, kind) => sum + weight(kind), 0)
  let roll = random(state) * total
  for (const kind of useful) {
    roll -= weight(kind)
    if (roll < 0) return kind
  }
  return useful[useful.length - 1]
}

export function spawnCrate(state: GameState): void {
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
