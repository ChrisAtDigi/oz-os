import { describe, expect, it } from 'vitest'
import { steerFromKey, steerFromPoint } from './input'

describe('steerFromKey', () => {
  it('maps arrows and A/D to a lane move', () => {
    expect(steerFromKey({ key: 'ArrowLeft', repeat: false })).toBe(-1)
    expect(steerFromKey({ key: 'd', repeat: false })).toBe(1)
    expect(steerFromKey({ key: 'A', repeat: false })).toBe(-1)
    expect(steerFromKey({ key: 'x', repeat: false })).toBe(0)
  })

  it('ignores a held key', () => {
    expect(steerFromKey({ key: 'ArrowRight', repeat: true })).toBe(0)
  })
})

describe('steerFromPoint', () => {
  it('steers towards the half that was pressed', () => {
    expect(steerFromPoint(10, 400)).toBe(-1)
    expect(steerFromPoint(390, 400)).toBe(1)
  })
})
