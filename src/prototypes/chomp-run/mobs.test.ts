import { describe, expect, it } from 'vitest'
import { mobMix } from './render/mobs'

describe('which mobs a floor gets', () => {
  const always = () => 0.99 // never a brute, never a slime
  const never = () => 0 // always the first choice

  it('keeps the first floor to blobs and brutes', () => {
    const kinds = mobMix(1, 6, Math.random, 'stone')
    expect(kinds.every((k) => k === 'blob' || k === 'brute')).toBe(true)
  })

  it('puts a golem on a lava floor', () => {
    expect(mobMix(4, 6, always, 'lava')).toContain('golem')
  })

  it('has no golem on early floors that are not lava', () => {
    expect(mobMix(4, 6, always, 'ice')).not.toContain('golem')
  })

  it('brings slimes in from level 2', () => {
    const rolls = [0.9, 0.1] // not a brute, then a slime
    let i = 0
    const kinds = mobMix(2, 2, () => rolls[i++ % 2], 'grove')
    expect(kinds).toEqual(['slime', 'slime'])
    expect(mobMix(1, 4, never, 'stone')).not.toContain('slime')
  })

  it('never makes more mobs than asked', () => {
    expect(mobMix(9, 1, always, 'lava')).toHaveLength(1)
  })
})
