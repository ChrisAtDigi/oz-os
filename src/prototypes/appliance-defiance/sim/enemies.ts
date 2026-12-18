import { CONFIG } from '../config'
import { blast, hurt } from './damage'
import type { Enemy, EnemyKind, GameEvent, GameState } from './types'

/** A fresh appliance of `kind` at full health, walking. It is not yet on the road. */
export function newEnemy(state: GameState, kind: EnemyKind, lane: number, z: number): Enemy {
  const hp = CONFIG.enemies[kind].hp
  return { id: state.nextId++, kind, lane, z, hp, maxHp: hp, flash: 0, state: 'walk', timer: 0, shots: 0, fromLane: lane }
}

/** A kettle that has been hit whistles, steams and runs. */
export function isAngry(enemy: Enemy): boolean {
  return enemy.kind === 'kettle' && enemy.hp < enemy.maxHp
}

/** Metres a second `enemy` moves down the road just now. */
export function enemySpeed(enemy: Enemy): number {
  if (isAngry(enemy)) return CONFIG.enemies.kettle.angrySpeed
  return CONFIG.enemies[enemy.kind].speed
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
  events.push({ type: 'enemyDefeated', id: enemy.id, lane: enemy.lane, z: enemy.z, kind: enemy.kind })
  if (enemy.kind === 'kettle') blast(state, enemy.lane, enemy.z, events)
}

export function moveEnemies(state: GameState, events: GameEvent[]): void {
  for (const enemy of state.enemies) {
    // One destroyed earlier this step by a blast is skipped and dropped below.
    if (enemy.hp <= 0) continue
    enemy.z -= enemySpeed(enemy) * CONFIG.step
    enemy.flash = Math.max(0, enemy.flash - CONFIG.step / CONFIG.flashTime)
    if (enemy.z > 0) continue
    // Reached Sarge's line. It is gone either way; it only hurts outside the safe period.
    hurt(state, CONFIG.health.line, 'line', events)
    enemy.hp = 0
    // A kettle goes off there too. Sarge has just been hurt, so the blast costs him nothing more.
    if (enemy.kind === 'kettle') blast(state, enemy.lane, 0, events)
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0)
}
