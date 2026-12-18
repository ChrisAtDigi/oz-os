import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { createGame } from './game'
import { canUse, currentWeapon, dartCount, fireLevel, grant, hasAbility, loseNewest } from './upgrades'
import type { GameEvent } from './types'

describe('reading the upgrade list', () => {
  it('counts boosts and finds the newest weapon', () => {
    const p = createGame(1).player
    p.upgrades = ['rapid', 'spread', 'rapid']
    expect(fireLevel(p)).toBe(2)
    expect(dartCount(p)).toBe(1)
    expect(currentWeapon(p)).toBe('spread')
  })

  it('an empty list means no boosts and the basic dart', () => {
    const p = createGame(1).player
    expect(p.upgrades).toEqual([])
    expect(fireLevel(p)).toBe(0)
    expect(dartCount(p)).toBe(1)
    expect(currentWeapon(p)).toBe('dart')
  })

  it('the newest weapon wins, and losing it brings back the one below', () => {
    const p = createGame(1).player
    p.upgrades = ['water', 'double', 'bomb']
    expect(currentWeapon(p)).toBe('bomb')
    expect(dartCount(p)).toBe(2)
    expect(loseNewest(p)).toBe('bomb')
    expect(currentWeapon(p)).toBe('water')
  })

  it('knows which abilities are held', () => {
    const p = createGame(1).player
    p.upgrades = ['magnet']
    expect(hasAbility(p, 'magnet')).toBe(true)
    expect(hasAbility(p, 'shield')).toBe(false)
  })

  it('loseNewest takes the top of the list, or nothing from an empty one', () => {
    const p = createGame(1).player
    p.upgrades = ['rapid', 'double']
    expect(loseNewest(p)).toBe('double')
    expect(p.upgrades).toEqual(['rapid'])
    p.upgrades = []
    expect(loseNewest(p)).toBe(null)
  })
})

describe('grant', () => {
  it('puts boosts on top of the list', () => {
    const g = createGame(1)
    const events: GameEvent[] = []
    grant(g, 'rapid', events)
    grant(g, 'double', events)
    expect(g.player.upgrades).toEqual(['rapid', 'double'])
    expect(events.filter((e) => e.type === 'upgradeGained').length).toBe(2)
  })

  it('health adds the crate amount, capped at the most, and leaves the list alone', () => {
    const g = createGame(1)
    g.player.upgrades = ['rapid']
    g.player.health = 50
    grant(g, 'health', [])
    expect(g.player.health).toBe(50 + CONFIG.health.crate)
    g.player.health = CONFIG.health.max - 5
    grant(g, 'health', [])
    expect(g.player.health).toBe(CONFIG.health.max)
    expect(g.player.upgrades).toEqual(['rapid'])
  })

  it('buddy sets the buddy timer and leaves the list alone', () => {
    const g = createGame(1)
    grant(g, 'buddy', [])
    expect(g.player.buddyTime).toBe(CONFIG.buddyTime)
    expect(g.player.upgrades).toEqual([])
  })

  it('an upgrade at its limit does nothing and adds nothing to the list', () => {
    const g = createGame(1)
    g.player.upgrades = Array(CONFIG.rapidFireMax).fill('rapid')
    grant(g, 'rapid', [])
    expect(g.player.upgrades.length).toBe(CONFIG.rapidFireMax)
  })
})

describe('canUse', () => {
  it('refuses rapid fire at its limit', () => {
    const p = createGame(1).player
    expect(canUse(p, 'rapid')).toBe(true)
    p.upgrades = Array(CONFIG.rapidFireMax).fill('rapid')
    expect(canUse(p, 'rapid')).toBe(false)
  })

  it('refuses double dart at its limit', () => {
    const p = createGame(1).player
    p.upgrades = Array(CONFIG.dartCountMax - 1).fill('double')
    expect(canUse(p, 'double')).toBe(false)
  })

  it('refuses health at full health', () => {
    const p = createGame(1).player
    expect(canUse(p, 'health')).toBe(false)
    p.health = CONFIG.health.max - 1
    expect(canUse(p, 'health')).toBe(true)
  })

  it('refuses an ability already held', () => {
    const p = createGame(1).player
    expect(canUse(p, 'shield')).toBe(true)
    p.upgrades = ['shield']
    expect(canUse(p, 'shield')).toBe(false)
  })

  it('always allows the buddy', () => {
    const p = createGame(1).player
    p.buddyTime = 5
    expect(canUse(p, 'buddy')).toBe(true)
  })
})
