import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SKIN, SKIN_KEY, SKINS, loadSkin, saveSkin, skinById } from './render/skins'

function fakeStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('ball skins', () => {
  it('starts with the classic yellow ball, and every skin has its own id', () => {
    expect(SKINS[0].id).toBe('classic')
    expect(DEFAULT_SKIN).toBe('classic')
    expect(new Set(SKINS.map((s) => s.id)).size).toBe(SKINS.length)
  })

  it('gives every painted skin a surface to feel, except classic and the galaxy shader', () => {
    for (const s of SKINS) {
      if (s.id === 'classic' || s.id === 'galaxy') expect(s.bump).toBe(0)
      else expect(s.bump).toBeGreaterThan(0)
    }
    expect(skinById('galaxy').shader).toBe('galaxy')
    expect(skinById('knit').shader).toBeUndefined()
  })

  it('falls back to classic for an unknown id', () => {
    expect(skinById('nope').id).toBe('classic')
    expect(skinById('lava').name).toBe('Lava')
  })

  it('keeps the chosen skin on this device', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(loadSkin()).toBe('classic')
    saveSkin('frost')
    expect(globalThis.localStorage.getItem(SKIN_KEY)).toBe('frost')
    expect(loadSkin()).toBe('frost')
  })

  it('ignores a saved skin that no longer exists', () => {
    const s = fakeStorage()
    s.setItem(SKIN_KEY, 'retired-skin')
    vi.stubGlobal('localStorage', s)
    expect(loadSkin()).toBe('classic')
  })

  it('copes with blocked storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    expect(loadSkin()).toBe('classic')
    expect(() => saveSkin('gold')).not.toThrow()
  })
})
