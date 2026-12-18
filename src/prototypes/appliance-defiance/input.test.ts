import { describe, expect, it } from 'vitest'
import { moveFromKey, moveFromSwipe, steerFromKey, steerFromPoint } from './input'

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

describe('moveFromKey', () => {
  const key = (k: string, extra: Partial<{ repeat: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({
    key: k,
    repeat: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...extra,
  })

  it('Up, W and Space jump; Down and S duck', () => {
    for (const k of ['ArrowUp', 'w', 'W', ' ']) expect(moveFromKey(key(k))).toBe('jump')
    for (const k of ['ArrowDown', 's', 'S']) expect(moveFromKey(key(k))).toBe('duck')
    expect(moveFromKey(key('ArrowLeft'))).toBeNull()
  })

  it('ignores repeats and modified keys', () => {
    expect(moveFromKey(key('ArrowUp', { repeat: true }))).toBeNull()
    expect(moveFromKey(key('w', { ctrlKey: true }))).toBeNull()
    expect(moveFromKey(key('s', { metaKey: true }))).toBeNull()
    expect(moveFromKey(key(' ', { altKey: true }))).toBeNull()
  })
})

describe('moveFromSwipe', () => {
  it('a long upward or downward swipe is a jump or a duck', () => {
    expect(moveFromSwipe(4, -60)).toBe('jump')
    expect(moveFromSwipe(-10, 45)).toBe('duck')
  })

  it('a short or sideways swipe is not a move', () => {
    expect(moveFromSwipe(0, -20)).toBeNull()
    expect(moveFromSwipe(80, -40)).toBeNull()
    expect(moveFromSwipe(0, 0)).toBeNull()
  })
})
