import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { newEnemy } from './enemies'
import { createGame, step } from './game'
import type { GameEvent, GameState, Input } from './types'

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

describe('jump and duck', () => {
  it('a jump lasts moves.jump and then lands', () => {
    const g = quietGame()
    const events = run(g, 0.1, { steer: 0, jump: true })
    expect(events).toContainEqual({ type: 'jumped' })
    expect(g.player.move).toBe('jump')
    run(g, CONFIG.moves.jump - 0.2)
    expect(g.player.move).toBe('jump')
    const later = run(g, 0.2)
    expect(later).toContainEqual({ type: 'landed' })
    expect(g.player.move).toBe('run')
    expect(g.player.moveTime).toBe(0)
  })

  it('a duck lasts moves.duck', () => {
    const g = quietGame()
    expect(run(g, 0.1, { steer: 0, duck: true })).toContainEqual({ type: 'ducked' })
    expect(g.player.move).toBe('duck')
    run(g, CONFIG.moves.duck)
    expect(g.player.move).toBe('run')
  })

  it('a jump pressed mid-duck is ignored', () => {
    const g = quietGame()
    run(g, 0.1, { steer: 0, duck: true })
    const events = run(g, 0.1, { steer: 0, jump: true })
    expect(events.some((e) => e.type === 'jumped')).toBe(false)
    expect(g.player.move).toBe('duck')
  })

  it('Sarge can steer while airborne', () => {
    const g = quietGame()
    run(g, 0.05, { steer: 0, jump: true })
    run(g, 0.2, { steer: -1 })
    expect(g.player.lane).toBe(0)
    expect(g.player.move).toBe('jump')
  })

  it('touching an appliance hurts while jumping', () => {
    const g = quietGame()
    g.enemies.push(newEnemy(g, 'toaster', 1, 0.3))
    run(g, 0.3, { steer: 0, jump: true })
    expect(g.player.health).toBe(CONFIG.health.max - CONFIG.health.line)
  })
})
