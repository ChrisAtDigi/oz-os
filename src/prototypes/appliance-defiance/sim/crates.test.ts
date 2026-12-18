import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { buddyLane, createGame, step } from './game'
import { dartCount, fireLevel } from './upgrades'
import type { Crate, Enemy, GameEvent, GameState, Input, UpgradeKind } from './types'

function run(state: GameState, seconds: number, first: Input = { steer: 0 }): GameEvent[] {
  const events: GameEvent[] = []
  const steps = Math.round(seconds / CONFIG.step)
  for (let i = 0; i < steps; i++) step(state, i === 0 ? first : { steer: 0 }, events)
  return events
}

function crate(id: number, lane: number, z: number, upgrade: UpgradeKind, hits = 1): Crate {
  return { id, lane, z, hits, upgrade, flash: 0 }
}

function toaster(id: number, lane: number, z: number, hp = 3): Enemy {
  return { id, kind: 'toaster', lane, z, hp, maxHp: 3, flash: 0, state: 'walk', timer: 0, shots: 0, fromLane: lane }
}

/** A game where nothing arrives on its own. */
function quietGame(): GameState {
  const g = createGame(1)
  g.spawnTimer = 1e9
  g.crateTimer = 1e9
  return g
}

/** Open a crate of this kind by putting it right in front of Sarge. */
function open(g: GameState, upgrade: UpgradeKind): GameEvent[] {
  g.crates.push(crate(g.nextId++, g.player.lane, 3, upgrade))
  return run(g, 0.6)
}

describe('crates on the road', () => {
  it('scroll down with the scenery', () => {
    const g = quietGame()
    g.player.fireCooldown = 1e9
    g.crates.push(crate(50, 0, 20, 'rapid', 5))
    run(g, 1)
    expect(g.crates[0].z).toBeCloseTo(20 - CONFIG.scrollSpeed, 1)
  })

  it('are lost without harm at the line', () => {
    const g = quietGame()
    g.player.fireCooldown = 1e9
    g.crates.push(crate(50, 1, 0.01, 'rapid', 5))
    step(g, { steer: 0 }, [])
    expect(g.crates.length).toBe(0)
    expect(g.player.health).toBe(CONFIG.health.max)
    expect(g.player.upgrades).toEqual([])
  })

  it('take a hit from a dart in their lane', () => {
    const g = quietGame()
    g.crates.push(crate(50, 1, 4, 'rapid', 5))
    const events = run(g, 0.2)
    expect(g.crates[0].hits).toBe(4)
    expect(events.find((e) => e.type === 'crateHit')).toMatchObject({ id: 50 })
  })

  it('shield an enemy behind them', () => {
    const g = quietGame()
    g.crates.push(crate(50, 1, 5, 'rapid', 9))
    g.enemies.push(toaster(90, 1, 9))
    run(g, 0.25)
    expect(g.crates[0].hits).toBe(8)
    expect(g.enemies[0].hp).toBe(3)
  })

  it('do not shield an enemy in front of them', () => {
    const g = quietGame()
    g.crates.push(crate(50, 1, 9, 'rapid', 9))
    g.enemies.push(toaster(90, 1, 5))
    run(g, 0.25)
    expect(g.crates[0].hits).toBe(9)
    expect(g.enemies[0].hp).toBe(2)
  })

  it('are overtaken by enemies, which are not blocked', () => {
    const g = quietGame()
    g.player.fireCooldown = 1e9
    g.crates.push(crate(50, 1, 20, 'rapid', 9))
    g.enemies.push(toaster(90, 1, 22))
    run(g, 3)
    expect(g.enemies[0].z).toBeLessThan(g.crates[0].z)
  })

  it('open at zero hits and give the upgrade at once', () => {
    const g = quietGame()
    const events = open(g, 'rapid')
    expect(g.crates.length).toBe(0)
    expect(fireLevel(g.player)).toBe(1)
    expect(events.find((e) => e.type === 'crateOpened')).toMatchObject({ upgrade: 'rapid', lane: 1 })
    expect(events.some((e) => e.type === 'upgradeGained' && e.upgrade === 'rapid')).toBe(true)
  })
})

describe('rapid fire', () => {
  it('fires faster with each step', () => {
    const slow = quietGame()
    const fast = quietGame()
    fast.player.upgrades = Array(CONFIG.rapidFireMax).fill('rapid')
    const count = (g: GameState) => run(g, 2).filter((e) => e.type === 'dartFired').length
    expect(count(fast)).toBeGreaterThan(count(slow))
  })

  it('stops at four steps', () => {
    const g = quietGame()
    for (let i = 0; i < 6; i++) open(g, 'rapid')
    expect(CONFIG.rapidFireMax).toBe(4)
    expect(fireLevel(g.player)).toBe(4)
    expect(g.player.upgrades.length).toBe(4)
  })
})

describe('double dart', () => {
  it('adds a dart per volley, up to three', () => {
    const g = quietGame()
    open(g, 'double')
    expect(dartCount(g.player)).toBe(2)
    for (let i = 0; i < 4; i++) open(g, 'double')
    expect(dartCount(g.player)).toBe(3)
    expect(g.player.upgrades.length).toBe(2)
  })

  it('fires the darts side by side in the same lane', () => {
    const g = quietGame()
    g.player.upgrades = ['double', 'double']
    step(g, { steer: 0 }, [])
    expect(g.darts.length).toBe(3)
    expect(g.darts.every((d) => d.lane === 1)).toBe(true)
    expect(new Set(g.darts.map((d) => d.dx)).size).toBe(3)
    expect(g.darts.reduce((sum, d) => sum + d.dx, 0)).toBeCloseTo(0)
  })

  it('lets every dart in the volley hit', () => {
    const g = quietGame()
    g.player.upgrades = ['double']
    g.enemies.push(toaster(90, 1, 4))
    run(g, 0.15)
    expect(g.enemies[0].hp).toBe(1)
  })

  it('passes spare darts on to the next enemy', () => {
    const g = quietGame()
    g.player.upgrades = ['double', 'double']
    g.enemies.push(toaster(90, 1, 3, 1), toaster(91, 1, 3.4, 3))
    run(g, 0.15)
    expect(g.enemies.length).toBe(1)
    expect(g.enemies[0]).toMatchObject({ id: 91, hp: 1 })
  })
})

describe('buddy', () => {
  it('joins for fifteen seconds and then leaves', () => {
    const g = quietGame()
    open(g, 'buddy')
    expect(CONFIG.buddyTime).toBe(15)
    expect(g.player.buddyTime).toBeGreaterThan(14)
    run(g, 15)
    expect(g.player.buddyTime).toBe(0)
    const late = run(g, 1).filter((e) => e.type === 'dartFired' && e.by === 'buddy')
    expect(late.length).toBe(0)
  })

  it('stands in a neighbouring lane and follows Sarge', () => {
    const g = quietGame()
    expect(Math.abs(buddyLane(g.player) - g.player.lane)).toBe(1)
    for (const lane of [0, 1, 2]) {
      g.player.lane = lane
      const b = buddyLane(g.player)
      expect(Math.abs(b - lane)).toBe(1)
      expect(b).toBeGreaterThanOrEqual(0)
      expect(b).toBeLessThan(CONFIG.lanes)
    }
  })

  it('fires up its own lane', () => {
    const g = quietGame()
    g.player.buddyTime = CONFIG.buddyTime
    const lane = buddyLane(g.player)
    g.enemies.push(toaster(90, lane, 5))
    const events = run(g, 0.4)
    expect(events.some((e) => e.type === 'dartFired' && e.by === 'buddy' && e.lane === lane)).toBe(true)
    expect(g.enemies[0].hp).toBeLessThan(3)
  })

  it('a second crate resets the timer instead of adding another', () => {
    const g = quietGame()
    open(g, 'buddy')
    run(g, 10)
    open(g, 'buddy')
    expect(g.player.buddyTime).toBeGreaterThan(14)
    expect(g.player.buddyTime).toBeLessThanOrEqual(15)
  })
})

describe('health crate', () => {
  it('restores health and goes on no list', () => {
    const g = quietGame()
    g.player.health = 40
    open(g, 'health')
    expect(g.player.health).toBe(40 + CONFIG.health.crate)
    expect(g.player.upgrades).toEqual([])
  })

  it('never goes above the most', () => {
    const g = quietGame()
    g.player.health = CONFIG.health.max - 10
    open(g, 'health')
    expect(g.player.health).toBe(CONFIG.health.max)
  })
})

describe('crates arriving', () => {
  it('never land on a hole in their lane', () => {
    const g = quietGame()
    g.holeTimer = 1e9
    g.player.fireCooldown = 1e9
    // Holes just arrived in lanes 0 and 2: the crate must go in lane 1.
    g.holes.push(
      { id: 90, lane: 0, z: CONFIG.roadLength - 0.3, length: CONFIG.holes.length, sprung: false },
      { id: 91, lane: 2, z: CONFIG.roadLength - 1, length: CONFIG.holes.length, sprung: false }
    )
    g.crateTimer = 0
    run(g, CONFIG.step)
    expect(g.crates.map((c) => c.lane)).toEqual([1])
  })

  it('appear at the far end, and no new enemy is ever hidden behind one', () => {
    const g = createGame(11)
    g.player.fireCooldown = 1e9
    g.player.safe = 1e9
    const kinds = new Set<UpgradeKind>()
    let seen = 0
    const known = new Set<number>()
    for (let i = 0; i < 180 / CONFIG.step; i++) {
      step(g, { steer: 0 }, [])
      for (const c of g.crates) {
        if (known.has(c.id)) continue
        known.add(c.id)
        seen++
        kinds.add(c.upgrade)
        expect(c.z).toBeGreaterThan(CONFIG.roadLength - 1)
        expect(c.lane).toBeGreaterThanOrEqual(0)
        expect(c.lane).toBeLessThan(CONFIG.lanes)
        // Nothing is standing where the crate appears.
        expect(g.enemies.some((e) => e.lane === c.lane && e.z > CONFIG.roadLength - CONFIG.crateClearance)).toBe(false)
      }
      for (const e of g.enemies) {
        if (e.z < CONFIG.roadLength - 0.01) continue
        // Just arrived: there must be no crate close in front of it in its lane.
        expect(g.crates.some((c) => c.lane === e.lane && c.z > CONFIG.roadLength - CONFIG.crateClearance)).toBe(false)
      }
    }
    expect(seen).toBeGreaterThan(8)
    expect(kinds.size).toBeGreaterThan(1)
  })

  it('do not offer health when health is full', () => {
    // A seed whose 34 crates happen to include every rare kind (dash and magnet weigh 1 in about 14).
    const g = createGame(4)
    g.player.fireCooldown = 1e9
    g.player.safe = 1e9
    const kinds = new Set<UpgradeKind>()
    for (let i = 0; i < 240 / CONFIG.step; i++) {
      step(g, { steer: 0 }, [])
      for (const c of g.crates) kinds.add(c.upgrade)
    }
    expect(kinds.has('health')).toBe(false)
    // Everything else turns up in time.
    expect(kinds.size).toBe(Object.keys(CONFIG.crateWeights).length - 1)
  })

  it('offer health more often when health is low', () => {
    const share = (health: number) => {
      const g = createGame(9)
      g.player.fireCooldown = 1e9
      g.player.safe = 1e9
      g.player.health = health
      const known = new Map<number, UpgradeKind>()
      for (let i = 0; i < 1200 / CONFIG.step; i++) {
        g.player.safe = 1e9
        step(g, { steer: 0 }, [])
        for (const c of g.crates) known.set(c.id, c.upgrade)
      }
      const kinds = [...known.values()]
      return kinds.filter((k) => k === 'health').length / kinds.length
    }
    const low = share(10)
    const high = share(CONFIG.health.max - 10)
    expect(high).toBeGreaterThan(0)
    expect(low).toBeGreaterThan(high * 1.4)
  })
})
