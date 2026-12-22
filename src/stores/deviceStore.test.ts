import { describe, expect, it } from 'vitest'
import { resolveDevice, sanitizeSetting } from './deviceStore'

describe('resolveDevice', () => {
  it('auto follows the touchscreen check', () => {
    expect(resolveDevice('auto', true)).toBe('tablet')
    expect(resolveDevice('auto', false)).toBe('desktop')
  })

  it('a forced setting wins over the device', () => {
    expect(resolveDevice('tablet', false)).toBe('tablet')
    expect(resolveDevice('desktop', true)).toBe('desktop')
  })
})

describe('sanitizeSetting', () => {
  it('keeps known values and falls back to auto for anything else', () => {
    expect(sanitizeSetting('tablet')).toBe('tablet')
    expect(sanitizeSetting('desktop')).toBe('desktop')
    expect(sanitizeSetting('phone')).toBe('auto')
    expect(sanitizeSetting(undefined)).toBe('auto')
    expect(sanitizeSetting(3)).toBe('auto')
  })
})
