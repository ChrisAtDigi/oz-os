import { CONFIG } from '../config'
import { blast, hurt } from './damage'
import { lapScale, random } from './stages'
import type { Enemy, EnemyKind, GameEvent, GameState } from './types'

/** Part of a sidestep spent winding up on the spot; the rest is the dash across. */
export const SIDESTEP_WIND = 0.5
/** Part of a sidestep after which it counts as in its new lane: halfway through the dash. */
const SIDESTEP_SWITCH = SIDESTEP_WIND + (1 - SIDESTEP_WIND) / 2

/** A fresh appliance of `kind` at full health for this lap, walking. It is not yet on the road. */
export function newEnemy(state: GameState, kind: EnemyKind, lane: number, z: number): Enemy {
  const hp = Math.round(CONFIG.enemies[kind].hp * lapScale(state.stage).hp)
  // A vacuum's first lane change comes a little sooner than the rest.
  const timer = kind === 'vacuum' ? CONFIG.enemies.vacuum.laneChangeEvery * 0.6 : 0
  return { id: state.nextId++, kind, lane, z, hp, maxHp: hp, flash: 0, state: 'walk', timer, shots: 0, fromLane: lane }
}

/** How far through its sidestep `enemy` is, 0 to 1; 1 when it is not sidestepping. */
export function sidestepProgress(enemy: Enemy): number {
  if (enemy.state !== 'sidestep') return 1
  return 1 - Math.max(0, enemy.timer) / CONFIG.enemies.vacuum.windUp
}

/** The lane darts and blasts find `enemy` in: the lane it is leaving until it is mostly across. */
export function hitLane(enemy: Enemy): number {
  return sidestepProgress(enemy) < SIDESTEP_SWITCH ? enemy.fromLane : enemy.lane
}

/** Start a vacuum's lane change: one lane, never off the road. */
function startSidestep(state: GameState, enemy: Enemy): void {
  const options = [enemy.lane - 1, enemy.lane + 1].filter((lane) => lane >= 0 && lane < CONFIG.lanes)
  enemy.fromLane = enemy.lane
  enemy.lane = options[Math.floor(random(state) * options.length)]
  enemy.state = 'sidestep'
  enemy.timer = CONFIG.enemies.vacuum.windUp
}

/** Per-kind behaviour beyond walking. */
function behave(state: GameState, enemy: Enemy): void {
  if (enemy.state === 'sidestep') {
    enemy.timer -= CONFIG.step
    if (enemy.timer <= 0) {
      enemy.state = 'walk'
      enemy.fromLane = enemy.lane
      enemy.timer = CONFIG.enemies.vacuum.laneChangeEvery
    }
  } else if (enemy.kind === 'vacuum') {
    enemy.timer -= CONFIG.step
    // Only once it is on the road, so the change is seen.
    if (enemy.timer <= 0 && enemy.z < CONFIG.roadLength) startSidestep(state, enemy)
  }
}

/** A kettle that has been hit whistles, steams and runs. */
export function isAngry(enemy: Enemy): boolean {
  return enemy.kind === 'kettle' && enemy.hp < enemy.maxHp
}

/** Metres a second `enemy` moves down the road just now, in the current lap. */
export function enemySpeed(state: GameState, enemy: Enemy): number {
  const base = isAngry(enemy) ? CONFIG.enemies.kettle.angrySpeed : CONFIG.enemies[enemy.kind].speed
  return base * lapScale(state.stage).speed
}

/**
 * The one way anything hurts an appliance: darts, blasts, and later weapons.
 * One already destroyed is left alone, which is what stops a chain of kettle
 * blasts going round for ever: a kettle is destroyed before it blasts.
 */
export function enemyDamaged(state: GameState, enemy: Enemy, amount: number, events: GameEvent[]): void {
  if (enemy.hp <= 0) return
  enemy.hp -= amount
  enemy.flash = 1
  events.push({ type: 'enemyHit', id: enemy.id })
  if (enemy.hp > 0) return
  state.score += CONFIG.enemies[enemy.kind].points
  const lane = hitLane(enemy)
  events.push({ type: 'enemyDefeated', id: enemy.id, lane, z: enemy.z, kind: enemy.kind })
  if (enemy.kind === 'kettle') blast(state, lane, enemy.z, events)
}

export function moveEnemies(state: GameState, events: GameEvent[]): void {
  for (const enemy of state.enemies) {
    // One destroyed earlier this step by a blast is skipped and dropped below.
    if (enemy.hp <= 0) continue
    enemy.z -= enemySpeed(state, enemy) * CONFIG.step
    behave(state, enemy)
    enemy.flash = Math.max(0, enemy.flash - CONFIG.step / CONFIG.flashTime)
    if (enemy.z > 0) continue
    // Reached Sarge's line. It is gone either way; it only hurts outside the safe period.
    hurt(state, CONFIG.health.line, 'line', events)
    enemy.hp = 0
    // A kettle goes off there too. Sarge has just been hurt, so the blast costs him nothing more.
    if (enemy.kind === 'kettle') blast(state, hitLane(enemy), 0, events)
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0)
}
