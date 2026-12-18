import { CONFIG } from '../config'
import { enemyDamaged, hitLane } from './enemies'
import { grant, hasAbility, loseNewest } from './upgrades'
import type { Crate, DamageSource, GameEvent, GameState, HitCause, Player } from './types'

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

/** Left over from fractional hits (the water stream), this little counts as nothing. */
const NOTHING = 1e-6

/**
 * The one way anything opens a crate. What is inside goes to Sarge, however it
 * was opened. With the magnet every hit counts double, which halves the hits a
 * crate needs, rounded up.
 */
export function crateDamaged(state: GameState, crate: Crate, amount: number, events: GameEvent[], cause: HitCause = 'dart'): void {
  if (crate.hits <= 0) return
  crate.hits -= amount * crateHitScale(state.player)
  if (crate.hits <= NOTHING) crate.hits = 0
  crate.flash = 1
  events.push({ type: 'crateHit', id: crate.id, cause })
  if (crate.hits > 0) return
  events.push({ type: 'crateOpened', id: crate.id, lane: crate.lane, z: crate.z, upgrade: crate.upgrade })
  grant(state, crate.upgrade, events)
}

/** How much each hit on a crate counts for: double with the magnet. */
export function crateHitScale(p: Player): number {
  return hasAbility(p, 'magnet') ? 2 : 1
}

/** Whether a point `lanes` lanes across and `dz` metres along is inside a reach of `radius`. */
function inReach(lanes: number, dz: number, radius: number): boolean {
  const dx = lanes * CONFIG.laneWidth
  return dx * dx + dz * dz <= radius * radius
}

/**
 * Something goes off at `lane`, `z`: every appliance and crate within `radius`
 * takes `damage` (a kettle destroyed by it goes off in turn, see `enemyDamaged`).
 * Sarge is hurt only if `hurtsSarge` and his place on the line is inside it.
 */
function areaHit(
  state: GameState,
  lane: number,
  z: number,
  radius: number,
  damage: number,
  cause: HitCause,
  hurtsSarge: boolean,
  events: GameEvent[]
): void {
  // A snapshot, so the lists can be filtered later without upsetting this loop.
  for (const enemy of [...state.enemies]) {
    if (inReach(hitLane(enemy) - lane, enemy.z - z, radius)) enemyDamaged(state, enemy, damage, events, cause)
  }
  for (const crate of [...state.crates]) {
    if (inReach(crate.lane - lane, crate.z - z, radius)) crateDamaged(state, crate, damage, events, cause)
  }
  if (hurtsSarge && inReach(state.player.lane - lane, z, radius)) hurt(state, CONFIG.health.blast, 'blast', events)
}

/**
 * A kettle goes off at `lane`, `z`. Every appliance and crate within reach takes
 * `CONFIG.blast.damage`, and Sarge is hurt if his place on the line is inside it.
 */
export function blast(state: GameState, lane: number, z: number, events: GameEvent[]): void {
  events.push({ type: 'blast', lane, z, radius: CONFIG.blast.radius })
  areaHit(state, lane, z, CONFIG.blast.radius, CONFIG.blast.damage, 'blast', true, events)
}

/** One of Sarge's bombs lands at `lane`, `z`: appliances and crates around it are hurt, Sarge never. */
export function bombLanded(state: GameState, lane: number, z: number, events: GameEvent[]): void {
  const { radius, damage } = CONFIG.weapons.bomb
  events.push({ type: 'bombLanded', lane, z })
  areaHit(state, lane, z, radius, damage, 'bomb', false, events)
}
