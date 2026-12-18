import { nextRandom } from '../../../game/random'
import { CONFIG } from '../config'
import { newEnemy } from './enemies'
import { holeUnderCrate } from './holes'
import { canUse } from './upgrades'
import type { EnemyKind, GameEvent, GameState, ThemeId } from './types'

/** What a crate may hold at the moment. */
type CrateKind = keyof typeof CONFIG.crateWeights

export interface StageSpec {
  theme: ThemeId
  /** The appliance this stage introduces, which first arrives alone. */
  newcomer: EnemyKind | null
  /** How often each kind arrives, relative to the others. */
  mix: Partial<Record<EnemyKind, number>>
}

/** The journey, one entry per stage of the first lap. */
export const STAGES: StageSpec[] = [
  { theme: 'garden', newcomer: null, mix: { toaster: 3, kettle: 1 } },
  { theme: 'street', newcomer: 'vacuum', mix: { toaster: 3, kettle: 1, vacuum: 2 } },
  { theme: 'junkyard', newcomer: 'microwave', mix: { toaster: 2, kettle: 1, vacuum: 1, microwave: 2 } },
  { theme: 'showroom', newcomer: 'fridge', mix: { toaster: 2, kettle: 1, vacuum: 1, microwave: 1, fridge: 1.5 } },
  {
    theme: 'factory',
    newcomer: 'blender',
    mix: { toaster: 2, kettle: 1, vacuum: 1, microwave: 1, fridge: 1, blender: 1.5 },
  },
]

/** From the second lap on, everything can turn up. */
const LAP_MIX: StageSpec['mix'] = { toaster: 2, kettle: 1.5, vacuum: 1.5, microwave: 1, fridge: 1, blender: 1 }

/** Appliances that can arrive: the whole cast. */
const SPAWNABLE: readonly EnemyKind[] = ['toaster', 'kettle', 'vacuum', 'microwave', 'fridge', 'blender']

/** The stage's scenery, newcomer and mix. The five stages repeat, with every kind mixed in from stage 6. */
export function stageSpec(stage: number): StageSpec {
  const base = STAGES[(stage - 1) % STAGES.length]
  if (stage <= STAGES.length) return base
  return { theme: base.theme, newcomer: null, mix: LAP_MIX }
}

/** How much tougher, more numerous and quicker to shoot appliances are. 1 throughout the first lap. */
export function lapScale(stage: number): { hp: number; spawn: number; fire: number } {
  const lap = Math.floor((stage - 1) / STAGES.length)
  return {
    hp: 1 + lap * CONFIG.lap.hp,
    spawn: 1 + lap * CONFIG.lap.spawn,
    fire: 1 + lap * CONFIG.lap.fire,
  }
}

/** How much faster than stage 1 the road and the appliances run in `stage`, once its ease is over. */
export function stageSpeed(stage: number): { road: number; enemies: number } {
  const { road, roadMax, enemies } = CONFIG.speedRamp
  return {
    road: Math.min(roadMax, 1 + road * (stage - 1)),
    enemies: 1 + enemies * (stage - 1),
  }
}

/**
 * The speed multipliers right now: the last stage's eased into this one's over
 * the first `speedRamp.ease` seconds of a stage, so nothing jumps at the change.
 */
export function pace(state: GameState): { road: number; enemies: number } {
  const to = stageSpeed(state.stage)
  if (state.stage <= 1) return to
  const from = stageSpeed(state.stage - 1)
  const t = Math.min(1, state.stageTime / CONFIG.speedRamp.ease)
  const eased = t * t * (3 - 2 * t)
  return {
    road: from.road + (to.road - from.road) * eased,
    enemies: from.enemies + (to.enemies - from.enemies) * eased,
  }
}

/** Set the road's speed for this step and roll it on. Crates, holes and scenery all ride it. */
export function rollRoad(state: GameState): void {
  state.scroll = CONFIG.scrollSpeed * pace(state).road
  state.road += state.scroll * CONFIG.step
}

/**
 * Seconds between arrivals `stageTime` seconds into `stage`: each stage starts
 * a step quicker than the last and speeds up as it goes; each lap is busier still.
 */
export function spawnInterval(stage: number, stageTime: number): number {
  const start = Math.max(CONFIG.spawnStageFloor, CONFIG.spawnIntervalStart - (stage - 1) * CONFIG.spawnStageStep)
  const t = Math.min(1, stageTime / CONFIG.spawnRampTime)
  const interval = start + (Math.min(start, CONFIG.spawnIntervalEnd) - start) * t
  return interval / lapScale(stage).spawn
}

/** Count the stage clock; start the next stage when it runs out. */
export function advanceStage(state: GameState, events: GameEvent[]): void {
  state.stageTime += CONFIG.step
  if (state.stageTime < CONFIG.stageLength) return
  state.stageTime -= CONFIG.stageLength
  state.stage += 1
  const spec = stageSpec(state.stage)
  state.soloLeft = spec.newcomer && SPAWNABLE.includes(spec.newcomer) ? CONFIG.newcomerSolo : 0
  events.push({ type: 'stageStarted', stage: state.stage, theme: spec.theme })
}

/** A kind for the next arrival, weighted by the stage's mix. */
function pickKind(state: GameState): EnemyKind {
  const mix = stageSpec(state.stage).mix
  const kinds = SPAWNABLE.filter((kind) => {
    if (!mix[kind]) return false
    // The very first stage eases in: toasters alone for a while.
    return !(kind === 'kettle' && state.stage === 1 && state.stageTime < CONFIG.kettleFrom)
  })
  const total = kinds.reduce((sum, kind) => sum + mix[kind]!, 0)
  let roll = random(state) * total
  for (const kind of kinds) {
    roll -= mix[kind]!
    if (roll < 0) return kind
  }
  return kinds[kinds.length - 1]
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
    crate.z -= state.scroll * CONFIG.step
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
  const newcomer = state.soloLeft > 0 ? stageSpec(state.stage).newcomer : null
  // A newcomer arriving alone waits until the far half of the road is clear, so it is seen by itself.
  if (newcomer && state.enemies.some((e) => e.z > CONFIG.roadLength / 2)) {
    state.spawnTimer = 0
    return
  }
  state.spawnTimer += spawnInterval(state.stage, state.stageTime)
  if (state.enemies.length >= CONFIG.maxEnemies) return
  // Never appear just behind a crate: it would arrive hidden.
  const lanes = clearLanes(state.crates)
  if (lanes.length === 0) return
  const lane = lanes[Math.floor(random(state) * lanes.length)]
  let kind: EnemyKind
  if (newcomer) {
    kind = newcomer
    state.soloLeft -= 1
  } else kind = pickKind(state)
  state.enemies.push(newEnemy(state, kind, lane, CONFIG.roadLength))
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
  // Wait for a lane with nothing at the far end, so the crate does not land on an enemy, nor on a hole it would hide.
  const z = CONFIG.roadLength
  const lanes = clearLanes(state.enemies).filter((lane) => !state.holes.some((h) => holeUnderCrate(h, { lane, z })))
  if (lanes.length === 0) return
  state.crateTimer += CONFIG.crateInterval
  const upgrade = pickUpgrade(state)
  state.crates.push({
    id: state.nextId++,
    lane: lanes[Math.floor(random(state) * lanes.length)],
    z,
    hits: CONFIG.crateHits[upgrade],
    upgrade,
    flash: 0,
  })
}
