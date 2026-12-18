/**
 * "Golden colour ratio" palette maths.
 * Rules and demo values are from UI-motion-prototypes-spec.md, section 1.
 */

/** Hue 0–360, saturation 0–100, brightness 0–100. */
export interface HSB {
  h: number
  s: number
  b: number
}

export interface RGB {
  r: number
  g: number
  b: number
}

export interface Palette {
  main: HSB
  accent: HSB
  light: HSB
  dark: HSB
}

/** The golden angle, as given in the spec. */
export const GOLDEN_ANGLE = 137.5

/** Dark is the main brightness times 1 − 1/φ. */
export const DARK_FACTOR = 0.382

/**
 * The spec gives Light only by example: S 80 → 31 and B 70 → 81.
 * Generalised as: saturation keeps 31/80 of itself, and brightness closes
 * 11/30 of its distance to full.
 */
const LIGHT_SATURATION_KEEP = 31 / 80
const LIGHT_BRIGHTNESS_LIFT = 11 / 30

export function wrapHue(h: number): number {
  return ((h % 360) + 360) % 360
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export function derivePalette(main: HSB): Palette {
  const m = { h: wrapHue(main.h), s: clamp(main.s, 0, 100), b: clamp(main.b, 0, 100) }
  return {
    main: m,
    accent: { h: wrapHue(m.h - GOLDEN_ANGLE), s: m.s, b: m.b },
    light: {
      h: m.h,
      s: m.s * LIGHT_SATURATION_KEEP,
      b: m.b + (100 - m.b) * LIGHT_BRIGHTNESS_LIFT,
    },
    dark: { h: m.h, s: m.s, b: m.b * DARK_FACTOR },
  }
}

export function hsbToRgb({ h, s, b }: HSB): RGB {
  const sat = clamp(s, 0, 100) / 100
  const val = clamp(b, 0, 100) / 100
  const hue = wrapHue(h)
  const c = val * sat
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = val - c
  const [r1, g1, b1] =
    hue < 60 ? [c, x, 0]
    : hue < 120 ? [x, c, 0]
    : hue < 180 ? [0, c, x]
    : hue < 240 ? [0, x, c]
    : hue < 300 ? [x, 0, c]
    : [c, 0, x]
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  }
}

export function rgbToHsb({ r, g, b }: RGB): HSB {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6)
    else if (max === gn) h = 60 * ((bn - rn) / d + 2)
    else h = 60 * ((rn - gn) / d + 4)
  }
  return { h: wrapHue(h), s: max === 0 ? 0 : (d / max) * 100, b: max * 100 }
}

export function rgbToHex({ r, g, b }: RGB): string {
  return '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')
}

export function hsbToHex(hsb: HSB): string {
  return rgbToHex(hsbToRgb(hsb))
}

export function parseHex(input: string): RGB | null {
  const hex = input.trim().replace(/^#/, '')
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return null
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  }
}

export function hexToHsb(input: string): HSB | null {
  const rgb = parseHex(input)
  return rgb ? rgbToHsb(rgb) : null
}

/** Black or white, whichever reads better on the given colour. */
export function readableOn(colour: HSB): '#111111' | '#ffffff' {
  const { r, g, b } = hsbToRgb(colour)
  const lin = (n: number) => {
    const c = n / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return luminance > 0.36 ? '#111111' : '#ffffff'
}

function rgba(colour: HSB, alpha: number): string {
  const { r, g, b } = hsbToRgb(colour)
  return `rgba(${r},${g},${b},${alpha})`
}

/**
 * Map a palette onto OZ's theme variables, as a dark theme: Main becomes the
 * accent, Accent the secondary colour, and the backgrounds are deep shades of
 * the main hue.
 */
export function paletteToThemeVars(p: Palette): Record<string, string> {
  const h = p.main.h
  const bg: HSB = { h, s: Math.min(p.main.s, 45), b: 9 }
  const solid: HSB = { h, s: Math.min(p.main.s, 40), b: 14 }
  const text: HSB = { h, s: 6, b: 97 }
  const far: HSB = { h: p.accent.h, s: Math.min(p.accent.s, 50), b: 13 }
  return {
    '--color-bg': hsbToHex(bg),
    '--color-panel': rgba(p.light, 0.08),
    '--color-panel-solid': hsbToHex(solid),
    '--color-surface': rgba(p.light, 0.12),
    '--color-border': rgba(p.light, 0.18),
    '--color-text': hsbToHex(text),
    '--color-muted': rgba(text, 0.5),
    '--color-accent': hsbToHex(p.main),
    '--color-accent-soft': rgba(p.main, 0.16),
    '--color-secondary': hsbToHex(p.accent),
    '--color-secondary-soft': rgba(p.accent, 0.16),
    '--blur-level': '12px',
    '--wallpaper': `linear-gradient(135deg, ${hsbToHex(bg)} 0%, ${hsbToHex(solid)} 45%, ${hsbToHex(far)} 100%)`,
  }
}
