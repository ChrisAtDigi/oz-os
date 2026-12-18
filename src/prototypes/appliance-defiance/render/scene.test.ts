import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { createGame } from '../sim/game'
import { laneX, playerX } from './layout'

describe('lane layout', () => {
  it('centres the middle lane and spaces lanes by laneWidth', () => {
    expect(laneX(1)).toBe(0)
    expect(laneX(2) - laneX(1)).toBeCloseTo(CONFIG.laneWidth)
    expect(laneX(0)).toBeCloseTo(-CONFIG.laneWidth)
  })

  it('slides the player between lanes', () => {
    const p = { ...createGame(1).player, fromLane: 1, lane: 2 }
    expect(playerX({ ...p, slide: 0 })).toBeCloseTo(laneX(1))
    expect(playerX({ ...p, slide: 1 })).toBeCloseTo(laneX(2))
    const mid = playerX({ ...p, slide: 0.5 })
    expect(mid).toBeGreaterThan(laneX(1))
    expect(mid).toBeLessThan(laneX(2))
  })
})
