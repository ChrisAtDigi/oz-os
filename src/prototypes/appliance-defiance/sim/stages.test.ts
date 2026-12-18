import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { newEnemy } from './enemies'
import { createGame, step } from './game'
import { lapScale, spawnInterval, STAGES, stageSpec } from './stages'
import type { EnemyKind, GameEvent, GameState } from './types'

const ALL_KINDS: EnemyKind[] = ['toaster', 'kettle', 'vacuum', 'microwave', 'fridge', 'blender']

function run(state: GameState, seconds: number): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < Math.round(seconds / CONFIG.step); i++) step(state, { steer: 0 }, events)
  return events
}

/** A game Sarge cannot lose and does not shoot in, with no crates. */
function untouchable(seed = 1): GameState {
  const g = createGame(seed)
  g.player.fireCooldown = 1e9
  g.player.safe = 1e9
  g.crateTimer = 1e9
  return g
}

describe('stages', () => {
  it('a new stage starts every stageLength seconds and emits stageStarted', () => {
    const g = untouchable()
    g.spawnTimer = 1e9
    expect(g.stage).toBe(1)
    const events = run(g, CONFIG.stageLength + 0.5)
    expect(g.stage).toBe(2)
    expect(g.stageTime).toBeCloseTo(0.5, 1)
    expect(events.filter((e) => e.type === 'stageStarted')).toEqual([{ type: 'stageStarted', stage: 2, theme: 'street' }])
    run(g, CONFIG.stageLength)
    expect(g.stage).toBe(3)
  })

  it('stage 2 brings the vacuum, alone at first', () => {
    const g = untouchable(4)
    g.stageTime = CONFIG.stageLength - CONFIG.step / 2
    const spawned: { kind: EnemyKind; crowded: boolean }[] = []
    const known = new Set(g.enemies.map((e) => e.id))
    for (let i = 0; i < Math.round(40 / CONFIG.step); i++) {
      step(g, { steer: 0 }, [])
      for (const e of g.enemies) {
        if (known.has(e.id)) continue
        known.add(e.id)
        const crowded = g.enemies.some((o) => o.id !== e.id && o.z > CONFIG.roadLength / 2)
        spawned.push({ kind: e.kind, crowded })
      }
    }
    expect(g.stage).toBe(2)
    const solo = spawned.slice(0, CONFIG.newcomerSolo)
    expect(solo.every((s) => s.kind === 'vacuum' && !s.crowded)).toBe(true)
    const rest = spawned.slice(CONFIG.newcomerSolo)
    expect(rest.some((s) => s.kind !== 'vacuum')).toBe(true)
    expect(rest.some((s) => s.kind === 'vacuum')).toBe(true)
  })

  it('stage 3 brings the microwave, alone at first', () => {
    const g = untouchable(5)
    g.stage = 2
    g.stageTime = CONFIG.stageLength - CONFIG.step / 2
    const kinds: EnemyKind[] = []
    const known = new Set<number>()
    for (let i = 0; i < Math.round(40 / CONFIG.step); i++) {
      step(g, { steer: 0 }, [])
      for (const e of g.enemies) {
        if (known.has(e.id)) continue
        known.add(e.id)
        kinds.push(e.kind)
      }
    }
    expect(g.stage).toBe(3)
    expect(kinds.slice(0, CONFIG.newcomerSolo).every((k) => k === 'microwave')).toBe(true)
    expect(kinds.slice(CONFIG.newcomerSolo).some((k) => k !== 'microwave')).toBe(true)
  })

  it('stageSpec follows the journey, wraps after five and mixes everything', () => {
    expect(STAGES.map((s) => s.theme)).toEqual(['garden', 'street', 'junkyard', 'showroom', 'factory'])
    expect(stageSpec(2).newcomer).toBe('vacuum')
    expect(stageSpec(6).theme).toBe('garden')
    expect(stageSpec(7).theme).toBe('street')
    expect(stageSpec(12).theme).toBe('street')
    expect(stageSpec(6).newcomer).toBeNull()
    for (const kind of ALL_KINDS) expect(stageSpec(6).mix[kind]).toBeGreaterThan(0)
  })

  it('lapScale is 1 in the first lap and grows after', () => {
    for (let stage = 1; stage <= 5; stage++) expect(lapScale(stage)).toEqual({ hp: 1, speed: 1, spawn: 1, fire: 1 })
    const second = lapScale(6)
    expect(second.hp).toBeCloseTo(1 + CONFIG.lap.hp)
    expect(second.speed).toBeCloseTo(1 + CONFIG.lap.speed)
    expect(lapScale(10)).toEqual(second)
    const third = lapScale(11)
    expect(third.hp).toBeGreaterThan(second.hp)
    expect(third.fire).toBeGreaterThan(second.fire)
  })

  it('appliances are tougher and faster in later laps', () => {
    const g = createGame(1)
    g.stage = 6
    const toaster = newEnemy(g, 'toaster', 1, 20)
    expect(toaster.maxHp).toBe(Math.round(CONFIG.enemies.toaster.hp * lapScale(6).hp))
    expect(toaster.hp).toBe(toaster.maxHp)
    g.enemies.push(toaster)
    g.spawnTimer = g.crateTimer = 1e9
    g.player.fireCooldown = 1e9
    run(g, 1)
    expect(20 - toaster.z).toBeCloseTo(CONFIG.enemies.toaster.speed * lapScale(6).speed, 1)
  })

  it('the spawn interval steps up between stages and speeds up within one', () => {
    expect(spawnInterval(2, 0)).toBeLessThan(spawnInterval(1, 0))
    expect(spawnInterval(1, 30)).toBeLessThan(spawnInterval(1, 0))
    expect(spawnInterval(6, 0)).toBeLessThan(spawnInterval(5, 0))
    expect(spawnInterval(30, 60)).toBeGreaterThan(0.1)
  })
})

describe('the endless loop', () => {
  it('stage 6 uses the garden again with every kind and higher hp', () => {
    const g = untouchable(8)
    g.stage = 5
    g.stageTime = CONFIG.stageLength - CONFIG.step / 2
    const events: GameEvent[] = []
    step(g, { steer: 0 }, events)
    expect(events).toContainEqual({ type: 'stageStarted', stage: 6, theme: 'garden' })
    const kinds = new Set<EnemyKind>()
    const known = new Set<number>()
    for (let i = 0; i < Math.round(70 / CONFIG.step); i++) {
      step(g, { steer: 0 }, [])
      for (const e of g.enemies) {
        if (known.has(e.id)) continue
        known.add(e.id)
        kinds.add(e.kind)
        expect(e.maxHp).toBe(Math.round(CONFIG.enemies[e.kind].hp * lapScale(6).hp))
        if (e.kind === 'toaster') expect(e.maxHp).toBeGreaterThan(CONFIG.enemies.toaster.hp)
      }
    }
    expect(g.stage).toBe(6)
    expect([...kinds].sort()).toEqual([...ALL_KINDS].sort())
  })

  it('stages 4 and 5 bring the fridge and the blender, alone at first', () => {
    for (const [stage, newcomer] of [
      [3, 'fridge'],
      [4, 'blender'],
    ] as const) {
      const g = untouchable(6)
      g.stage = stage
      g.stageTime = CONFIG.stageLength - CONFIG.step / 2
      const kinds: EnemyKind[] = []
      const known = new Set<number>()
      for (let i = 0; i < Math.round(60 / CONFIG.step); i++) {
        step(g, { steer: 0 }, [])
        for (const e of g.enemies) {
          if (known.has(e.id)) continue
          known.add(e.id)
          kinds.push(e.kind)
        }
      }
      expect(kinds.slice(0, CONFIG.newcomerSolo).every((k) => k === newcomer)).toBe(true)
      expect(kinds.slice(CONFIG.newcomerSolo).some((k) => k !== newcomer)).toBe(true)
    }
  })
})
