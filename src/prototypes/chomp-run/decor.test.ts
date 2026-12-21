import { describe, expect, it } from 'vitest'
import { genMaze } from './maze'
import { spreadFaces, wallFaces } from './render/decor'

describe('wall dressing placement', () => {
  const grid = genMaze(19)

  it('only finds faces where a floor cell meets a wall', () => {
    const faces = wallFaces(grid, 19)
    expect(faces.length).toBeGreaterThan(0)
    for (const f of faces) {
      expect(grid[f.ty][f.tx]).toBe(0)
      expect(grid[f.ty + f.dz][f.tx + f.dx]).toBe(1)
    }
  })

  it('keeps picks apart and clear of the cells it is told to avoid', () => {
    const avoid = [{ tx: 1, ty: 1 }]
    const picks = spreadFaces(wallFaces(grid, 19), 12, 4, avoid)
    expect(picks.length).toBeGreaterThan(0)
    const all = [...avoid, ...picks]
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++)
        expect(Math.max(Math.abs(all[i].tx - all[j].tx), Math.abs(all[i].ty - all[j].ty))).toBeGreaterThanOrEqual(4)
  })
})
