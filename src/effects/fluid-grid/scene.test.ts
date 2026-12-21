import { describe, expect, it } from 'vitest'
import { hexToRgb } from './scene'

describe('hexToRgb', () => {
  it('reads six- and three-digit hex', () => {
    expect(hexToRgb('#E0E5E1')).toEqual([224 / 255, 229 / 255, 225 / 255])
    expect(hexToRgb('#fff')).toEqual([1, 1, 1])
  })
  it('returns null for anything else', () => {
    expect(hexToRgb('rgba(0,0,0,1)')).toBeNull()
    expect(hexToRgb('')).toBeNull()
  })
})
