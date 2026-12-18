import { describe, expect, it } from 'vitest'
import { dirFromKey, dirFromSwipe, holdFocus, isConfirmKey, isPauseKey } from './input'

const press = (key: string, extra: Partial<{ repeat: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({
  key,
  repeat: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...extra,
})

describe('input', () => {
  it('maps arrows and WASD', () => {
    expect(dirFromKey(press('ArrowUp'))).toBe('up')
    expect(dirFromKey(press('ArrowDown'))).toBe('down')
    expect(dirFromKey(press('ArrowLeft'))).toBe('left')
    expect(dirFromKey(press('ArrowRight'))).toBe('right')
    expect(dirFromKey(press('w'))).toBe('up')
    expect(dirFromKey(press('A'))).toBe('left')
    expect(dirFromKey(press('s'))).toBe('down')
    expect(dirFromKey(press('D'))).toBe('right')
    expect(dirFromKey(press('x'))).toBeNull()
  })

  it('ignores key repeats and modified keys', () => {
    expect(dirFromKey(press('ArrowUp', { repeat: true }))).toBeNull()
    expect(dirFromKey(press('ArrowUp', { ctrlKey: true }))).toBeNull()
    expect(dirFromKey(press('w', { metaKey: true }))).toBeNull()
    expect(dirFromKey(press('d', { altKey: true }))).toBeNull()
  })

  it('ignores short swipes', () => {
    expect(dirFromSwipe(10, 5)).toBeNull()
    expect(dirFromSwipe(0, -23)).toBeNull()
    expect(dirFromSwipe(24, 0)).toBe('right')
    expect(dirFromSwipe(0, 24)).toBe('down')
  })

  it('diagonal swipes pick the longer axis', () => {
    expect(dirFromSwipe(40, -30)).toBe('right')
    expect(dirFromSwipe(-30, -40)).toBe('up')
    expect(dirFromSwipe(-50, 49)).toBe('left')
  })

  it('confirm is Enter or Space; pause is P or Escape', () => {
    expect(isConfirmKey('Enter')).toBe(true)
    expect(isConfirmKey(' ')).toBe(true)
    expect(isConfirmKey('a')).toBe(false)
    expect(isPauseKey('p')).toBe(true)
    expect(isPauseKey('P')).toBe(true)
    expect(isPauseKey('Escape')).toBe(true)
    expect(isPauseKey('Enter')).toBe(false)
  })
})

describe('holdFocus', () => {
  it('stops a button press from taking the keyboard from the game, and from starting a swipe', () => {
    const calls: string[] = []
    holdFocus({ preventDefault: () => calls.push('prevent'), stopPropagation: () => calls.push('stop') })
    expect(calls).toContain('prevent')
    expect(calls).toContain('stop')
  })
})
