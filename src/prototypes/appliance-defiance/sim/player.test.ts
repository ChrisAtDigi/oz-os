import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { hurt } from './damage'
import { newEnemy } from './enemies'
import { createGame, fireInterval, step } from './game'
import type { Crate, Enemy, GameEvent, GameState, Input, UpgradeKind, WeaponKind } from './types'

/** A game where nothing arrives on its own. Sarge fires at once unless told otherwise. */
function quietGame(upgrades: UpgradeKind[] = []): GameState {
  const g = createGame(1)
  g.spawnTimer = 1e9
  g.crateTimer = 1e9
  g.holeTimer = 1e9
  g.player.upgrades = upgrades
  return g
}

function run(state: GameState, seconds: number, first: Input = { steer: 0 }): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < Math.round(seconds / CONFIG.step); i++) step(state, i === 0 ? first : { steer: 0 }, events)
  return events
}

function toaster(g: GameState, lane: number, z: number, hp = 3): Enemy {
  const e = newEnemy(g, 'toaster', lane, z)
  e.hp = e.maxHp = hp
  g.enemies.push(e)
  return e
}

function crate(g: GameState, lane: number, z: number, hits: number, upgrade: UpgradeKind = 'buddy'): Crate {
  const c = { id: g.nextId++, lane, z, hits, upgrade, flash: 0 }
  g.crates.push(c)
  return c
}

/** Fire exactly one volley: step once, then stop Sarge firing again. */
function oneVolley(g: GameState): GameEvent[] {
  const events: GameEvent[] = []
  step(g, { steer: 0 }, events)
  g.player.fireCooldown = 1e9
  return events
}

describe('weapons', () => {
  it('the spread fires one band up Sarge’s lane and each neighbouring lane', () => {
    const g = quietGame(['spread'])
    oneVolley(g)
    expect(g.darts.map((d) => d.lane).sort()).toEqual([0, 1, 2])
    expect(g.darts.every((d) => d.weapon === 'spread')).toBe(true)
  })

  it('the spread at the edge fires only into lanes that exist', () => {
    const g = quietGame(['spread'])
    g.player.lane = g.player.fromLane = 0
    oneVolley(g)
    expect(g.darts.map((d) => d.lane).sort()).toEqual([0, 1])
  })

  it('the water stream passes through every appliance in the lane, hurting each once', () => {
    const g = quietGame(['water'])
    const near = toaster(g, 1, 6)
    const far = toaster(g, 1, 9)
    oneVolley(g)
    run(g, 0.5)
    expect(near.hp).toBeCloseTo(3 - CONFIG.weapons.water.damage)
    expect(far.hp).toBeCloseTo(3 - CONFIG.weapons.water.damage)
  })

  it('the water stream wets crates as it passes, at its own damage', () => {
    const g = quietGame(['water'])
    const c = crate(g, 1, 5, 4)
    const behind = toaster(g, 1, 8)
    oneVolley(g)
    run(g, 0.5)
    expect(c.hits).toBeCloseTo(4 - CONFIG.weapons.water.damage)
    expect(behind.hp).toBeCloseTo(3 - CONFIG.weapons.water.damage)
  })

  it('a bomb lands on the first target and hurts appliances and crates around it, never Sarge', () => {
    const g = quietGame(['bomb'])
    g.player.health = 50
    const target = toaster(g, 1, 3, 10)
    const beside = toaster(g, 0, 3.5, 10)
    const far = toaster(g, 1, 12, 10)
    const c = crate(g, 2, 3, 9)
    oneVolley(g)
    const events = run(g, 0.5)
    expect(events.filter((e) => e.type === 'bombLanded')).toEqual([{ type: 'bombLanded', lane: 1, z: expect.any(Number) }])
    expect(target.hp).toBe(10 - CONFIG.weapons.bomb.damage)
    expect(beside.hp).toBe(10 - CONFIG.weapons.bomb.damage)
    expect(far.hp).toBe(10)
    expect(c.hits).toBe(9 - CONFIG.weapons.bomb.damage)
    expect(g.player.health).toBe(50)
    expect(events.some((e) => e.type === 'damaged')).toBe(false)
  })

  it('a bomb sets off a kettle it destroys', () => {
    const g = quietGame(['bomb'])
    g.player.safe = 1e9
    const kettle = newEnemy(g, 'kettle', 1, 8)
    kettle.hp = 1
    g.enemies.push(kettle)
    oneVolley(g)
    const events = run(g, 0.8)
    expect(events.some((e) => e.type === 'blast')).toBe(true)
  })

  it('rapid fire speeds up every weapon', () => {
    const weapons: { list: UpgradeKind[]; base: number }[] = [
      { list: [], base: CONFIG.fireInterval },
      { list: ['spread'], base: CONFIG.weapons.spread.interval },
      { list: ['water'], base: CONFIG.weapons.water.interval },
      { list: ['bomb'], base: CONFIG.weapons.bomb.interval },
    ]
    for (const { list, base } of weapons) {
      const p = quietGame([...list, 'rapid', 'rapid']).player
      expect(fireInterval(p)).toBeCloseTo(base * CONFIG.rapidFireFactor ** 2)
    }
  })

  it('double dart only affects darts', () => {
    const darts = quietGame(['double', 'double'])
    oneVolley(darts)
    expect(darts.darts).toHaveLength(3)
    const spread = quietGame(['double', 'double', 'spread'])
    oneVolley(spread)
    expect(spread.darts).toHaveLength(3)
    expect(new Set(spread.darts.map((d) => d.lane)).size).toBe(3)
    const water = quietGame(['double', 'water'])
    oneVolley(water)
    expect(water.darts).toHaveLength(1)
  })

  it('losing the weapon mid-volley leaves darts in flight alone, and the next volley uses the weapon underneath', () => {
    const g = quietGame(['water', 'spread'])
    oneVolley(g)
    const inFlight = g.darts.map((d) => d.id)
    expect(inFlight).toHaveLength(3)
    hurt(g, 10, 'projectile', [])
    expect(g.player.upgrades).toEqual(['water'])
    step(g, { steer: 0 }, [])
    expect(g.darts.filter((d) => inFlight.includes(d.id)).every((d) => d.weapon === 'spread')).toBe(true)
    expect(g.darts.filter((d) => inFlight.includes(d.id))).toHaveLength(3)
    g.player.fireCooldown = 0
    step(g, { steer: 0 }, [])
    const fresh = g.darts.filter((d) => !inFlight.includes(d.id))
    expect(fresh.map((d) => d.weapon as WeaponKind)).toEqual(['water'])
  })

  it('the buddy fires plain darts whatever Sarge holds', () => {
    const g = quietGame(['bomb'])
    g.player.buddyTime = 5
    g.player.fireCooldown = 1e9
    step(g, { steer: 0 }, [])
    expect(g.darts.map((d) => d.weapon)).toEqual(['dart'])
  })
})

describe('abilities', () => {
  it('magnet halves crate hits, rounded up', () => {
    for (const [hits, needed] of [
      [5, 3],
      [6, 3],
      [7, 4],
    ]) {
      const g = quietGame(['magnet'])
      const c = crate(g, 1, 12, hits)
      let darts = 0
      for (let i = 0; i < 600 && g.crates.includes(c); i++) {
        const events: GameEvent[] = []
        step(g, { steer: 0 }, events)
        darts += events.filter((e) => e.type === 'crateHit').length
      }
      expect(g.crates.includes(c)).toBe(false)
      expect(darts).toBe(needed)
    }
  })

  it('without the magnet a crate takes every hit', () => {
    const g = quietGame()
    const c = crate(g, 1, 12, 5)
    let darts = 0
    for (let i = 0; i < 600 && g.crates.includes(c); i++) {
      const events: GameEvent[] = []
      step(g, { steer: 0 }, events)
      darts += events.filter((e) => e.type === 'crateHit').length
    }
    expect(darts).toBe(5)
  })

  it('dash moves a lane at once and grants safety, then waits for its recharge', () => {
    const g = quietGame(['dash'])
    g.player.fireCooldown = 1e9
    const events: GameEvent[] = []
    step(g, { steer: 1, dash: 1 }, events)
    expect(g.player.lane).toBe(2)
    expect(g.player.slide).toBe(1)
    expect(events).toContainEqual({ type: 'dashed', lane: 2 })
    expect(g.player.safe).toBeGreaterThanOrEqual(CONFIG.dash.time - CONFIG.step * 1.5)
    expect(g.player.dashCooldown).toBeCloseTo(CONFIG.dash.cooldown, 1)
    // A hit just after the dash costs nothing.
    hurt(g, 20, 'line', [])
    expect(g.player.health).toBe(CONFIG.health.max)

    // While recharging, a dash press is an ordinary steer.
    run(g, 0.5)
    const again: GameEvent[] = []
    step(g, { steer: -1, dash: -1 }, again)
    expect(again.some((e) => e.type === 'dashed')).toBe(false)
    run(g, 0.3)
    expect(g.player.lane).toBe(1)

    run(g, CONFIG.dash.cooldown)
    const ready: GameEvent[] = []
    step(g, { steer: -1, dash: -1 }, ready)
    expect(ready).toContainEqual({ type: 'dashed', lane: 0 })
  })

  it('dash does nothing without the ability', () => {
    const g = quietGame()
    const events: GameEvent[] = []
    step(g, { steer: 0, dash: 1 }, events)
    run(g, 0.3)
    expect(g.player.lane).toBe(1)
    expect(g.player.safe).toBe(0)
    expect(events.some((e) => e.type === 'dashed')).toBe(false)
  })

  it('a dash off the edge of the road does nothing', () => {
    const g = quietGame(['dash'])
    g.player.lane = g.player.fromLane = 2
    const events: GameEvent[] = []
    step(g, { steer: 1, dash: 1 }, events)
    expect(g.player.lane).toBe(2)
    expect(g.player.dashCooldown).toBe(0)
    expect(events.some((e) => e.type === 'dashed')).toBe(false)
  })

  it('a dash during a slide goes on from where the slide is heading', () => {
    const g = quietGame(['dash'])
    g.player.lane = g.player.fromLane = 0
    step(g, { steer: 1 }, [])
    expect(g.player.slide).toBeLessThan(1)
    step(g, { steer: 1, dash: 1 }, [])
    expect(g.player.lane).toBe(2)
    expect(g.player.slide).toBe(1)
  })

  it('a double tap from the middle lane rolls one lane, turning the first tap into the dash', () => {
    for (const gap of [CONFIG.step, CONFIG.slideTime + 0.05, CONFIG.dash.doubleTap]) {
      const g = quietGame(['dash'])
      g.player.fireCooldown = 1e9
      step(g, { steer: 1 }, [])
      for (let t = CONFIG.step; t < gap - 1e-9; t += CONFIG.step) step(g, { steer: 0 }, [])
      const events: GameEvent[] = []
      step(g, { steer: 1, dash: 1, double: true }, events)
      run(g, 0.3)
      expect(g.player.lane).toBe(2)
      expect(events).toContainEqual({ type: 'dashed', lane: 2 })
      expect(g.player.dashCooldown).toBeGreaterThan(CONFIG.dash.cooldown - 0.5)
      expect(g.player.safe).toBeGreaterThan(0)
    }
  })

  it('a double tap from an edge lane crosses one lane, not two', () => {
    const g = quietGame(['dash'])
    g.player.lane = g.player.fromLane = 0
    step(g, { steer: 1 }, [])
    step(g, { steer: 0 }, [])
    const events: GameEvent[] = []
    step(g, { steer: 1, dash: 1, double: true }, events)
    run(g, 0.3)
    expect(g.player.lane).toBe(1)
    expect(events).toContainEqual({ type: 'dashed', lane: 1 })
  })

  it('a double tap whose first tap was remembered during a slide dashes that remembered lane', () => {
    const g = quietGame(['dash'])
    g.player.lane = g.player.fromLane = 0
    step(g, { steer: 1 }, [])
    // Another tap the same way while sliding is remembered, then the double tap's second press.
    step(g, { steer: 1 }, [])
    expect(g.player.queued).toBe(1)
    const events: GameEvent[] = []
    step(g, { steer: 1, dash: 1, double: true }, events)
    run(g, 0.3)
    expect(g.player.lane).toBe(2)
    expect(events).toContainEqual({ type: 'dashed', lane: 2 })
  })
})
