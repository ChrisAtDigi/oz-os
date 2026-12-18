import { CONFIG } from '../config'
import { enemyDamaged, hitLane } from './enemies'
import { grant, loseNewest } from './upgrades'
import type { Crate, DamageSource, GameEvent, GameState } from './types'

/**
 * Sarge takes a hit. Nothing happens while he is safe or once the run is over.
 * A shield takes the whole hit and is used up; otherwise he loses `amount`
 * health and his newest upgrade. Either way he is then safe for a while, so
 * several sources landing together cost one hit.
 */
export function hurt(state: GameState, amount: number, source: DamageSource, events: GameEvent[]): void {
  const p = state.player
  if (p.safe > 0 || state.over) return
  p.safe = CONFIG.safeTime
  const shield = p.upgrades.lastIndexOf('shield')
  if (shield >= 0) {
    p.upgrades.splice(shield, 1)
    events.push({ type: 'shieldPopped' })
    return
  }
  p.health = Math.max(0, p.health - amount)
  const lost = loseNewest(p)
  events.push({ type: 'damaged', amount, source, health: p.health, lost })
  if (lost) events.push({ type: 'upgradeLost', upgrade: lost })
  if (p.health <= 0) {
    state.over = true
    events.push({ type: 'gameOver' })
  }
}

/** The one way anything opens a crate. What is inside goes to Sarge, however it was opened. */
export function crateDamaged(state: GameState, crate: Crate, amount: number, events: GameEvent[]): void {
  if (crate.hits <= 0) return
  crate.hits -= amount
  crate.flash = 1
  events.push({ type: 'crateHit', id: crate.id })
  if (crate.hits > 0) return
  events.push({ type: 'crateOpened', id: crate.id, lane: crate.lane, z: crate.z, upgrade: crate.upgrade })
  grant(state, crate.upgrade, events)
}

/** Whether a point `lanes` lanes across and `dz` metres along is inside a blast's reach. */
function inReach(lanes: number, dz: number): boolean {
  const dx = lanes * CONFIG.laneWidth
  return dx * dx + dz * dz <= CONFIG.blast.radius * CONFIG.blast.radius
}

/**
 * A kettle goes off at `lane`, `z`. Every appliance and crate within reach takes
 * `CONFIG.blast.damage`, and Sarge is hurt if his place on the line is inside it.
 * A kettle it destroys goes off in turn (see `enemyDamaged`).
 */
export function blast(state: GameState, lane: number, z: number, events: GameEvent[]): void {
  events.push({ type: 'blast', lane, z, radius: CONFIG.blast.radius })
  // A snapshot, so the lists can be filtered later without upsetting this loop.
  for (const enemy of [...state.enemies]) {
    if (inReach(hitLane(enemy) - lane, enemy.z - z)) enemyDamaged(state, enemy, CONFIG.blast.damage, events)
  }
  for (const crate of [...state.crates]) {
    if (inReach(crate.lane - lane, crate.z - z)) crateDamaged(state, crate, CONFIG.blast.damage, events)
  }
  if (inReach(state.player.lane - lane, z)) hurt(state, CONFIG.health.blast, 'blast', events)
}
