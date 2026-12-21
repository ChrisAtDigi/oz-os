import { describe, expect, it } from 'vitest'
import { THEMES, themeForLevel } from './render/themes'

describe('floor themes', () => {
  it('starts in stone and reaches the padded room on floor 6', () => {
    expect(themeForLevel(1).id).toBe('stone')
    expect(themeForLevel(5).id).toBe('clay')
    expect(themeForLevel(6).id).toBe('padded')
    expect(themeForLevel(7).id).toBe('stone')
    expect(themeForLevel(12).id).toBe('padded')
  })

  it('gives the padded room depth maps for its walls and floor', () => {
    const { wall, floor } = THEMES.padded
    expect(wall.bumpy).toBe(true)
    expect(floor.bumpy).toBe(true)
  })

  it('paints a padded wall whose normals point out of the wall', () => {
    const p = THEMES.padded.wall
    const s = p.size
    const rgb = new Uint8ClampedArray(s * s * 4)
    const nrm = new Uint8ClampedArray(s * s * 4)
    p.paint(rgb, null, s, nrm)
    let minZ = 255
    for (let i = 2; i < nrm.length; i += 4) minZ = Math.min(minZ, nrm[i])
    // z is stored as 128 + 127·z; every normal must face outwards (z > 0)
    expect(minZ).toBeGreaterThan(128)
    // and the padding is not flat: some normals lean
    let lean = 0
    for (let i = 0; i < nrm.length; i += 4) if (Math.abs(nrm[i] - 128) > 20) lean++
    expect(lean).toBeGreaterThan(s * s * 0.1)
  })
})
