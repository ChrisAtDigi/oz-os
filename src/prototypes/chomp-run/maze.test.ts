import { describe, expect, it } from 'vitest'
import { bfs, genMaze, type Grid } from './maze'

/** A small seeded generator (mulberry32), so a maze can be made twice. */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SIZES = [15, 21, 31]

describe('genMaze', () => {
  it.each(SIZES)('walls in the whole border at size %i', (size) => {
    const g = genMaze(size, seeded(size))
    expect(g).toHaveLength(size)
    for (let i = 0; i < size; i++) {
      expect(g[0][i]).toBe(1)
      expect(g[size - 1][i]).toBe(1)
      expect(g[i][0]).toBe(1)
      expect(g[i][size - 1]).toBe(1)
    }
  })

  it.each(SIZES)('can reach every floor cell from the start at size %i', (size) => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = genMaze(size, seeded(seed * 97 + size))
      expect(g[1][1]).toBe(0)
      const d = bfs(g, 1, 1)
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) if (g[y][x] === 0) expect(d[y][x]).toBeGreaterThanOrEqual(0)
    }
  })

  it('makes the same maze from the same seed, and a different one from another', () => {
    const a = genMaze(21, seeded(42))
    const b = genMaze(21, seeded(42))
    const c = genMaze(21, seeded(43))
    expect(a).toEqual(b)
    expect(a).not.toEqual(c)
  })
})

describe('bfs', () => {
  // 1 1 1 1 1
  // 1 0 0 0 1
  // 1 1 1 0 1
  // 1 0 0 0 1
  // 1 1 1 1 1
  const grid: Grid = [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ]

  it('counts steps along the corridor', () => {
    const d = bfs(grid, 1, 1)
    expect(d[1][1]).toBe(0)
    expect(d[1][3]).toBe(2)
    expect(d[2][3]).toBe(3)
    expect(d[3][1]).toBe(6)
  })

  it('marks walls and cut-off cells -1', () => {
    const cut = grid.map((row) => [...row])
    cut[2][3] = 1
    const d = bfs(cut, 1, 1)
    expect(d[0][0]).toBe(-1)
    expect(d[3][1]).toBe(-1)
    expect(d[1][3]).toBe(2)
  })
})
