import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { createGame, step } from './game'
import type { Enemy, GameEvent, GameState, Input, Steer } from './types'

/** Advance `seconds` of game time. `first` applies to the first step only. */
function run(state: GameState, seconds: number, first: Input = { steer: 0 }): GameEvent[] {
  const events: GameEvent[] = []
  const steps = Math.round(seconds / CONFIG.step)
  for (let i = 0; i < steps; i++) step(state, i === 0 ? first : { steer: 0 }, events)
  return events
}

function toaster(id: number, lane: number, z: number, hp = 3): Enemy {
  return { id, kind: 'toaster', lane, z, hp, maxHp: 3, flash: 0, state: 'walk', timer: 0, shots: 0, fromLane: lane }
}

/** A game with no toasters arriving on their own. */
function quietGame(seed = 1): GameState {
  const g = createGame(seed)
  g.spawnTimer = 999
  g.crateTimer = 999
  return g
}

describe('createGame', () => {
  it('starts in the middle lane with full health and no upgrades', () => {
    const g = createGame(1)
    expect(g.player.lane).toBe(1)
    expect(g.player.health).toBe(CONFIG.health.max)
    expect(g.player.upgrades).toEqual([])
    expect(g.over).toBe(false)
  })
})

describe('steering', () => {
  it('steers one lane and counts as there at once', () => {
    const g = createGame(1)
    step(g, { steer: 1 }, [])
    expect(g.player.lane).toBe(2)
    expect(g.player.slide).toBeLessThan(1)
  })

  it('ignores steering off either edge and queues nothing', () => {
    const g = createGame(1)
    run(g, 0.2, { steer: 1 })
    run(g, 0.2, { steer: 1 })
    expect(g.player.lane).toBe(2)
    expect(g.player.queued).toBe(0)
  })

  it('remembers one move made during a slide', () => {
    const g = createGame(1)
    g.player.lane = 0
    g.player.fromLane = 0
    step(g, { steer: 1 }, [])
    step(g, { steer: 1 }, [])
    expect(g.player.lane).toBe(1)
    run(g, 0.3)
    expect(g.player.lane).toBe(2)
  })
})

describe('darts', () => {
  it('fires up the player lane at the fire interval', () => {
    const g = quietGame()
    const fired = run(g, 1).filter((e) => e.type === 'dartFired')
    expect(fired.length).toBe(Math.floor(1 / CONFIG.fireInterval) + 1)
    expect(fired.every((e) => e.type === 'dartFired' && e.lane === 1)).toBe(true)
  })

  it('a dart damages the nearest enemy in its lane only', () => {
    const g = quietGame()
    g.enemies.push(toaster(90, 1, 8), toaster(91, 1, 14), toaster(92, 0, 6))
    const events = run(g, 0.3)
    expect(events.find((e) => e.type === 'enemyHit')).toMatchObject({ id: 90 })
    expect(g.enemies.find((e) => e.id === 91)!.hp).toBe(3)
    expect(g.enemies.find((e) => e.id === 92)!.hp).toBe(3)
  })

  it('a fast dart cannot skip through an enemy', () => {
    const g = quietGame()
    g.player.fireCooldown = 999
    g.darts.push({ id: 1, lane: 1, z: 9.9, dx: 0, weapon: 'dart', pierced: [] })
    g.enemies.push(toaster(90, 1, 10.2))
    step(g, { steer: 0 }, [])
    expect(g.enemies[0].hp).toBe(2)
    expect(g.darts.length).toBe(0)
  })

  it('defeating an enemy scores and removes it', () => {
    const g = quietGame()
    g.enemies.push(toaster(90, 1, 5, 1))
    const events = run(g, 0.3)
    expect(events.some((e) => e.type === 'enemyDefeated')).toBe(true)
    expect(g.score).toBe(CONFIG.enemies.toaster.points)
    expect(g.enemies.length).toBe(0)
  })
})

describe('health', () => {
  it('an enemy reaching the line costs line damage, in any lane', () => {
    const g = quietGame()
    g.enemies.push(toaster(90, 0, 0.01))
    step(g, { steer: 0 }, [])
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.line)
    expect(g.enemies.length).toBe(0)
  })

  it('several enemies arriving together cost one hit', () => {
    const g = quietGame()
    g.enemies.push(toaster(90, 0, 0.01), toaster(92, 2, 0.01))
    step(g, { steer: 0 }, [])
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.line)
    expect(g.enemies.length).toBe(0)
  })

  it('ends at zero health and then stands still', () => {
    const g = quietGame()
    g.player.health = CONFIG.health.line
    g.enemies.push(toaster(90, 0, 0.01))
    const events: GameEvent[] = []
    step(g, { steer: 0 }, events)
    expect(g.over).toBe(true)
    expect(events.some((e) => e.type === 'gameOver')).toBe(true)
    const time = g.time
    step(g, { steer: 1 }, [])
    expect(g.time).toBe(time)
    expect(g.player.lane).toBe(1)
  })
})

describe('spawning', () => {
  it('spawns toasters at the far end, within lanes, and never above the cap', () => {
    const g = createGame(7)
    g.player.fireCooldown = 1e9
    g.player.safe = 1e9
    step(g, { steer: 0 }, [])
    g.spawnTimer = 0
    step(g, { steer: 0 }, [])
    expect(g.enemies.length).toBeGreaterThan(0)
    expect(g.enemies[g.enemies.length - 1].z).toBeGreaterThan(CONFIG.roadLength - 1)
    run(g, 120)
    expect(g.enemies.length).toBeGreaterThan(0)
    expect(g.enemies.length).toBeLessThanOrEqual(CONFIG.maxEnemies)
    for (const e of g.enemies) {
      expect(e.lane).toBeGreaterThanOrEqual(0)
      expect(e.lane).toBeLessThan(CONFIG.lanes)
    }
  })

  it('the same seed and inputs give the same game', () => {
    const a = createGame(5)
    const b = createGame(5)
    for (let i = 0; i < 1200; i++) {
      const steer = (i % 97 === 0 ? 1 : i % 61 === 0 ? -1 : 0) as Steer
      step(a, { steer }, [])
      step(b, { steer }, [])
    }
    expect(a).toEqual(b)
    expect(a.enemies.length + a.score).toBeGreaterThan(0)
  })
})
