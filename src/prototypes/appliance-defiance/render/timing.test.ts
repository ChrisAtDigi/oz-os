import { describe, expect, it } from 'vitest'
import { effectFrame, footfalls, onTwos } from './timing'

describe('onTwos', () => {
  it('holds each pose for a whole drawing at the given rate', () => {
    expect(onTwos(0, 12)).toBe(0)
    expect(onTwos(0.08, 12)).toBe(0)
    expect(onTwos(1 / 12 + 0.001, 12)).toBeCloseTo(1 / 12)
    expect(onTwos(0.5, 12)).toBeCloseTo(0.5)
  })
})

describe('effectFrame', () => {
  it('steps through the frames at the given rate', () => {
    expect(effectFrame(0, 12, 6)).toBe(0)
    expect(effectFrame(0.09, 12, 6)).toBe(1)
    expect(effectFrame(5.5 / 12, 12, 6)).toBe(5)
  })

  it('is finished once every frame has shown', () => {
    expect(effectFrame(6 / 12, 12, 6)).toBe(null)
    expect(effectFrame(10, 12, 6)).toBe(null)
  })
})

describe('footfalls', () => {
  it('counts the steps taken between two moments of a walk cycle', () => {
    // A stride of sin(t * 13) puts a foot down every PI / 13 seconds.
    const step = Math.PI / 13
    expect(footfalls(0.01, 0.02, 13)).toBe(0)
    expect(footfalls(step - 0.01, step + 0.01, 13)).toBe(1)
    expect(footfalls(0, step * 3 + 0.01, 13)).toBe(3)
  })

  it('counts nothing when time stands still or runs backwards', () => {
    expect(footfalls(1, 1, 13)).toBe(0)
    expect(footfalls(2, 1, 13)).toBe(0)
  })
})
