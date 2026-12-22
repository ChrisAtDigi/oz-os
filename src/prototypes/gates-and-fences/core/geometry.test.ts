import { describe, expect, it } from 'vitest'
import { fits, gapMid, layoutFor, nearestGap, nearestPost, walkMs } from './geometry'

describe('geometry', () => {
  it('fits', () => {
    expect(fits(5, 360, 520, 16)).toBe(true)
    expect(fits(5, 300, 300, 16)).toBe(false)
  })
  it('centres the board', () => {
    const l = layoutFor(4, 400, 300, 10)
    expect(l.cell).toBe(70)
    expect(l.x0).toBe(60)
    expect(l.y0).toBe(10)
  })
  it('nearest gap near a post leans toward the right-hand gap', () => {
    const l = { cell: 60, x0: 0, y0: 0 }
    // post (1,1) is at (60,60); right-hand h gap is (1,1), the gap below is v (1,1)
    expect(nearestGap(3, l, 63, 60.5)).toEqual({ dir: 'h', r: 1, c: 1 })
    expect(nearestGap(3, l, 60.5, 63)).toEqual({ dir: 'v', r: 1, c: 1 })
  })
  it('returns null away from the board', () => {
    const l = { cell: 60, x0: 0, y0: 0 }
    expect(nearestGap(3, l, -40, -40)).toBeNull()
    expect(nearestGap(3, l, 500, 500)).toBeNull()
  })
  it('gapMid', () => {
    const l = { cell: 60, x0: 10, y0: 20 }
    expect(gapMid(l, { dir: 'h', r: 1, c: 2 })).toEqual({ x: 160, y: 80 })
    expect(gapMid(l, { dir: 'v', r: 1, c: 2 })).toEqual({ x: 130, y: 110 })
  })
  it('walk time', () => {
    const gap = { dir: 'h' as const, r: 0, c: 0 }
    expect(walkMs({ r: 0, c: 0 }, gap)).toBe(300)
    expect(walkMs({ r: 5, c: 5 }, gap)).toBe(450)
    expect(walkMs({ r: 0, c: 3 }, gap)).toBe(390)
  })
  it('nearestPost is the top/left end', () => {
    expect(nearestPost({ dir: 'v', r: 2, c: 3 })).toEqual({ r: 2, c: 3 })
  })
})
