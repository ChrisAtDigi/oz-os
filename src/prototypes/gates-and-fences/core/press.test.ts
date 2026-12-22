import { describe, expect, it } from 'vitest'
import { pressDown, pressMove, pressUp } from './press'
import type { Gap } from './board'

const a: Gap = { dir: 'h', r: 0, c: 0 }
const b: Gap = { dir: 'v', r: 0, c: 1 }

describe('press', () => {
  it('down, same gap, up builds', () => {
    let p = pressDown(a)
    p = pressMove(p, { ...a })
    expect(pressUp(p, { ...a })).toEqual(a)
  })
  it('once cancelled it stays cancelled', () => {
    let p = pressDown(a)
    p = pressMove(p, b)
    p = pressMove(p, a)
    expect(pressUp(p, a)).toBeNull()
  })
  it('down on null builds nothing', () => {
    expect(pressUp(pressDown(null), null)).toBeNull()
    expect(pressUp(pressDown(null), a)).toBeNull()
  })
  it('release on a different gap builds nothing', () => {
    expect(pressUp(pressDown(a), b)).toBeNull()
  })
})
