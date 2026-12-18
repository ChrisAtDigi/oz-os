import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { hurt } from './damage'
import { newEnemy } from './enemies'
import { createGame, step } from './game'
import type { GameEvent, GameState } from './types'

/** A game where nothing arrives and Sarge does not fire. */
function quietGame(): GameState {
  const g = createGame(1)
  g.spawnTimer = 1e9
  g.crateTimer = 1e9
  g.player.fireCooldown = 1e9
  return g
}

describe('hurt', () => {
  it('loses health and the newest upgrade', () => {
    const g = quietGame()
    g.player.upgrades = ['rapid', 'double']
    const events: GameEvent[] = []
    hurt(g, 20, 'line', events)
    expect(g.player.health).toBe(80)
    expect(g.player.upgrades).toEqual(['rapid'])
    expect(g.player.safe).toBe(CONFIG.safeTime)
    expect(events).toContainEqual({ type: 'damaged', amount: 20, source: 'line', health: 80, lost: 'double' })
    expect(events).toContainEqual({ type: 'upgradeLost', upgrade: 'double' })
  })

  it('costs only health with an empty list', () => {
    const g = quietGame()
    const events: GameEvent[] = []
    hurt(g, 12, 'projectile', events)
    expect(g.player.health).toBe(88)
    expect(g.player.upgrades).toEqual([])
    expect(events).toContainEqual({ type: 'damaged', amount: 12, source: 'projectile', health: 88, lost: null })
    expect(events.some((e) => e.type === 'upgradeLost')).toBe(false)
  })

  it('ignores hits while safe', () => {
    const g = quietGame()
    g.player.upgrades = ['rapid', 'shield']
    g.player.safe = 0.5
    const events: GameEvent[] = []
    for (const source of ['line', 'projectile', 'blast'] as const) hurt(g, 15, source, events)
    expect(g.player.health).toBe(CONFIG.health.max)
    expect(g.player.upgrades).toEqual(['rapid', 'shield'])
    expect(events).toEqual([])
  })

  it('two sources in the same step cost one hit', () => {
    const g = quietGame()
    g.player.upgrades = ['rapid', 'double']
    g.enemies.push(newEnemy(g, 'toaster', 0, 0.01))
    const events: GameEvent[] = []
    step(g, { steer: 0 }, events)
    hurt(g, CONFIG.health.projectile, 'projectile', events)
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.line)
    expect(g.player.health).toBe(80)
    expect(g.player.upgrades).toEqual(['rapid'])
    expect(events.filter((e) => e.type === 'damaged').length).toBe(1)
  })

  it('a shield takes the whole hit', () => {
    const g = quietGame()
    g.player.upgrades = ['shield', 'rapid']
    const events: GameEvent[] = []
    hurt(g, 20, 'line', events)
    expect(g.player.health).toBe(100)
    expect(g.player.upgrades).toEqual(['rapid'])
    expect(g.player.safe).toBe(CONFIG.safeTime)
    expect(events).toEqual([{ type: 'shieldPopped' }])
  })

  it('a shield on top is used up, not lost as the newest upgrade', () => {
    const g = quietGame()
    g.player.upgrades = ['rapid', 'shield']
    hurt(g, 20, 'line', [])
    expect(g.player.health).toBe(100)
    expect(g.player.upgrades).toEqual(['rapid'])
  })

  it('ends the run at zero health', () => {
    const g = quietGame()
    g.player.health = 10
    const events: GameEvent[] = []
    hurt(g, 20, 'line', events)
    expect(g.player.health).toBe(0)
    expect(g.over).toBe(true)
    expect(events.some((e) => e.type === 'gameOver')).toBe(true)
    hurt(g, 20, 'line', events)
    expect(events.filter((e) => e.type === 'damaged').length).toBe(1)
  })
})
