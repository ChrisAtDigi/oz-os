import { describe, expect, it } from 'vitest'
import { DEAD_ZONE, easeThrottle, fullDrag, loadAutoRoll, throttleFromDrag } from './controls'

describe('throttleFromDrag', () => {
  it('ignores tiny wobbles of the finger', () => {
    expect(throttleFromDrag(DEAD_ZONE - 1, 200)).toBe(0)
  })

  it('grows with the drag and tops out at full speed', () => {
    const half = throttleFromDrag(100, 200)
    expect(half).toBeGreaterThan(0.3)
    expect(half).toBeLessThan(0.7)
    expect(throttleFromDrag(200, 200)).toBe(1)
    expect(throttleFromDrag(900, 200)).toBe(1)
  })

  it('works the same for a drag down', () => {
    expect(throttleFromDrag(-150, 200)).toBe(throttleFromDrag(150, 200))
  })
})

describe('fullDrag', () => {
  it('is about a fifth of the game height, never tiny', () => {
    expect(fullDrag(1000)).toBe(200)
    expect(fullDrag(200)).toBe(90)
  })
})

describe('easeThrottle', () => {
  it('speeds up to full in about a sixth of a second', () => {
    expect(easeThrottle(0, 1, 0.08)).toBeCloseTo(0.48, 2)
    expect(easeThrottle(0, 1, 0.2)).toBe(1)
  })

  it('stops from full in about a third of a second', () => {
    expect(easeThrottle(1, 0, 0.15)).toBeCloseTo(0.5, 2)
    expect(easeThrottle(1, 0, 0.4)).toBe(0)
  })
})

describe('loadAutoRoll', () => {
  it('is on when nothing is saved or storage is blocked', () => {
    expect(loadAutoRoll()).toBe(true)
  })
})
