import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { createGame, step } from './game'
import { holeUnderCrate } from './holes'
import type { GameEvent, GameState, Hole, Input } from './types'

function quietGame(): GameState {
  const g = createGame(1)
  g.spawnTimer = 1e9
  g.crateTimer = 1e9
  g.holeTimer = 1e9
  g.player.fireCooldown = 1e9
  return g
}

function run(state: GameState, seconds: number, first: Input = { steer: 0 }): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < Math.round(seconds / CONFIG.step); i++) step(state, i === 0 ? first : { steer: 0 }, events)
  return events
}

function hole(id: number, lane: number, z: number): Hole {
  return { id, lane, z, length: CONFIG.holes.length, sprung: false }
}

/** Seconds until a hole at `z` has rolled fully past Sarge's line. */
function past(z: number): number {
  return (z + CONFIG.holes.length) / CONFIG.scrollSpeed + 0.1
}

describe('holes', () => {
  it('a hole hurts a grounded Sarge in its lane once', () => {
    const g = quietGame()
    g.holes.push(hole(70, 1, 1))
    const events = run(g, past(1) + CONFIG.safeTime)
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.hole)
    expect(events.filter((e) => e.type === 'damaged')).toEqual([
      expect.objectContaining({ type: 'damaged', source: 'hole' }),
    ])
    expect(events).toContainEqual({ type: 'fellIn', lane: 1 })
    expect(g.holes).toHaveLength(0)
  })

  it('jumping clears a hole', () => {
    const g = quietGame()
    // Jump as the near edge reaches him: he is in the air while the hole passes under.
    g.holes.push(hole(71, 1, 0.1))
    const events = run(g, past(0.1), { steer: 0, jump: true })
    expect(g.player.health).toBe(CONFIG.health.max)
    expect(events.some((e) => e.type === 'fellIn')).toBe(false)
  })

  it('a jump timed a little early still clears it', () => {
    const g = quietGame()
    g.holes.push(hole(72, 1, 0.6))
    run(g, past(0.6), { steer: 0, jump: true })
    expect(g.player.health).toBe(CONFIG.health.max)
  })

  it('a hole in another lane does nothing', () => {
    const g = quietGame()
    g.holes.push(hole(73, 0, 1), hole(74, 2, 1))
    run(g, past(1))
    expect(g.player.health).toBe(CONFIG.health.max)
  })

  it('a hit while safe still uses the hole up', () => {
    const g = quietGame()
    g.player.safe = 0.3
    g.holes.push(hole(75, 1, 0))
    const events = run(g, past(0))
    expect(g.player.health).toBe(CONFIG.health.max)
    expect(events.some((e) => e.type === 'fellIn')).toBe(false)
  })

  it('holes never cover all three lanes at once', () => {
    const g = quietGame()
    // Two lanes already holed at the far end: a new hole may not take the third.
    g.holes.push(hole(76, 0, CONFIG.roadLength - 0.5), hole(77, 1, CONFIG.roadLength - 0.5))
    g.holeTimer = 0
    run(g, CONFIG.step)
    const far = g.holes.filter((h) => h.z > CONFIG.roadLength - CONFIG.holes.length * 2)
    expect(new Set(far.map((h) => h.lane)).size).toBeLessThan(CONFIG.lanes)
  })

  it('a seeded long run never covers all three lanes, nor overlaps two holes in a lane', () => {
    const g = createGame(9)
    g.player.safe = 1e9
    g.player.fireCooldown = 1e9
    g.spawnTimer = g.crateTimer = 1e9
    let spawned = 0
    const known = new Set<number>()
    for (let i = 0; i < Math.round(600 / CONFIG.step); i++) {
      step(g, { steer: 0 }, [])
      for (const h of g.holes) {
        if (!known.has(h.id)) {
          known.add(h.id)
          spawned++
        }
        for (const o of g.holes) {
          if (o.id === h.id || o.lane !== h.lane) continue
          expect(o.z + o.length <= h.z || h.z + h.length <= o.z).toBe(true)
        }
      }
      for (const z of g.holes.map((h) => h.z + 0.01)) {
        const lanes = new Set(g.holes.filter((h) => h.z <= z && z < h.z + h.length).map((h) => h.lane))
        expect(lanes.size).toBeLessThan(CONFIG.lanes)
      }
    }
    expect(spawned).toBeGreaterThan(40)
  })

  it('a hole never spawns under a crate in its lane', () => {
    const g = quietGame()
    g.stageTime = CONFIG.stageLength * CONFIG.holes.stage1From
    // Crates at the far end of lanes 0 and 1: the next hole must go in lane 2.
    g.crates.push(
      { id: 80, lane: 0, z: CONFIG.roadLength, hits: 99, upgrade: 'rapid', flash: 0 },
      { id: 81, lane: 1, z: CONFIG.roadLength - 0.4, hits: 99, upgrade: 'rapid', flash: 0 }
    )
    g.holeTimer = 0
    run(g, CONFIG.step)
    expect(g.holes.map((h) => h.lane)).toEqual([2])
  })

  it('a seeded long run never hides a hole under a crate', () => {
    for (const seed of [3, 9, 21]) {
      const g = createGame(seed)
      g.player.safe = 1e9
      g.player.fireCooldown = 1e9
      g.spawnTimer = 1e9
      g.crateTimer = 0.5
      let both = 0
      for (let i = 0; i < Math.round(400 / CONFIG.step); i++) {
        step(g, { steer: 0 }, [])
        for (const h of g.holes) {
          for (const c of g.crates) {
            if (c.lane !== h.lane) continue
            both++
            expect(holeUnderCrate(h, c)).toBe(false)
          }
        }
      }
      expect(both).toBeGreaterThan(0)
    }
  })

  it('no holes in the first half of stage 1', () => {
    const g = createGame(2)
    g.player.safe = 1e9
    g.player.fireCooldown = 1e9
    g.spawnTimer = g.crateTimer = 1e9
    const first: number[] = []
    for (let i = 0; i < Math.round(CONFIG.stageLength / CONFIG.step); i++) {
      step(g, { steer: 0 }, [])
      if (g.holes.length > 0 && first.length === 0) first.push(g.stageTime)
    }
    expect(first.length).toBe(1)
    expect(first[0]).toBeGreaterThanOrEqual(CONFIG.stageLength * CONFIG.holes.stage1From)
  })
})
