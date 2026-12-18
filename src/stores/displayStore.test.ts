import { describe, expect, it } from 'vitest'
import { clampBrightness, MIN_BRIGHTNESS } from './displayStore'

describe('clampBrightness', () => {
  it('keeps values inside the range', () => {
    expect(clampBrightness(0.6)).toBe(0.6)
  })
  it('never goes below the minimum or above full', () => {
    expect(clampBrightness(0)).toBe(MIN_BRIGHTNESS)
    expect(clampBrightness(2)).toBe(1)
  })
  it('falls back to full brightness for bad values', () => {
    expect(clampBrightness(Number.NaN)).toBe(1)
  })
})
