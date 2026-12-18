import { describe, expect, it } from 'vitest'
import {
  GOLDEN_ANGLE,
  derivePalette,
  hexToHsb,
  hsbToHex,
  hsbToRgb,
  paletteToThemeVars,
  parseHex,
  readableOn,
  wrapHue,
} from './colour'

describe('wrapHue', () => {
  it('keeps hues within 0–360', () => {
    expect(wrapHue(37.5)).toBe(37.5)
    expect(wrapHue(-100)).toBe(260)
    expect(wrapHue(360)).toBe(0)
    expect(wrapHue(725)).toBe(5)
  })
})

describe('derivePalette', () => {
  // The demo values shown in the motion spec.
  const p = derivePalette({ h: 175, s: 80, b: 70 })

  it('keeps main as picked', () => {
    expect(p.main).toEqual({ h: 175, s: 80, b: 70 })
  })

  it('puts accent one golden angle back, same saturation and brightness', () => {
    expect(GOLDEN_ANGLE).toBe(137.5)
    expect(p.accent).toEqual({ h: 37.5, s: 80, b: 70 })
  })

  it('makes light the same hue, less saturated and brighter (31%, 81%)', () => {
    expect(p.light.h).toBe(175)
    expect(Math.round(p.light.s)).toBe(31)
    expect(Math.round(p.light.b)).toBe(81)
  })

  it('makes dark the same hue at brightness × 0.382 (27%)', () => {
    expect(p.dark.h).toBe(175)
    expect(p.dark.s).toBe(80)
    expect(Math.round(p.dark.b)).toBe(27)
  })

  it('wraps the accent hue around 360°', () => {
    expect(derivePalette({ h: 100, s: 50, b: 50 }).accent.h).toBe(322.5)
    expect(derivePalette({ h: 137.5, s: 50, b: 50 }).accent.h).toBe(0)
  })

  it('never leaves the valid range', () => {
    const edge = derivePalette({ h: 0, s: 100, b: 100 })
    expect(edge.light.b).toBeLessThanOrEqual(100)
    expect(edge.light.s).toBeGreaterThanOrEqual(0)
  })
})

describe('conversions', () => {
  it('converts HSB to RGB', () => {
    expect(hsbToRgb({ h: 0, s: 100, b: 100 })).toEqual({ r: 255, g: 0, b: 0 })
    expect(hsbToRgb({ h: 120, s: 100, b: 100 })).toEqual({ r: 0, g: 255, b: 0 })
    expect(hsbToRgb({ h: 240, s: 100, b: 50 })).toEqual({ r: 0, g: 0, b: 128 })
    expect(hsbToRgb({ h: 200, s: 0, b: 100 })).toEqual({ r: 255, g: 255, b: 255 })
  })

  it('converts HSB to hex', () => {
    expect(hsbToHex({ h: 0, s: 0, b: 0 })).toBe('#000000')
    expect(hsbToHex({ h: 175, s: 80, b: 70 })).toBe('#24b3a7')
  })

  it('round-trips hex through HSB', () => {
    for (const hex of ['#24b3a7', '#ff277f', '#94deff', '#000000', '#ffffff', '#808080']) {
      expect(hsbToHex(hexToHsb(hex)!)).toBe(hex)
    }
  })

  it('parses 3 and 6 digit hex, with or without #', () => {
    expect(parseHex('#fff')).toEqual({ r: 255, g: 255, b: 255 })
    expect(parseHex('24B3A7')).toEqual({ r: 36, g: 179, b: 167 })
    expect(parseHex('  #24b3a7 ')).toEqual({ r: 36, g: 179, b: 167 })
  })

  it('rejects anything that is not a colour', () => {
    expect(parseHex('')).toBeNull()
    expect(parseHex('#12')).toBeNull()
    expect(parseHex('#gggggg')).toBeNull()
    expect(hexToHsb('nope')).toBeNull()
  })
})

describe('readableOn', () => {
  it('picks dark text on light colours and light text on dark ones', () => {
    expect(readableOn({ h: 60, s: 20, b: 100 })).toBe('#111111')
    expect(readableOn({ h: 240, s: 90, b: 40 })).toBe('#ffffff')
  })
})

describe('paletteToThemeVars', () => {
  const vars = paletteToThemeVars(derivePalette({ h: 175, s: 80, b: 70 }))

  it('maps main to the accent and accent to the secondary colour', () => {
    expect(vars['--color-accent']).toBe('#24b3a7')
    expect(vars['--color-secondary']).toBe(hsbToHex({ h: 37.5, s: 80, b: 70 }))
  })

  it('provides every colour variable a theme defines', () => {
    for (const key of [
      '--color-bg',
      '--color-panel',
      '--color-panel-solid',
      '--color-surface',
      '--color-border',
      '--color-text',
      '--color-muted',
      '--color-accent',
      '--color-accent-soft',
      '--color-secondary',
      '--color-secondary-soft',
      '--wallpaper',
    ]) {
      expect(vars[key], key).toBeTruthy()
    }
  })
})
