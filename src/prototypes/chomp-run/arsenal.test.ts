import { describe, expect, it } from 'vitest'
import { WEAPONS, absorbHit, buyWeapon, nearestInReach, spendHit, weaponOffer } from './arsenal'

describe('absorbHit', () => {
  const base = { lives: 3, cracked: false, armour: false, shield: false }

  it('uses the shield first', () => {
    expect(absorbHit({ ...base, armour: true, shield: true })).toEqual({ lives: 3, cracked: false, shield: false, result: 'shield' })
  })

  it('with armour, the first hit only cracks the heart', () => {
    expect(absorbHit({ ...base, armour: true })).toEqual({ lives: 3, cracked: true, shield: false, result: 'crack' })
  })

  it('with armour, the second hit loses the cracked heart and the next one is whole', () => {
    expect(absorbHit({ ...base, armour: true, cracked: true })).toEqual({ lives: 2, cracked: false, shield: false, result: 'life' })
  })

  it('without armour every hit costs a life', () => {
    expect(absorbHit(base)).toEqual({ lives: 2, cracked: false, shield: false, result: 'life' })
  })
})

describe('weapons', () => {
  it('match the agreed prices, hits and descriptions', () => {
    expect(WEAPONS.stick.map((t) => [t.name, t.price, t.hits])).toEqual([
      ['Stick', 40, 3],
      ['Knobbly Stick', 60, 6],
    ])
    expect(WEAPONS.sword.map((t) => [t.name, t.price, t.hits])).toEqual([
      ['Cardboard Sword', 90, 8],
      ['Flaming Sword', 140, 15],
    ])
    expect(WEAPONS.stick[0].desc).toBe("This is a stick… that's it.")
    expect(WEAPONS.stick[1].desc).toBe('Same stick. Now with opinions and a job.')
  })

  it('offers the standard weapon when you are not holding it', () => {
    expect(weaponOffer(null, 'stick')).toMatchObject({ name: 'Stick', price: 40, owned: null })
    expect(weaponOffer({ id: 'sword', tier: 0, hits: 8 }, 'stick')).toMatchObject({ name: 'Stick', price: 40, owned: null })
  })

  it('offers the upgrade for the weapon you hold, and nothing once upgraded', () => {
    expect(weaponOffer({ id: 'stick', tier: 0, hits: 1 }, 'stick')).toMatchObject({ name: 'Knobbly Stick', price: 60, owned: null })
    expect(weaponOffer({ id: 'stick', tier: 1, hits: 4 }, 'stick')).toMatchObject({ name: 'Knobbly Stick', owned: '4 hits left' })
  })

  it('buying swaps or upgrades, with full hits', () => {
    expect(buyWeapon(null, 'stick')).toEqual({ id: 'stick', tier: 0, hits: 3 })
    expect(buyWeapon({ id: 'stick', tier: 0, hits: 1 }, 'stick')).toEqual({ id: 'stick', tier: 1, hits: 6 })
    expect(buyWeapon({ id: 'stick', tier: 1, hits: 2 }, 'sword')).toEqual({ id: 'sword', tier: 0, hits: 8 })
  })

  it('spends a hit and breaks on the last one', () => {
    expect(spendHit({ id: 'sword', tier: 0, hits: 2 })).toEqual({ id: 'sword', tier: 0, hits: 1 })
    expect(spendHit({ id: 'sword', tier: 0, hits: 1 })).toBeNull()
  })
})

describe('nearestInReach', () => {
  it('picks the closest living target within reach', () => {
    const mobs = [
      { x: 5, z: 0, alive: true },
      { x: 2, z: 0, alive: false },
      { x: 3, z: 0, alive: true },
      { x: 0, z: 9, alive: true },
    ]
    expect(nearestInReach(mobs, 0, 0, 4)).toBe(2)
  })

  it('finds nothing when everyone is too far or gone', () => {
    expect(nearestInReach([{ x: 5, z: 0, alive: true }], 0, 0, 4)).toBe(-1)
    expect(nearestInReach([], 0, 0, 4)).toBe(-1)
  })
})
