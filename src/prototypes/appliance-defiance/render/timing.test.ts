import { describe, expect, it } from 'vitest'
import { blinkOn, effectFrame, footfalls, hurtLook, onTwos, strideClock } from './timing'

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

describe('strideClock', () => {
  const base = 3.2
  it('matches onTwos while the road runs at its base speed', () => {
    for (const now of [0, 0.05, 0.4, 2.71]) {
      expect(strideClock(now * base, base, base, now, 12)).toBeCloseTo(onTwos(now, 12))
    }
  })

  it('runs faster with a faster road, still changing only once a drawing', () => {
    const scroll = base * 1.5
    const at = (now: number) => strideClock(now * scroll, scroll, base, now, 12)
    expect(at(2)).toBeCloseTo(3)
    // Held through a drawing...
    expect(at(2 + 0.02)).toBeCloseTo(at(2))
    // ...and a drawing later it has moved on half as much again as the plain clock.
    expect(at(2 + 1 / 12) - at(2)).toBeCloseTo(1.5 / 12)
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

/** How many times `look` changes between 0 and 1 seconds, sampled every millisecond. */
function changes<T>(look: (now: number) => T): number {
  let count = 0
  let last = JSON.stringify(look(0))
  for (let ms = 1; ms <= 1000; ms++) {
    const next = JSON.stringify(look(ms / 1000))
    if (next !== last) count++
    last = next
  }
  return count
}

describe('hurtLook', () => {
  it('blinks Sarge while he is safe after a hit', () => {
    expect(changes((now) => hurtLook(1, 0, false, now, false))).toBeGreaterThan(6)
  })

  it('shows him plainly through a dash, once the run is over, and when not safe', () => {
    expect(hurtLook(0.3, 0.3, false, 0.15, false)).toEqual({ visible: true, tint: 0 })
    expect(hurtLook(1, 0, true, 0.15, false)).toEqual({ visible: true, tint: 0 })
    expect(hurtLook(0, 0, false, 0.15, true)).toEqual({ visible: true, tint: 0 })
  })

  it('under reduced motion holds a steady tint instead of blinking', () => {
    const look = (now: number) => hurtLook(1, 0, false, now, true)
    expect(changes(look)).toBe(0)
    expect(look(0.15).visible).toBe(true)
    expect(look(0.15).tint).toBeGreaterThan(0)
  })
})

describe('blinkOn', () => {
  it('flickers at its rate, and is held steady under reduced motion', () => {
    expect(changes((now) => blinkOn(now, 8, false))).toBeGreaterThan(6)
    expect(changes((now) => blinkOn(now, 8, true))).toBe(0)
    expect(blinkOn(0.2, 8, true)).toBe(true)
  })
})
