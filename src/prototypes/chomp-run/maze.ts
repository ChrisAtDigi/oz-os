import { DIRS } from './config'

/** A square maze, indexed `grid[y][x]`: 1 is wall, 0 is floor. */
export type Grid = number[][]

/** A source of numbers in [0, 1). `Math.random` by default; tests pass a seeded one. */
export type Random = () => number

export interface Cell {
  tx: number
  ty: number
}

/** Whether (x, y) is inside the maze and open floor. */
export function isOpen(grid: Grid, x: number, y: number): boolean {
  const n = grid.length
  return y >= 0 && y < n && x >= 0 && x < n && grid[y][x] === 0
}

/** The cell one step from (x, y) in direction `d`. */
export function neighbour(x: number, y: number, d: number): Cell {
  return { tx: x + DIRS[d][0], ty: y + DIRS[d][1] }
}

/** Shuffle `a` in place and return it. */
export function shuffle<T>(a: T[], rand: Random = Math.random): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (rand() * (i + 1)) | 0
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Carve a maze by depth-first backtracking from (1, 1), then knock out some
 * single walls between two corridors so there are loops to escape mobs through.
 * `size` should be odd; the outer ring is always wall.
 */
export function genMaze(size: number, rand: Random = Math.random): Grid {
  const g: Grid = Array.from({ length: size }, () => Array<number>(size).fill(1))
  const st: [number, number][] = [[1, 1]]
  g[1][1] = 0
  while (st.length) {
    const [x, y] = st[st.length - 1]
    const opts: [number, number, number, number][] = []
    for (const [dx, dy] of DIRS) {
      const nx = x + dx * 2
      const ny = y + dy * 2
      if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && g[ny][nx] === 1) opts.push([nx, ny, dx, dy])
    }
    if (!opts.length) {
      st.pop()
      continue
    }
    const [nx, ny, dx, dy] = opts[(rand() * opts.length) | 0]
    g[y + dy][x + dx] = 0
    g[ny][nx] = 0
    st.push([nx, ny])
  }
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      if (g[y][x] !== 1) continue
      const h = g[y][x - 1] === 0 && g[y][x + 1] === 0 && g[y - 1][x] === 1 && g[y + 1][x] === 1
      const v = g[y - 1][x] === 0 && g[y + 1][x] === 0 && g[y][x - 1] === 1 && g[y][x + 1] === 1
      if ((h || v) && rand() < 0.14) g[y][x] = 0
    }
  return g
}

/** Steps from (sx, sy) to every cell, by breadth-first search. Walls and unreachable cells are -1. */
export function bfs(grid: Grid, sx: number, sy: number): number[][] {
  const n = grid.length
  const d = Array.from({ length: n }, () => Array<number>(n).fill(-1))
  const q: [number, number][] = [[sx, sy]]
  d[sy][sx] = 0
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]
    for (let k = 0; k < 4; k++) {
      const m = neighbour(x, y, k)
      if (isOpen(grid, m.tx, m.ty) && d[m.ty][m.tx] < 0) {
        d[m.ty][m.tx] = d[y][x] + 1
        q.push([m.tx, m.ty])
      }
    }
  }
  return d
}
