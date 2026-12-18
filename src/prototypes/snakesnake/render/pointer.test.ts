import { describe, expect, it } from 'vitest'
import { edgePointer, squeezePull, wadeAlpha } from './pointer'

const view = { width: 400, height: 800 }
const room = { top: 100, bottom: 20, side: 10 }

describe('edgePointer', () => {
  it('shows nothing while the crack is in view', () => {
    expect(edgePointer({ x: 200, y: 400, behind: false }, view, room, 24)).toBeNull()
    expect(edgePointer({ x: 30, y: 120, behind: false }, view, room, 24)).toBeNull()
  })

  it('sits on the right edge, pointing right, for a crack off to the right', () => {
    const p = edgePointer({ x: 900, y: 450, behind: false }, view, room, 24)!
    expect(p).not.toBeNull()
    expect(p.x).toBeCloseTo(400 - 10 - 24, 5)
    expect(p.y).toBeGreaterThan(100)
    expect(p.y).toBeLessThan(800 - 20)
    expect(Math.abs(p.angle)).toBeLessThan(0.2)
  })

  it('sits below the HUD, pointing up, for a crack far ahead', () => {
    const p = edgePointer({ x: 205, y: -2000, behind: false }, view, room, 24)!
    expect(p.y).toBeCloseTo(100 + 24, 5)
    expect(p.angle).toBeCloseTo(-Math.PI / 2, 1)
  })

  it('stays inside the room at a corner', () => {
    const p = edgePointer({ x: -500, y: 5000, behind: false }, view, room, 24)!
    expect(p.x).toBeGreaterThanOrEqual(10 + 24 - 1e-9)
    expect(p.y).toBeLessThanOrEqual(800 - 20 - 24 + 1e-9)
  })

  it('points the other way for a point behind the camera', () => {
    // Projected through the camera, a point behind it lands mirrored; the arrow must point away from that.
    const p = edgePointer({ x: 300, y: 450, behind: true }, view, room, 24)!
    expect(p).not.toBeNull()
    expect(p.x).toBeLessThan(200)
  })
})

describe('squeezePull', () => {
  it('pulls nothing before the squeeze and everything by its end', () => {
    for (let i = 0; i < 6; i++) {
      expect(squeezePull(i, 6, 0)).toBe(0)
      expect(squeezePull(i, 6, 1)).toBe(1)
    }
  })

  it('takes the head first and the tail last', () => {
    const k = 0.4
    expect(squeezePull(0, 6, k)).toBeGreaterThan(squeezePull(3, 6, k))
    expect(squeezePull(3, 6, k)).toBeGreaterThanOrEqual(squeezePull(5, 6, k))
  })
})

describe('wadeAlpha', () => {
  it('draws a move into a puddle over two ticks, smoothly', () => {
    expect(wadeAlpha(0.4, null)).toBe(0.4)
    expect(wadeAlpha(0, 'into')).toBe(0)
    expect(wadeAlpha(0.4, 'into')).toBeCloseTo(0.2)
    expect(wadeAlpha(1, 'into')).toBeCloseTo(0.5)
    // The held tick carries on from half way.
    expect(wadeAlpha(0, 'held')).toBeCloseTo(0.5)
    expect(wadeAlpha(0.4, 'held')).toBeCloseTo(0.7)
    expect(wadeAlpha(1, 'held')).toBe(1)
  })

  it('stays within 0 to 1', () => {
    expect(wadeAlpha(-1, 'into')).toBe(0)
    expect(wadeAlpha(3, 'held')).toBe(1)
  })
})
