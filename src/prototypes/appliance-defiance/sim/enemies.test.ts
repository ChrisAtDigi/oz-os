import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { blast } from './damage'
import { enemyDamaged, hitLane, newEnemy } from './enemies'
import { createGame, step } from './game'
import type { Crate, GameEvent, GameState } from './types'

/** A game where nothing arrives and Sarge does not fire. */
function quietGame(): GameState {
  const g = createGame(1)
  g.spawnTimer = 1e9
  g.crateTimer = 1e9
  g.player.fireCooldown = 1e9
  return g
}

function run(state: GameState, seconds: number): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < Math.round(seconds / CONFIG.step); i++) step(state, { steer: 0 }, events)
  return events
}

function crate(id: number, lane: number, z: number, hits = 10): Crate {
  return { id, lane, z, hits, upgrade: 'rapid', flash: 0 }
}

describe('kettles', () => {
  it('a damaged kettle speeds up', () => {
    const g = quietGame()
    const kettle = newEnemy(g, 'kettle', 0, 20)
    g.enemies.push(kettle)
    run(g, 1)
    expect(20 - kettle.z).toBeCloseTo(CONFIG.enemies.kettle.speed, 1)
    enemyDamaged(g, kettle, 1, [])
    const before = kettle.z
    run(g, 1)
    expect(before - kettle.z).toBeCloseTo(CONFIG.enemies.kettle.angrySpeed, 1)
  })

  it('a destroyed kettle damages nearby appliances and crates but not far ones', () => {
    const g = quietGame()
    const kettle = newEnemy(g, 'kettle', 1, 15)
    kettle.hp = 1
    const near = newEnemy(g, 'toaster', 0, 15)
    near.hp = 5
    const far = newEnemy(g, 'toaster', 2, 20)
    far.hp = 5
    g.enemies.push(kettle, near, far)
    g.crates.push(crate(80, 1, 16.5), crate(81, 0, 25))
    const events: GameEvent[] = []
    enemyDamaged(g, kettle, 1, events)
    expect(near.hp).toBe(5 - CONFIG.blast.damage)
    expect(far.hp).toBe(5)
    expect(g.crates.find((c) => c.id === 80)!.hits).toBe(10 - CONFIG.blast.damage)
    expect(g.crates.find((c) => c.id === 81)!.hits).toBe(10)
    expect(events).toContainEqual({ type: 'blast', lane: 1, z: 15, radius: CONFIG.blast.radius })
    expect(events).toContainEqual(expect.objectContaining({ type: 'enemyDefeated', id: kettle.id, kind: 'kettle' }))
    expect(g.player.health).toBe(CONFIG.health.max)
  })

  it('a dart that destroys a kettle sets it off', () => {
    const g = quietGame()
    const kettle = newEnemy(g, 'kettle', 1, 8)
    kettle.hp = 1
    const neighbour = newEnemy(g, 'toaster', 2, 8)
    g.enemies.push(kettle, neighbour)
    g.player.fireCooldown = 0
    const events = run(g, 0.5)
    expect(events.some((e) => e.type === 'blast')).toBe(true)
    expect(neighbour.hp).toBe(CONFIG.enemies.toaster.hp - CONFIG.blast.damage)
    expect(g.enemies.some((e) => e.id === kettle.id)).toBe(false)
  })

  it('a kettle destroyed near Sarge hurts him', () => {
    const g = quietGame()
    const kettle = newEnemy(g, 'kettle', 1, 1.5)
    kettle.hp = 1
    g.enemies.push(kettle)
    const events: GameEvent[] = []
    enemyDamaged(g, kettle, 1, events)
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.blast)
    expect(events).toContainEqual(expect.objectContaining({ type: 'damaged', source: 'blast' }))
  })

  it('a kettle destroyed far away does not', () => {
    const g = quietGame()
    g.player.lane = g.player.fromLane = 2
    // Two lanes across, right at the line.
    blast(g, 0, 1.5, [])
    // Same lane, but well up the road.
    blast(g, 2, 5, [])
    expect(g.player.health).toBe(CONFIG.health.max)
  })

  it('a blast that destroys a kettle sets it off, each kettle once', () => {
    const g = quietGame()
    const kettles = [10, 12, 14].map((z) => newEnemy(g, 'kettle', 1, z))
    kettles[0].hp = 1
    // Low enough that one blast finishes them; each is also inside the others' blasts.
    kettles[1].hp = CONFIG.blast.damage
    kettles[2].hp = CONFIG.blast.damage
    g.enemies.push(...kettles)
    const events: GameEvent[] = []
    enemyDamaged(g, kettles[0], 1, events)
    expect(events.filter((e) => e.type === 'blast').length).toBe(3)
    expect(events.filter((e) => e.type === 'enemyDefeated').length).toBe(3)
    expect(g.score).toBe(3 * CONFIG.enemies.kettle.points)
    step(g, { steer: 0 }, events)
    expect(g.enemies.length).toBe(0)
  })

  it('a kettle reaching the line costs line damage once and still blasts its neighbours', () => {
    const g = quietGame()
    const kettle = newEnemy(g, 'kettle', 1, 0.01)
    const neighbour = newEnemy(g, 'toaster', 0, 1)
    neighbour.hp = CONFIG.blast.damage
    g.enemies.push(kettle, neighbour)
    const events: GameEvent[] = []
    step(g, { steer: 0 }, events)
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.line)
    expect(events.filter((e) => e.type === 'damaged').length).toBe(1)
    expect(events.some((e) => e.type === 'blast')).toBe(true)
    expect(g.enemies.length).toBe(0)
    // Points only for the neighbour the blast destroyed, not for the kettle that got through.
    expect(g.score).toBe(CONFIG.enemies.toaster.points)
  })

  it('stage 1 brings kettles among toasters, but not in the first 15 seconds', () => {
    const g = createGame(3)
    g.player.fireCooldown = 1e9
    g.player.safe = 1e9
    g.crateTimer = 1e9
    const seen = new Map<number, { kind: string; at: number }>()
    for (let i = 0; i < Math.round(70 / CONFIG.step); i++) {
      step(g, { steer: 0 }, [])
      for (const e of g.enemies) if (!seen.has(e.id)) seen.set(e.id, { kind: e.kind, at: g.time })
    }
    const all = [...seen.values()]
    expect(all.filter((s) => s.kind === 'kettle' && s.at < CONFIG.kettleFrom).length).toBe(0)
    const later = all.filter((s) => s.at >= CONFIG.kettleFrom + 1)
    const share = later.filter((s) => s.kind === 'kettle').length / later.length
    expect(share).toBeGreaterThan(0.1)
    expect(share).toBeLessThan(0.45)
  })
})

describe('vacuums', () => {
  it('a vacuum winds up before changing lane and never leaves the road', () => {
    const g = quietGame()
    const vacuum = newEnemy(g, 'vacuum', 0, CONFIG.roadLength)
    g.enemies.push(vacuum)
    let lane = vacuum.lane
    let changes = 0
    let sidestepSteps = 0
    for (let i = 0; i < Math.round(10 / CONFIG.step) && g.enemies.length > 0; i++) {
      step(g, { steer: 0 }, [])
      expect(vacuum.lane).toBeGreaterThanOrEqual(0)
      expect(vacuum.lane).toBeLessThan(CONFIG.lanes)
      if (vacuum.state === 'sidestep') sidestepSteps++
      if (vacuum.lane !== lane) {
        // It only ever moves one lane, and shows the wind-up as it starts.
        expect(Math.abs(vacuum.lane - lane)).toBe(1)
        expect(vacuum.state).toBe('sidestep')
        expect(vacuum.fromLane).toBe(lane)
        expect(vacuum.timer).toBeCloseTo(CONFIG.enemies.vacuum.windUp, 5)
        lane = vacuum.lane
        changes++
      }
    }
    expect(changes).toBeGreaterThanOrEqual(2)
    // Each change takes the whole wind-up.
    expect(sidestepSteps * CONFIG.step).toBeGreaterThanOrEqual(changes * CONFIG.enemies.vacuum.windUp - 0.05)
  })

  it('a sidestepping vacuum is hit in the lane it is leaving until it is mostly across', () => {
    const g = quietGame()
    const vacuum = newEnemy(g, 'vacuum', 1, 10)
    vacuum.state = 'sidestep'
    vacuum.fromLane = 1
    vacuum.lane = 2
    vacuum.timer = CONFIG.enemies.vacuum.windUp
    expect(hitLane(vacuum)).toBe(1)
    vacuum.timer = CONFIG.enemies.vacuum.windUp * 0.1
    expect(hitLane(vacuum)).toBe(2)
  })
})
