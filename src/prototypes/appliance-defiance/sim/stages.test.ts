import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { newEnemy, tellTime } from './enemies'
import { createGame, step } from './game'
import { lapScale, spawnInterval, stageSpeed, STAGES, stageSpec } from './stages'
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
    for (let stage = 1; stage <= 5; stage++) expect(lapScale(stage)).toEqual({ hp: 1, spawn: 1, fire: 1 })
    const second = lapScale(6)
    expect(second.hp).toBeCloseTo(1 + CONFIG.lap.hp)
    expect(lapScale(10)).toEqual(second)
    const third = lapScale(11)
    expect(third.hp).toBeGreaterThan(second.hp)
    expect(third.fire).toBeGreaterThan(second.fire)
  })

  it('appliances are tougher and faster in later laps', () => {
    const g = createGame(1)
    g.stage = 6
    // Past the ease at the stage start, so the stage's full speed applies.
    g.stageTime = CONFIG.speedRamp.ease
    const toaster = newEnemy(g, 'toaster', 1, 20)
    expect(toaster.maxHp).toBe(Math.round(CONFIG.enemies.toaster.hp * lapScale(6).hp))
    expect(toaster.hp).toBe(toaster.maxHp)
    g.enemies.push(toaster)
    g.spawnTimer = g.crateTimer = g.holeTimer = 1e9
    g.player.fireCooldown = 1e9
    run(g, 1)
    expect(20 - toaster.z).toBeCloseTo(CONFIG.enemies.toaster.speed * stageSpeed(6).enemies, 1)
  })

  it('the spawn interval steps up between stages and speeds up within one', () => {
    expect(spawnInterval(2, 0)).toBeLessThan(spawnInterval(1, 0))
    expect(spawnInterval(1, 30)).toBeLessThan(spawnInterval(1, 0))
    expect(spawnInterval(6, 0)).toBeLessThan(spawnInterval(5, 0))
    expect(spawnInterval(30, 60)).toBeGreaterThan(0.1)
  })
})

/** A quiet game in `stage`, past the ease at its start, with one toaster, one crate and one hole 20m up the road. */
function racing(stage: number): GameState {
  const g = untouchable()
  g.spawnTimer = g.holeTimer = 1e9
  g.stage = stage
  g.stageTime = CONFIG.speedRamp.ease
  g.enemies.push(newEnemy(g, 'toaster', 0, 20))
  g.crates.push({ id: 900, lane: 1, z: 20, hits: 99, upgrade: 'rapid', flash: 0 })
  g.holes.push({ id: 901, lane: 2, z: 20, length: CONFIG.holes.length, sprung: false })
  return g
}

describe('speed rises with every stage', () => {
  it('stage 1 runs at base speed', () => {
    expect(stageSpeed(1)).toEqual({ road: 1, enemies: 1 })
    const g = racing(1)
    run(g, 1)
    expect(g.scroll).toBeCloseTo(CONFIG.scrollSpeed)
    expect(20 - g.crates[0].z).toBeCloseTo(CONFIG.scrollSpeed, 1)
    expect(20 - g.enemies[0].z).toBeCloseTo(CONFIG.enemies.toaster.speed, 1)
  })

  it('stage 3 road and appliances are faster than stage 2', () => {
    expect(stageSpeed(3).road).toBeGreaterThan(stageSpeed(2).road)
    expect(stageSpeed(3).enemies).toBeGreaterThan(stageSpeed(2).enemies)
    const two = racing(2)
    const three = racing(3)
    run(two, 1)
    run(three, 1)
    expect(three.scroll).toBeGreaterThan(two.scroll)
    expect(three.crates[0].z).toBeLessThan(two.crates[0].z)
    expect(three.holes[0].z).toBeLessThan(two.holes[0].z)
    expect(three.enemies[0].z).toBeLessThan(two.enemies[0].z)
  })

  it('crates and holes ride the road at its current speed', () => {
    const g = racing(4)
    const road = g.road
    run(g, 1)
    const speed = CONFIG.scrollSpeed * stageSpeed(4).road
    expect(g.scroll).toBeCloseTo(speed)
    expect(g.road - road).toBeCloseTo(speed, 3)
    expect(20 - g.crates[0].z).toBeCloseTo(speed, 3)
    expect(20 - g.holes[0].z).toBeCloseTo(speed, 3)
  })

  it('the road stops at roadMax', () => {
    expect(stageSpeed(10).road).toBeLessThan(CONFIG.speedRamp.roadMax)
    expect(stageSpeed(11).road).toBeCloseTo(CONFIG.speedRamp.roadMax)
    expect(stageSpeed(40).road).toBeCloseTo(CONFIG.speedRamp.roadMax)
  })

  it('appliance speed keeps rising past stage 10', () => {
    expect(stageSpeed(11).enemies).toBeGreaterThan(stageSpeed(10).enemies)
    expect(stageSpeed(40).enemies).toBeGreaterThan(stageSpeed(11).enemies)
  })

  it('lap scaling no longer changes appliance speed', () => {
    expect(lapScale(11)).not.toHaveProperty('speed')
    // Stage 5 to stage 6 (a new lap) is just one more stage step, like any other.
    expect(stageSpeed(6).enemies - stageSpeed(5).enemies).toBeCloseTo(stageSpeed(5).enemies - stageSpeed(4).enemies)
  })

  it('tells stay at least minTell at stage 12', () => {
    expect(tellTime(12)).toBeGreaterThanOrEqual(CONFIG.shooting.minTell)
  })

  it('the speed changes at the stage start, eased so nothing jumps', () => {
    const g = untouchable()
    g.spawnTimer = g.holeTimer = 1e9
    g.stage = 2
    g.stageTime = CONFIG.stageLength - CONFIG.step / 2
    run(g, 0.5)
    expect(g.stage).toBe(3)
    // Still close to stage 2's pace just after the burst word.
    expect(g.scroll).toBeLessThan(CONFIG.scrollSpeed * (stageSpeed(2).road + stageSpeed(3).road) / 2)
    expect(g.scroll).toBeGreaterThan(CONFIG.scrollSpeed * stageSpeed(2).road)
    // No step changes the pace by more than a sliver.
    let last = g.scroll
    for (let i = 0; i < Math.round(CONFIG.speedRamp.ease / CONFIG.step); i++) {
      step(g, { steer: 0 }, [])
      expect(Math.abs(g.scroll - last)).toBeLessThan(0.01)
      last = g.scroll
    }
    expect(g.scroll).toBeCloseTo(CONFIG.scrollSpeed * stageSpeed(3).road)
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
