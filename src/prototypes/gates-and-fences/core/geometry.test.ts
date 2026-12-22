import { WALK_MS } from '../config'
import { describe, expect, it } from 'vitest'
import { fits, gapMid, layoutFor, nearestGap, nearestPost, postWalkMs, walkMs, walkPath } from './geometry'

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
  it('walks an L along the fence lines: across, then up or down', () => {
    const p = walkPath({ x: 10, y: 100 }, { x: 70, y: 20 })
    expect(p.x).toEqual([10, 70, 70])
    expect(p.y).toEqual([100, 100, 20])
    // 60 px across of 140 px in all, at an even pace.
    expect(p.times[1]).toBeCloseTo(60 / 140)
    expect(p.times[0]).toBe(0)
    expect(p.times[2]).toBe(1)
  })
  it('a walk of no distance still has valid keyframe times', () => {
    const p = walkPath({ x: 5, y: 5 }, { x: 5, y: 5 })
    expect(p.times).toEqual([0, 0.5, 1])
  })
  it('times a walk home from post to post like a walk to a gap', () => {
    expect(postWalkMs({ r: 2, c: 1 }, { r: 4, c: 0 })).toBe(walkMs({ r: 4, c: 0 }, { dir: 'h', r: 2, c: 1 }))
    expect(postWalkMs({ r: 0, c: 0 }, { r: 0, c: 0 })).toBe(WALK_MS.min)
    expect(postWalkMs({ r: 0, c: 0 }, { r: 5, c: 5 })).toBeLessThanOrEqual(WALK_MS.max)
  })
})

describe('tap band', () => {
  it('a tap on the animal at a large pen centre builds nothing', () => {
    const l = { cell: 120, x0: 0, y0: 0 }
    expect(nearestGap(3, l, 180, 180)).toBeNull()
    expect(nearestGap(3, l, 170, 195)).toBeNull()
  })
  it('a tap right on a fence line, or within the band, still finds the gap', () => {
    const l = { cell: 120, x0: 0, y0: 0 }
    expect(nearestGap(3, l, 180, 120)).toEqual({ dir: 'h', r: 1, c: 1 })
    expect(nearestGap(3, l, 180, 120 + 35)).toEqual({ dir: 'h', r: 1, c: 1 })
    expect(nearestGap(3, l, 120, 180)).toEqual({ dir: 'v', r: 1, c: 1 })
    expect(nearestGap(3, l, 120 - 35, 180)).toEqual({ dir: 'v', r: 1, c: 1 })
  })
  it('keeps at least 44px across a gap at the smallest cell', () => {
    const l = { cell: 56, x0: 0, y0: 0 }
    expect(nearestGap(3, l, 84, 56 + 22)).toEqual({ dir: 'h', r: 1, c: 1 })
    expect(nearestGap(3, l, 84, 56 - 22)).toEqual({ dir: 'h', r: 1, c: 1 })
  })
  it('stops at the band edge', () => {
    const l = { cell: 120, x0: 0, y0: 0 }
    expect(nearestGap(3, l, 180, 120 + 37)).toBeNull()
  })
})
