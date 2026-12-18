import { describe, expect, it } from 'vitest'
import {
  SLOW_MOTION_FACTOR,
  bezierCss,
  clampToken,
  defaultTokens,
  makeTransitions,
  scaleSpring,
  tokenMeta,
  tokensToCssVars,
} from './tokens'

describe('default tokens', () => {
  it('match the motion spec', () => {
    expect(defaultTokens.durFast).toBe(150)
    expect(defaultTokens.durBase).toBe(220)
    expect(defaultTokens.durSlow).toBe(350)
    expect(defaultTokens.stagger).toBe(50)
    expect(defaultTokens.popScale).toBe(0.95)
    expect(defaultTokens.exitFactor).toBe(0.7)
    expect(defaultTokens.easeOut).toEqual([0.22, 1, 0.36, 1])
    expect(defaultTokens.easeInOut).toEqual([0.65, 0, 0.35, 1])
  })

  it('every numeric token has slider metadata that contains its default', () => {
    for (const meta of tokenMeta) {
      const value = defaultTokens[meta.key]
      expect(value).toBeGreaterThanOrEqual(meta.min)
      expect(value).toBeLessThanOrEqual(meta.max)
    }
  })
})

describe('tokensToCssVars', () => {
  it('writes every spec variable', () => {
    const vars = tokensToCssVars(defaultTokens, 1)
    expect(vars['--dur-fast']).toBe('150ms')
    expect(vars['--dur-base']).toBe('220ms')
    expect(vars['--dur-slow']).toBe('350ms')
    expect(vars['--stagger']).toBe('50ms')
    expect(vars['--pop-scale']).toBe('0.95')
    expect(vars['--exit-factor']).toBe('0.7')
    expect(vars['--ease-out']).toBe('cubic-bezier(0.22, 1, 0.36, 1)')
    expect(vars['--ease-in-out']).toBe('cubic-bezier(0.65, 0, 0.35, 1)')
  })

  it('stretches times, but not scales or factors, in slow motion', () => {
    const vars = tokensToCssVars(defaultTokens, SLOW_MOTION_FACTOR)
    expect(vars['--dur-base']).toBe(`${220 * SLOW_MOTION_FACTOR}ms`)
    expect(vars['--stagger']).toBe(`${50 * SLOW_MOTION_FACTOR}ms`)
    expect(vars['--pop-scale']).toBe('0.95')
    expect(vars['--exit-factor']).toBe('0.7')
  })
})

describe('bezierCss', () => {
  it('formats a curve', () => {
    expect(bezierCss([0, 0, 1, 1])).toBe('cubic-bezier(0, 0, 1, 1)')
  })
})

describe('clampToken', () => {
  it('keeps values inside the slider range', () => {
    expect(clampToken('durBase', 5)).toBe(50)
    expect(clampToken('durBase', 99999)).toBe(1000)
    expect(clampToken('popScale', 0.9)).toBe(0.9)
  })

  it('falls back to the default for non-numbers', () => {
    expect(clampToken('durBase', Number.NaN)).toBe(220)
  })
})

describe('scaleSpring', () => {
  it('is unchanged at normal speed', () => {
    expect(scaleSpring({ stiffness: 400, damping: 20 }, 1)).toEqual({ stiffness: 400, damping: 20 })
  })

  it('slows a spring by k without changing its shape', () => {
    // Stretching time by k means stiffness / k² and damping / k.
    expect(scaleSpring({ stiffness: 400, damping: 20 }, 2)).toEqual({ stiffness: 100, damping: 10 })
  })
})

describe('makeTransitions', () => {
  const t = makeTransitions(defaultTokens, 1)

  it('gives durations in seconds', () => {
    expect(t.fast.duration).toBeCloseTo(0.15)
    expect(t.base.duration).toBeCloseTo(0.22)
    expect(t.slow.duration).toBeCloseTo(0.35)
  })

  it('uses ease-out for entrances and ease-in-out for moves', () => {
    expect(t.base.ease).toEqual([0.22, 1, 0.36, 1])
    expect(t.move.ease).toEqual([0.65, 0, 0.35, 1])
  })

  it('makes exits shorter by the exit factor', () => {
    expect(t.exit.duration).toBeCloseTo(0.22 * 0.7)
  })

  it('converts milliseconds with the time scale applied', () => {
    expect(makeTransitions(defaultTokens, 4).seconds(100)).toBeCloseTo(0.4)
    expect(makeTransitions(defaultTokens, 4).base.duration).toBeCloseTo(0.88)
  })

  it('exposes spring presets as framer transitions', () => {
    expect(t.spring.snappy.type).toBe('spring')
    expect(t.spring.snappy.stiffness).toBeGreaterThan(0)
  })
})
