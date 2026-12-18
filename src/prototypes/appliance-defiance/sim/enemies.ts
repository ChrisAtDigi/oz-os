import { CONFIG } from '../config'
import { blast, hurt } from './damage'
import { lapScale, pace, random } from './stages'
import type { Enemy, EnemyKind, GameEvent, GameState, HitCause, ProjectileKind } from './types'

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

/** What a shooting appliance does, or null for one that only walks. */
export function shooterSpec(kind: EnemyKind): { stopAt: number; shots: number; between: number; projectile: ProjectileKind } | null {
  if (kind === 'microwave') return { ...CONFIG.enemies.microwave, projectile: 'popcorn' }
  if (kind === 'fridge') return { ...CONFIG.enemies.fridge, projectile: 'ice' }
  if (kind === 'blender') return { ...CONFIG.enemies.blender, projectile: 'spray' }
  return null
}

/** Seconds a sidestep takes: a vacuum's wind-up, or a shooter's hop into Sarge's lane. */
function sidestepTime(enemy: Enemy): number {
  return enemy.kind === 'vacuum' ? CONFIG.enemies.vacuum.windUp : CONFIG.shooting.sidestep
}

/** How far through its sidestep `enemy` is, 0 to 1; 1 when it is not sidestepping. */
export function sidestepProgress(enemy: Enemy): number {
  if (enemy.state !== 'sidestep') return 1
  return 1 - Math.max(0, enemy.timer) / sidestepTime(enemy)
}

/** Seconds a shooter shows its tell in `stage`: shorter in later laps, never below the minimum. */
export function tellTime(stage: number): number {
  return Math.max(CONFIG.shooting.minTell, CONFIG.shooting.tell / lapScale(stage).fire)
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

/** Show the tell: the shot follows in `tellTime`, down the lane it is in. */
function startTell(state: GameState, enemy: Enemy, events: GameEvent[]): void {
  enemy.state = 'tell'
  enemy.timer = tellTime(state.stage)
  events.push({ type: 'shotWarned', id: enemy.id, lane: enemy.lane })
}

/** Line up a shot: hop into Sarge's lane if he is elsewhere, otherwise start the tell. */
function aim(state: GameState, enemy: Enemy, events: GameEvent[]): void {
  const target = state.player.lane
  if (target === enemy.lane) return startTell(state, enemy, events)
  enemy.fromLane = enemy.lane
  enemy.lane = target
  enemy.state = 'sidestep'
  enemy.timer = CONFIG.shooting.sidestep
}

/**
 * A shooter walks to its mark; then, for each shot, it lines up on Sarge's lane,
 * shows its tell, fires down its own lane and pauses; after the last shot it walks on.
 */
function shoot(state: GameState, enemy: Enemy, events: GameEvent[]): void {
  const spec = shooterSpec(enemy.kind)!
  if (enemy.state === 'walk') {
    if (enemy.shots < spec.shots && enemy.z <= spec.stopAt) aim(state, enemy, events)
    return
  }
  enemy.timer -= CONFIG.step
  if (enemy.timer > 0) return
  if (enemy.state === 'sidestep') {
    enemy.fromLane = enemy.lane
    startTell(state, enemy, events)
  } else if (enemy.state === 'tell') {
    const shot = { id: state.nextId++, kind: spec.projectile, lane: enemy.lane, z: enemy.z, age: 0 }
    state.projectiles.push(shot)
    events.push({ type: 'shotFired', id: shot.id, kind: shot.kind, lane: shot.lane })
    enemy.shots += 1
    enemy.state = 'fire'
    enemy.timer = spec.between / lapScale(state.stage).fire
  } else if (enemy.shots < spec.shots) {
    aim(state, enemy, events)
  } else {
    enemy.state = 'walk'
  }
}

/** Per-kind behaviour beyond walking. */
function behave(state: GameState, enemy: Enemy, events: GameEvent[]): void {
  if (shooterSpec(enemy.kind)) return shoot(state, enemy, events)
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

/** Metres a second `enemy` moves down the road just now, at the current stage's pace. */
export function enemySpeed(state: GameState, enemy: Enemy): number {
  // A shooter stands still from its mark until its last shot is gone.
  if (enemy.state !== 'walk' && shooterSpec(enemy.kind)) return 0
  const base = isAngry(enemy) ? CONFIG.enemies.kettle.angrySpeed : CONFIG.enemies[enemy.kind].speed
  return base * pace(state).enemies
}

/**
 * The one way anything hurts an appliance: darts, blasts, and later weapons.
 * One already destroyed is left alone, which is what stops a chain of kettle
 * blasts going round for ever: a kettle is destroyed before it blasts.
 */
export function enemyDamaged(state: GameState, enemy: Enemy, amount: number, events: GameEvent[], cause: HitCause = 'dart'): void {
  if (enemy.hp <= 0) return
  enemy.hp -= amount
  // What fractional hits (the water stream) leave behind counts as nothing.
  if (enemy.hp <= 1e-6) enemy.hp = 0
  enemy.flash = 1
  events.push({ type: 'enemyHit', id: enemy.id, cause })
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
    behave(state, enemy, events)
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
