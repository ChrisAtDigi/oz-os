/*
 * Armour and weapons: the rules, kept apart from the engine so they can be
 * tested. The engine owns the state; these work out what happens to it.
 */

export type WeaponId = 'stick' | 'sword'
export const WEAPON_IDS: readonly WeaponId[] = ['stick', 'sword']

export interface WeaponTier {
  name: string
  desc: string
  /** Mobs it can hit before it breaks. */
  hits: number
  price: number
  /** The toast when it breaks. */
  breakMsg: string
}

/** Each weapon's standard and upgraded version. */
export const WEAPONS: Record<WeaponId, readonly [WeaponTier, WeaponTier]> = {
  stick: [
    { name: 'Stick', desc: "This is a stick… that's it.", hits: 3, price: 40, breakMsg: 'Your stick has had enough.' },
    { name: 'Knobbly Stick', desc: 'Same stick. Now with opinions and a job.', hits: 6, price: 60, breakMsg: 'The Knobbly Stick has retired.' },
  ],
  sword: [
    { name: 'Cardboard Sword', desc: 'Handmade. Mostly tape. Surprisingly pointy.', hits: 8, price: 90, breakMsg: 'The cardboard went soggy.' },
    { name: 'Flaming Sword', desc: "It's on fire. Nobody knows why. Best not to ask.", hits: 15, price: 140, breakMsg: 'The flame went out. So did the sword.' },
  ],
}

/** The weapon the ball is carrying. */
export interface Held {
  id: WeaponId
  tier: 0 | 1
  hits: number
}

export const tierOf = (held: Held): WeaponTier => WEAPONS[held.id][held.tier]

/** How far a weapon reaches, in world units (about one and a half maze cells). */
export const REACH = 3.6
/** Seconds between swings. */
export const SWING_COOLDOWN = 0.5
export const ARMOUR_PRICE = 220

/** What a hit from a mob does. Shield first, then a cracked heart with armour, then a life. */
export function absorbHit(s: { lives: number; cracked: boolean; armour: boolean; shield: boolean }): {
  lives: number
  cracked: boolean
  shield: boolean
  result: 'shield' | 'crack' | 'life'
} {
  if (s.shield) return { lives: s.lives, cracked: s.cracked, shield: false, result: 'shield' }
  if (s.armour && !s.cracked) return { lives: s.lives, cracked: true, shield: false, result: 'crack' }
  return { lives: s.lives - 1, cracked: false, shield: false, result: 'life' }
}

/** The shop row for one weapon: buy it, upgrade the one you hold, or show it's maxed. */
export function weaponOffer(held: Held | null, id: WeaponId): { name: string; desc: string; price: number; owned: string | null } {
  const [base, up] = WEAPONS[id]
  if (held?.id !== id) return { name: base.name, desc: base.desc, price: base.price, owned: null }
  if (held.tier === 0) return { name: up.name, desc: up.desc, price: up.price, owned: null }
  return { name: up.name, desc: up.desc, price: up.price, owned: `${held.hits} hits left` }
}

/** Buy from a weapon's row: upgrades the held one, otherwise swaps in the standard one. Hits start full. */
export function buyWeapon(held: Held | null, id: WeaponId): Held {
  const tier = held?.id === id && held.tier === 0 ? 1 : 0
  return { id, tier, hits: WEAPONS[id][tier].hits }
}

/** One hit used. Null when that was the last and the weapon breaks. */
export function spendHit(held: Held): Held | null {
  return held.hits > 1 ? { ...held, hits: held.hits - 1 } : null
}

/** Index of the closest living target within `reach`, or -1. */
export function nearestInReach(targets: readonly { x: number; z: number; alive: boolean }[], x: number, z: number, reach: number): number {
  let best = -1
  let bestD = reach
  targets.forEach((m, i) => {
    if (!m.alive) return
    const d = Math.hypot(m.x - x, m.z - z)
    if (d <= bestD) {
      bestD = d
      best = i
    }
  })
  return best
}
