import { describe, expect, it } from 'vitest'
import { easeToward, glowShare, LIGHT, lightTarget, shadeCells } from './light'

describe('easeToward', () => {
  it('moves part of the way each frame, never past the target', () => {
    const a = easeToward(0, 1, 1 / 60, LIGHT.rate)
    expect(a).toBeGreaterThan(0)
    expect(a).toBeLessThan(0.5)
    const b = easeToward(1, 0, 1 / 60, LIGHT.rate)
    expect(b).toBeLessThan(1)
    expect(b).toBeGreaterThan(0.5)
  })

  it('is nearly there after a few frames', () => {
    let v = 0
    for (let i = 0; i < 15; i++) v = easeToward(v, 1, 1 / 60, LIGHT.rate)
    expect(v).toBeGreaterThan(0.95)
    expect(v).toBeLessThanOrEqual(1)
  })

  it('does not move with no time, and lands on the target after a long stall', () => {
    expect(easeToward(0.3, 1, 0, LIGHT.rate)).toBe(0.3)
    expect(easeToward(0.3, 1, 5, LIGHT.rate)).toBeCloseTo(1, 6)
  })
})

describe('lightTarget', () => {
  it('is dark where nothing lights the cell', () => {
    expect(lightTarget(false, 0, 4)).toBe(0)
    expect(lightTarget(false, 2, 4)).toBe(0)
  })

  it('is brightest under the head and dims towards the glow edge, never below the trail', () => {
    expect(lightTarget(true, 0, 4)).toBe(1)
    const mid = lightTarget(true, 2, 4)
    const edge = lightTarget(true, 4, 4)
    expect(mid).toBeLessThan(1)
    expect(edge).toBeLessThan(mid)
    expect(edge).toBeGreaterThanOrEqual(LIGHT.trail)
  })

  it('lights the body trail far from the head at the trail level', () => {
    expect(lightTarget(true, 12, 2)).toBe(LIGHT.trail)
  })
})

describe('glowShare', () => {
  it('is 0 at the floor, 1 at the cap, clamped between', () => {
    expect(glowShare(1, 1, 6)).toBe(0)
    expect(glowShare(6, 1, 6)).toBe(1)
    expect(glowShare(3.5, 1, 6)).toBeCloseTo(0.5, 6)
    expect(glowShare(0, 1, 6)).toBe(0)
    expect(glowShare(9, 1, 6)).toBe(1)
  })
})

describe('shadeCells', () => {
  // A 3 x 1 strip: cell 0 lit, cell 1 seen but dark now, cell 2 never seen.
  const lit = new Uint8Array([1, 0, 0])
  const seen = new Uint8Array([1, 1, 0])

  function settle(frames: number) {
    const shade = { light: new Float32Array(3), sketch: new Float32Array(3) }
    for (let i = 0; i < frames; i++) shadeCells(shade, lit, seen, 3, { x: 0, y: 0 }, 3, 1 / 60)
    return shade
  }

  it('brings a lit cell up, a remembered one to the sketch, and leaves the unseen black', () => {
    const s = settle(60)
    expect(s.light[0]).toBeGreaterThan(0.95)
    expect(s.sketch[0]).toBeLessThan(0.05)
    expect(s.light[1]).toBeLessThan(0.05)
    expect(s.sketch[1]).toBeGreaterThan(0.95)
    expect(s.light[2]).toBe(0)
    expect(s.sketch[2]).toBe(0)
  })

  it('eases rather than jumps: one frame moves a lit cell only part way', () => {
    const s = settle(1)
    expect(s.light[0]).toBeGreaterThan(0)
    expect(s.light[0]).toBeLessThan(0.5)
  })
})

describe('shadeCells movement', () => {
  it('reports how far the light moved, and nothing once it has settled', () => {
    const shade = { light: new Float32Array(4), sketch: new Float32Array(4) }
    const lit = Uint8Array.from([1, 1, 0, 0])
    const seen = Uint8Array.from([1, 1, 1, 0])
    const first = shadeCells(shade, lit, seen, 2, { x: 0, y: 0 }, 3, 1 / 60)
    expect(first).toBeGreaterThan(0.1)
    let moved = first
    for (let i = 0; i < 120; i++) moved = shadeCells(shade, lit, seen, 2, { x: 0, y: 0 }, 3, 1 / 60)
    expect(moved).toBeLessThan(0.001)
  })
})
