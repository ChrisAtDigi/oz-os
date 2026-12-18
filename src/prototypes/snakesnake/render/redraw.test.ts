import { describe, expect, it } from 'vitest'
import { drawingKey, shouldDraw, type Drawn } from './redraw'

const state = {}
const base: Drawn = { state, ticks: 5, drawing: 40, reduced: false }
const still = { events: 0, resized: false, moving: false, effects: false }

describe('shouldDraw', () => {
  it('draws the first picture', () => {
    expect(shouldDraw(null, base, still)).toBe(true)
  })

  it('skips a frame where nothing visible changed', () => {
    expect(shouldDraw(base, { ...base }, still)).toBe(false)
  })

  it('draws when a tick ran', () => {
    expect(shouldDraw(base, { ...base, ticks: 6 }, still)).toBe(true)
  })

  it('draws when an event fired', () => {
    expect(shouldDraw(base, { ...base }, { ...still, events: 1 })).toBe(true)
  })

  it('draws when the on-twos drawing changed', () => {
    expect(shouldDraw(base, { ...base, drawing: 41 }, still)).toBe(true)
  })

  it('draws after a resize', () => {
    expect(shouldDraw(base, { ...base }, { ...still, resized: true })).toBe(true)
  })

  it('draws while the light, glide or camera is still moving', () => {
    expect(shouldDraw(base, { ...base }, { ...still, moving: true })).toBe(true)
  })

  it('draws while an effect is still playing', () => {
    expect(shouldDraw(base, { ...base }, { ...still, effects: true })).toBe(true)
  })

  it('draws a new game, and when reduced motion changes', () => {
    expect(shouldDraw(base, { ...base, state: {} }, still)).toBe(true)
    expect(shouldDraw(base, { ...base, reduced: true }, still)).toBe(true)
  })
})

describe('drawingKey', () => {
  it('changes twelve times a second', () => {
    const keys = new Set<number>()
    for (let i = 0; i < 120; i++) keys.add(drawingKey(i / 120, 0))
    expect(keys.size).toBe(12)
    expect(drawingKey(0.01, 0)).toBe(drawingKey(0.08, 0))
  })

  it('also changes when an off-the-beat look changes (a blink, a gulp)', () => {
    expect(drawingKey(0.5, 1)).not.toBe(drawingKey(0.5, 0))
    expect(drawingKey(0.5, 2)).not.toBe(drawingKey(0.5, 1))
  })
})
