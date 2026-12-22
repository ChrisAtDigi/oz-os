import { describe, expect, it } from 'vitest'
import { generateCave } from './cave'
import { createWildGame, wildConfig } from './wild'
import type { Cell } from './types'

const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 1)
const CAVES = [1, 5, 12]

/** Path distance from `from` to every open cell; -1 for rock or unreachable. */
function distances(width: number, height: number, walls: Cell[], from: Cell): Int32Array {
  const solid = new Uint8Array(width * height)
  for (const w of walls) solid[w.y * width + w.x] = 1
  const dist = new Int32Array(width * height).fill(-1)
  const queue = [from.y * width + from.x]
  dist[queue[0]] = 0
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]
    const x = i % width
    const y = (i - x) / width
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const j = ny * width + nx
      if (solid[j] || dist[j] >= 0) continue
      dist[j] = dist[i] + 1
      queue.push(j)
    }
  }
  return dist
}

function forEachCave(fn: (cave: number, seed: number) => void) {
  for (const cave of CAVES) for (const seed of SEEDS) fn(cave, seed)
}

describe('cave generation', () => {
  it('every open cell is reachable from the start', () => {
    forEachCave((cave, seed) => {
      const c = generateCave(cave, seed)
      const solid = new Set(c.walls.map((w) => w.y * c.width + w.x))
      expect(solid.has(c.start.y * c.width + c.start.x)).toBe(false)
      const dist = distances(c.width, c.height, c.walls, c.start)
      for (let i = 0; i < dist.length; i++) {
        if (!solid.has(i)) expect(dist[i], `cave ${cave} seed ${seed} cell ${i}`).toBeGreaterThanOrEqual(0)
      }
    })
  })

  it('has no one-wide passages, so the snake can always turn round', () => {
    forEachCave((cave, seed) => {
      const c = generateCave(cave, seed)
      const solid = new Uint8Array(c.width * c.height)
      for (const w of c.walls) solid[w.y * c.width + w.x] = 1
      const open = (x: number, y: number) => x >= 0 && y >= 0 && x < c.width && y < c.height && !solid[y * c.width + x]
      for (let y = 0; y < c.height; y++) {
        for (let x = 0; x < c.width; x++) {
          if (!open(x, y)) continue
          const inBlock = [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(
            ([ox, oy]) => open(x + ox, y + oy) && open(x + ox + 1, y + oy) && open(x + ox, y + oy + 1) && open(x + ox + 1, y + oy + 1),
          )
          expect(inBlock, `cave ${cave} seed ${seed} (${x}, ${y})`).toBe(true)
        }
      }
    })
  })

  it('the crack is reachable and far from the start', () => {
    forEachCave((cave, seed) => {
      const c = generateCave(cave, seed)
      const dist = distances(c.width, c.height, c.walls, c.start)
      const d = dist[c.crack.y * c.width + c.crack.x]
      expect(d).toBeGreaterThan(0)
      const all = Array.from(dist).filter((v) => v >= 0).sort((a, b) => a - b)
      // In the farthest tenth by path distance.
      expect(d).toBeGreaterThanOrEqual(all[Math.floor(0.9 * (all.length - 1))])
    })
  })

  it('there are enough bugs to open the seal with spare', () => {
    forEachCave((cave, seed) => {
      const s = createWildGame(cave, seed)
      const w = s.wild!
      const seal = wildConfig(cave).seal
      expect(w.bugs.length).toBeGreaterThanOrEqual(seal + 3)
      const solid = new Set(s.config.walls.map((c) => c.y * s.config.width + c.x))
      const taken = new Set(s.snake.map((c) => c.y * s.config.width + c.x))
      taken.add(w.crack.cell.y * s.config.width + w.crack.cell.x)
      const seen = new Set<number>()
      for (const b of w.bugs) {
        const k = b.cell.y * s.config.width + b.cell.x
        expect(solid.has(k)).toBe(false)
        expect(taken.has(k)).toBe(false)
        expect(seen.has(k)).toBe(false)
        seen.add(k)
      }
      // The snake starts on open ground.
      for (const c of s.snake) expect(solid.has(c.y * s.config.width + c.x)).toBe(false)
      // No heart-bug in the first cave.
      if (cave === 1) expect(w.bugs.some((b) => b.kind === 'heart')).toBe(false)
    })
  })

  it('one heart-bug in every cave from cave 2, even with full hearts', () => {
    for (const cave of [2, 3, 6]) {
      const s = createWildGame(cave, 7)
      expect(s.wild!.hearts).toBe(3)
      expect(s.wild!.bugs.filter((b) => b.kind === 'heart')).toHaveLength(1)
    }
  })

  it('same seed, same cave', () => {
    expect(generateCave(5, 42)).toEqual(generateCave(5, 42))
    expect(generateCave(5, 42)).not.toEqual(generateCave(5, 43))
    const a = createWildGame(3, 9)
    const b = createWildGame(3, 9)
    expect(a.wild!.bugs).toEqual(b.wild!.bugs)
    expect(a.seed).toBe(b.seed)
  })
})
