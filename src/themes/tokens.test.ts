import { describe, expect, it } from 'vitest'
import { familyOf, resolveThemeId, themeFamilies, themes } from './tokens'

describe('resolveThemeId', () => {
  it('swaps a paired theme to the mode asked for', () => {
    expect(resolveThemeId('ember-clay', 'dark', false)).toBe('ember-clay-dark')
    expect(resolveThemeId('ember-clay-dark', 'light', true)).toBe('ember-clay')
    expect(resolveThemeId('ember-clay', 'light', true)).toBe('ember-clay')
  })
  it('follows the system when set to system', () => {
    expect(resolveThemeId('ember-clay', 'system', true)).toBe('ember-clay-dark')
    expect(resolveThemeId('ember-clay-dark', 'system', false)).toBe('ember-clay')
  })
  it('leaves single-mode themes alone', () => {
    expect(resolveThemeId('cotton-cherry', 'light', false)).toBe('cotton-cherry')
    expect(resolveThemeId('sage-quartz', 'dark', true)).toBe('sage-quartz')
  })
})

describe('theme families', () => {
  it('lists each paired theme once, by its light member', () => {
    expect(familyOf('ember-clay-dark')).toBe('ember-clay')
    expect(themeFamilies.map((t) => t.id)).toContain('ember-clay')
    expect(themeFamilies.map((t) => t.id)).not.toContain('ember-clay-dark')
  })
  it('pairs point at each other with opposite modes', () => {
    for (const t of themes) {
      if (!t.pair) continue
      const other = themes.find((o) => o.id === t.pair)
      expect(other?.pair).toBe(t.id)
      expect(other?.mode).not.toBe(t.mode)
    }
  })
})
