import { describe, expect, it } from 'vitest'
import { CONFIG } from './config'
import {
  confirmReady,
  dashFromKey,
  dashFromSteer,
  moveFromKey,
  moveFromSwipe,
  OVER_GUARD,
  steerFromKey,
  steerFromPoint,
} from './input'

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

describe('dashFromKey', () => {
  const key = (k: string, shiftKey = false, repeat = false) => ({ key: k, shiftKey, repeat })
  const gap = CONFIG.dash.doubleTap

  it('Shift with a direction dashes that way', () => {
    expect(dashFromKey(key('ArrowLeft', true), null, 0)).toBe(-1)
    expect(dashFromKey(key('ArrowRight', true), null, 0)).toBe(1)
    expect(dashFromKey(key('D', true), null, 0)).toBe(1)
    expect(dashFromKey(key('ArrowUp', true), null, 0)).toBe(0)
  })

  it('the same direction twice within the double-tap gap dashes', () => {
    expect(dashFromKey(key('ArrowRight'), { key: 'ArrowRight', at: 10 }, 10 + gap * 0.8)).toBe(1)
    // Either key for a direction counts as that direction.
    expect(dashFromKey(key('a'), { key: 'ArrowLeft', at: 10 }, 10.1)).toBe(-1)
  })

  it('a slow double tap, or two different directions, steers twice instead', () => {
    expect(dashFromKey(key('ArrowRight'), { key: 'ArrowRight', at: 10 }, 10 + gap * 1.2)).toBe(0)
    expect(dashFromKey(key('ArrowRight'), { key: 'ArrowLeft', at: 10 }, 10.05)).toBe(0)
    expect(dashFromKey(key('ArrowRight'), null, 10)).toBe(0)
  })

  it('a held key never dashes', () => {
    expect(dashFromKey(key('ArrowRight', true, true), null, 0)).toBe(0)
    expect(dashFromKey(key('ArrowRight', false, true), { key: 'ArrowRight', at: 10 }, 10.05)).toBe(0)
  })
})

describe('dashFromSteer (touch)', () => {
  const gap = CONFIG.dash.doubleTap

  it('two taps or swipes to the same side in quick succession dash', () => {
    expect(dashFromSteer(1, { steer: 1, at: 5 }, 5 + gap * 0.5)).toBe(1)
    expect(dashFromSteer(-1, { steer: -1, at: 5 }, 5 + gap * 0.5)).toBe(-1)
  })

  it('slow taps, or taps to opposite sides, do not', () => {
    expect(dashFromSteer(1, { steer: 1, at: 5 }, 5 + gap * 1.5)).toBe(0)
    expect(dashFromSteer(1, { steer: -1, at: 5 }, 5.05)).toBe(0)
    expect(dashFromSteer(1, null, 5)).toBe(0)
  })
})

describe('confirmReady', () => {
  it('ignores confirm presses for a moment after the game-over screen appears', () => {
    expect(OVER_GUARD).toBe(0.75)
    expect(confirmReady(10, 10)).toBe(false)
    expect(confirmReady(10, 10 + OVER_GUARD - 0.01)).toBe(false)
    expect(confirmReady(10, 10 + OVER_GUARD)).toBe(true)
    expect(confirmReady(10, 12)).toBe(true)
  })

  it('takes presses at once when no guard is running', () => {
    expect(confirmReady(null, 3)).toBe(true)
  })
})
