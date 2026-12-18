import { describe, expect, it } from 'vitest'
import { createStepper } from './fixedStep'

describe('createStepper', () => {
  it('runs one step per step of time and returns the leftover fraction', () => {
    const s = createStepper(0.1, 5)
    let n = 0
    expect(s.advance(0.25, () => n++)).toBeCloseTo(0.5)
    expect(n).toBe(2)
    s.advance(0.05, () => n++)
    expect(n).toBe(3)
  })

  it('caps a long stall and drops the backlog', () => {
    const s = createStepper(0.1, 5)
    let n = 0
    expect(s.advance(10, () => n++)).toBe(0)
    expect(n).toBe(5)
    s.advance(0.05, () => n++)
    expect(n).toBe(5)
  })

  it('reset forgets leftover time', () => {
    const s = createStepper(0.1, 5)
    let n = 0
    s.advance(0.09, () => n++)
    s.reset()
    s.advance(0.09, () => n++)
    expect(n).toBe(0)
  })
})
