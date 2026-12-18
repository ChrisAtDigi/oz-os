import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { enemyDamaged, newEnemy } from './enemies'
import { createGame, step } from './game'
import type { Enemy, GameEvent, GameState, Input, Projectile } from './types'

/** A game where nothing arrives on its own and Sarge does not fire. */
function quietGame(): GameState {
  const g = createGame(1)
  g.spawnTimer = 1e9
  g.crateTimer = 1e9
  g.player.fireCooldown = 1e9
  return g
}

interface Timed {
  at: number
  event: GameEvent
}

/** Step until `until` returns true or `seconds` pass, recording every event with the time it happened. */
function runUntil(state: GameState, seconds: number, until: (e: GameEvent) => boolean = () => false, input?: Input): Timed[] {
  const seen: Timed[] = []
  for (let i = 0; i < Math.round(seconds / CONFIG.step); i++) {
    const events: GameEvent[] = []
    step(state, i === 0 && input ? input : { steer: 0 }, events)
    for (const event of events) seen.push({ at: state.time, event })
    if (events.some(until)) break
  }
  return seen
}

function microwave(g: GameState, lane: number, z: number): Enemy {
  const m = newEnemy(g, 'microwave', lane, z)
  g.enemies.push(m)
  return m
}

function popcorn(id: number, lane: number, z: number): Projectile {
  return { id, kind: 'popcorn', lane, z, age: 0 }
}

describe('microwaves', () => {
  it('a microwave stops, warns at least minTell, then fires down its lane', () => {
    const g = quietGame()
    g.player.safe = 1e9
    const m = microwave(g, 1, CONFIG.roadLength)
    const seen = runUntil(g, 20, (e) => e.type === 'shotFired')
    const warned = seen.find((s) => s.event.type === 'shotWarned')!
    const fired = seen.find((s) => s.event.type === 'shotFired')!
    expect(warned.event).toEqual({ type: 'shotWarned', id: m.id, lane: 1 })
    expect(fired.event).toEqual(expect.objectContaining({ type: 'shotFired', kind: 'popcorn', lane: 1 }))
    expect(fired.at - warned.at).toBeGreaterThanOrEqual(CONFIG.shooting.minTell - 1e-6)
    expect(fired.at - warned.at).toBeCloseTo(CONFIG.shooting.tell, 1)
    // Stopped at its mark, and stood still through the tell.
    expect(m.z).toBeLessThanOrEqual(CONFIG.enemies.microwave.stopAt)
    expect(m.z).toBeGreaterThan(CONFIG.enemies.microwave.stopAt - 0.2)
    expect(g.projectiles).toHaveLength(1)
    expect(g.projectiles[0]).toEqual(expect.objectContaining({ kind: 'popcorn', lane: 1 }))
  })

  it('it sidesteps into Sarge’s lane first', () => {
    const g = quietGame()
    g.player.safe = 1e9
    g.player.lane = g.player.fromLane = 2
    const m = microwave(g, 0, CONFIG.enemies.microwave.stopAt + 0.01)
    let sidestepped = false
    const seen: Timed[] = []
    for (let i = 0; i < Math.round(5 / CONFIG.step) && !seen.some((s) => s.event.type === 'shotWarned'); i++) {
      const events: GameEvent[] = []
      step(g, { steer: 0 }, events)
      if (m.state === 'sidestep') sidestepped = true
      for (const event of events) seen.push({ at: g.time, event })
    }
    expect(sidestepped).toBe(true)
    const warned = seen.find((s) => s.event.type === 'shotWarned')!
    expect(warned.event).toEqual({ type: 'shotWarned', id: m.id, lane: 2 })
    expect(m.lane).toBe(2)
    expect(warned.at).toBeGreaterThanOrEqual(CONFIG.shooting.sidestep)
  })

  it('fires its shots, then walks on', () => {
    const g = quietGame()
    g.player.safe = 1e9
    const m = microwave(g, 1, CONFIG.enemies.microwave.stopAt + 0.01)
    const seen = runUntil(g, 15)
    expect(seen.filter((s) => s.event.type === 'shotFired')).toHaveLength(CONFIG.enemies.microwave.shots)
    expect(seen.filter((s) => s.event.type === 'shotWarned')).toHaveLength(CONFIG.enemies.microwave.shots)
    // It left the road at Sarge's line after its last shot.
    expect(g.enemies.some((e) => e.id === m.id)).toBe(false)
  })

  it('killing it mid-tell cancels the shot', () => {
    const g = quietGame()
    const m = microwave(g, 1, CONFIG.enemies.microwave.stopAt + 0.01)
    runUntil(g, 5, (e) => e.type === 'shotWarned')
    expect(m.state).toBe('tell')
    enemyDamaged(g, m, m.hp, [])
    const after = runUntil(g, 3)
    expect(after.some((s) => s.event.type === 'shotFired')).toBe(false)
    expect(g.projectiles).toHaveLength(0)
    expect(g.player.health).toBe(CONFIG.health.max)
  })

  it('the warning is never shorter than minTell at any lap', () => {
    for (const stage of [1, 6, 11, 26, 101]) {
      const g = quietGame()
      g.stage = stage
      g.player.safe = 1e9
      microwave(g, 1, CONFIG.enemies.microwave.stopAt + 0.01)
      const seen = runUntil(g, 5, (e) => e.type === 'shotFired')
      const warned = seen.find((s) => s.event.type === 'shotWarned')!
      const fired = seen.find((s) => s.event.type === 'shotFired')!
      expect(fired.at - warned.at).toBeGreaterThanOrEqual(CONFIG.shooting.minTell - 1e-6)
    }
  })
})

describe('projectiles', () => {
  it('popcorn hurts Sarge only in its lane', () => {
    const g = quietGame()
    g.projectiles.push(popcorn(90, 1, 1))
    const seen = runUntil(g, 0.5)
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.projectile)
    expect(seen.map((s) => s.event)).toContainEqual(expect.objectContaining({ type: 'damaged', source: 'projectile' }))
    expect(g.projectiles).toHaveLength(0)

    const h = quietGame()
    h.projectiles.push(popcorn(91, 0, 1))
    runUntil(h, 0.5)
    expect(h.player.health).toBe(CONFIG.health.max)
    expect(h.projectiles).toHaveLength(0)
  })

  it('a dodged projectile does nothing', () => {
    const g = quietGame()
    microwave(g, 1, CONFIG.enemies.microwave.stopAt + 0.01)
    runUntil(g, 5, (e) => e.type === 'shotFired')
    // Out of the lane as soon as the shot leaves.
    runUntil(g, 0.1, () => false, { steer: -1 })
    const shot = g.projectiles[0]
    expect(shot.lane).toBe(1)
    // Long enough for the popcorn to land, not for the next shot to follow Sarge across.
    const travel = shot.z / CONFIG.projectiles.popcorn.speed
    runUntil(g, travel + 0.1)
    expect(g.projectiles.some((p) => p.id === shot.id)).toBe(false)
    expect(g.player.health).toBe(CONFIG.health.max)
  })

  it('ducking avoids popcorn', () => {
    const g = quietGame()
    g.projectiles.push(popcorn(93, 1, 1))
    runUntil(g, 0.5, () => false, { steer: 0, duck: true })
    expect(g.player.health).toBe(CONFIG.health.max)
    expect(g.projectiles).toHaveLength(0)
  })

  it('jumping does not avoid popcorn', () => {
    const g = quietGame()
    g.projectiles.push(popcorn(94, 1, 1))
    runUntil(g, 0.5, () => false, { steer: 0, jump: true })
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.projectile)
  })

  it('darts fly through projectiles', () => {
    const g = quietGame()
    g.player.safe = 1e9
    g.projectiles.push(popcorn(92, 1, 6))
    g.player.fireCooldown = 0
    runUntil(g, 0.05)
    expect(g.projectiles.find((p) => p.id === 92)).toBeDefined()
    expect(g.darts.length).toBeGreaterThan(0)
  })
})
