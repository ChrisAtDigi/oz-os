import { describe, expect, it } from 'vitest'
import { MIN_WINDOW, fitSize, moveRect, resizeRect, type Rect } from './geometry'

const start: Rect = { x: 100, y: 100, width: 600, height: 400 }

describe('resizeRect', () => {
  it('grows from the east and south edges without moving', () => {
    expect(resizeRect(start, 'se', 50, 30)).toEqual({ x: 100, y: 100, width: 650, height: 430 })
  })

  it('keeps the right edge fixed when dragging the west edge', () => {
    const r = resizeRect(start, 'w', -40, 0)
    expect(r).toEqual({ x: 60, y: 100, width: 640, height: 400 })
    expect(r.x + r.width).toBe(start.x + start.width)
  })

  it('keeps the bottom edge fixed when dragging the north edge', () => {
    const r = resizeRect(start, 'n', 0, 50)
    expect(r).toEqual({ x: 100, y: 150, width: 600, height: 350 })
    expect(r.y + r.height).toBe(start.y + start.height)
  })

  it('does not shrink below the minimum, and pins the far edge when it stops', () => {
    const r = resizeRect(start, 'nw', 5000, 5000)
    expect(r.width).toBe(MIN_WINDOW.width)
    expect(r.height).toBe(MIN_WINDOW.height)
    expect(r.x + r.width).toBe(700)
    expect(r.y + r.height).toBe(500)
  })

  it('does not shrink below the minimum from the east or south', () => {
    const r = resizeRect(start, 'se', -5000, -5000)
    expect(r).toEqual({ x: 100, y: 100, width: MIN_WINDOW.width, height: MIN_WINDOW.height })
  })

  it('stops the top edge at the top of the workspace', () => {
    const r = resizeRect(start, 'n', 0, -500)
    expect(r.y).toBe(0)
    expect(r.height).toBe(500)
  })

  it('only changes one axis for a single edge', () => {
    expect(resizeRect(start, 'e', 20, 999)).toEqual({ ...start, width: 620 })
    expect(resizeRect(start, 's', 999, 20)).toEqual({ ...start, height: 420 })
  })
})

describe('moveRect', () => {
  it('moves by the drag distance', () => {
    expect(moveRect(start, 10, 20)).toEqual({ ...start, x: 110, y: 120 })
  })

  it('never goes above the workspace', () => {
    expect(moveRect(start, 0, -500).y).toBe(0)
  })

  it('keeps part of the window reachable inside the workspace', () => {
    const ws = { width: 1000, height: 700 }
    expect(moveRect(start, 5000, 5000, ws)).toEqual({ ...start, x: 920, y: 620 })
    expect(moveRect(start, -5000, 0, ws).x).toBe(80 - 600)
  })
})

describe('fitSize', () => {
  it('leaves a size that already fits alone', () => {
    expect(fitSize({ width: 600, height: 400 }, { width: 1200, height: 800 })).toEqual({ width: 600, height: 400 })
  })

  it('shrinks to the workspace less a margin', () => {
    expect(fitSize({ width: 2000, height: 2000 }, { width: 1000, height: 600 })).toEqual({ width: 952, height: 552 })
  })

  it('never returns less than the minimum window', () => {
    expect(fitSize({ width: 900, height: 900 }, { width: 100, height: 100 })).toEqual(MIN_WINDOW)
  })
})
