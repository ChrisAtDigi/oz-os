import { CONFIG } from '../config'
import type { AbilityKind, GameEvent, GameState, Player, UpgradeKind, WeaponKind } from './types'

const WEAPONS: readonly UpgradeKind[] = ['spread', 'water', 'bomb']
const ABILITIES: readonly UpgradeKind[] = ['shield', 'magnet', 'dash']

function count(p: Player, kind: UpgradeKind): number {
  let n = 0
  for (const u of p.upgrades) if (u === kind) n++
  return n
}

/** Rapid-fire steps held. */
export function fireLevel(p: Player): number {
  return count(p, 'rapid')
}

/** Darts per volley. */
export function dartCount(p: Player): number {
  return 1 + count(p, 'double')
}

/** The newest weapon on the list, or the basic dart. */
export function currentWeapon(p: Player): WeaponKind {
  for (let i = p.upgrades.length - 1; i >= 0; i--) {
    const u = p.upgrades[i]
    if (WEAPONS.includes(u)) return u as WeaponKind
  }
  return 'dart'
}

export function hasAbility(p: Player, ability: AbilityKind): boolean {
  return p.upgrades.includes(ability)
}

/** Whether picking this up would change anything. Crates never offer what cannot be used. */
export function canUse(p: Player, u: UpgradeKind): boolean {
  if (u === 'rapid') return fireLevel(p) < CONFIG.rapidFireMax
  if (u === 'double') return dartCount(p) < CONFIG.dartCountMax
  if (u === 'health') return p.health < CONFIG.health.max
  if (u === 'buddy') return true
  if (ABILITIES.includes(u)) return !p.upgrades.includes(u)
  // A weapon is worth having unless it is already the one in use.
  return currentWeapon(p) !== u
}

/** Give Sarge what a crate held. Something he cannot use does nothing. */
export function grant(state: GameState, upgrade: UpgradeKind, events: GameEvent[]): void {
  const p = state.player
  if (!canUse(p, upgrade)) return
  if (upgrade === 'health') p.health = Math.min(CONFIG.health.max, p.health + CONFIG.health.crate)
  else if (upgrade === 'buddy') p.buddyTime = CONFIG.buddyTime
  else p.upgrades.push(upgrade)
  events.push({ type: 'upgradeGained', upgrade })
}

/** Take the newest upgrade off the list; its effect ends at once. */
export function loseNewest(p: Player): UpgradeKind | null {
  return p.upgrades.pop() ?? null
}
