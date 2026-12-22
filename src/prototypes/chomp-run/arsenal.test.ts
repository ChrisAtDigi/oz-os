import { describe, expect, it } from 'vitest'
import { MELEE_IDS, RANGE, RANGED_IDS, WEAPONS, absorbHit, buyWeapon, inLineOfFire, nearestInReach, slotOf, spendHit, weaponOffer } from './arsenal'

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

describe('ranged weapons', () => {
  it('match the agreed prices, shots and descriptions', () => {
    expect(WEAPONS.slingshot.map((t) => [t.name, t.price, t.hits, t.desc])).toEqual([
      ['Slingshot', 50, 5, 'A stick, a rubber band and big dreams.'],
      ['Double-Band Slingshot', 80, 10, 'Two rubber bands. Twice the twang.'],
    ])
    expect(WEAPONS.gun.map((t) => [t.name, t.price, t.hits, t.desc])).toEqual([
      ['Squirt Pistol', 120, 10, 'Mobs hate being damp. Who knew?'],
      ['Tidal Blaster', 180, 20, "Holds a whole bath. Please don't ask whose."],
    ])
  })

  it('sort into a melee slot and a ranged slot', () => {
    expect(MELEE_IDS).toEqual(['stick', 'sword'])
    expect(RANGED_IDS).toEqual(['slingshot', 'gun'])
    expect(slotOf('sword')).toBe('melee')
    expect(slotOf('gun')).toBe('ranged')
  })

  it('count shots, not hits, once upgraded', () => {
    expect(weaponOffer({ id: 'gun', tier: 1, hits: 7 }, 'gun')).toMatchObject({ name: 'Tidal Blaster', owned: '7 shots left' })
  })

  it('reach about four cells', () => {
    expect(RANGE).toBeCloseTo(4 * 2.4)
  })
})

describe('inLineOfFire', () => {
  // a 7 x 3 strip: row 1 open from x 0 to 6 except a wall at x 4; column 2 open top to bottom
  const open = (tx: number, ty: number) => (ty === 1 && tx >= 0 && tx <= 6 && tx !== 4) || (tx === 2 && ty >= 0 && ty <= 2)
  const T = 2.4
  const at = (tx: number, ty: number) => ({ x: tx * T, z: ty * T, alive: true })
  const from = { x: 0, z: T }

  it('picks the nearest living mob straight down the corridor', () => {
    expect(inLineOfFire([at(3, 1), at(2, 1)], from, open, T, 0, 4 * T)).toBe(1)
  })

  it('never shoots through a wall', () => {
    expect(inLineOfFire([at(5, 1)], { x: 3 * T, z: T }, open, T, 0, 4 * T)).toBe(-1)
  })

  it('ignores mobs off the line, too far, dead, or inside the melee reach', () => {
    expect(inLineOfFire([at(2, 0)], from, open, T, 0, 4 * T)).toBe(-1)
    expect(inLineOfFire([at(6, 1)], { x: 5 * T, z: T }, open, T, 0, 0.5 * T)).toBe(-1)
    expect(inLineOfFire([{ ...at(2, 1), alive: false }], from, open, T, 0, 4 * T)).toBe(-1)
    expect(inLineOfFire([at(1, 1)], from, open, T, 3.6, 4 * T)).toBe(-1)
  })

  it('shoots along a column as well as a row', () => {
    expect(inLineOfFire([at(2, 2)], { x: 2 * T, z: 0 }, open, T, 0, 4 * T)).toBe(0)
  })
})
