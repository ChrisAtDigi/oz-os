import { nextRandom } from '../../../game/random'
import { CONFIG } from '../config'
import type { Cell, Dir } from './types'

/**
 * Wild's caves: chambers joined by winding tunnels, carved from solid rock.
 *
 * Every open cell is part of an open 2 x 2 block, so there are no one-wide
 * passages or dead ends: a snake that bumps can always turn and get out. Every
 * open cell is reachable from the start, and the crack lies among the farthest
 * tenth of cells by path distance. Pure: the same cave and seed give the same
 * cave.
 */

export interface Cave {
  width: number
  height: number
  walls: Cell[]
  start: Cell
  startDir: Dir
  crack: Cell
  /** The seed after every draw, for whatever is placed next. */
  seed: number
}

const STEPS: Cell[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]

/** A grid with 1 for every blocked cell. */
export function solidGrid(width: number, height: number, walls: Cell[]): Uint8Array {
  const solid = new Uint8Array(width * height)
  for (const w of walls) if (w.x >= 0 && w.y >= 0 && w.x < width && w.y < height) solid[w.y * width + w.x] = 1
  return solid
}

/** Steps from `from` to every open cell by path; -1 for rock and cells out of reach. */
export function distances(width: number, height: number, solid: Uint8Array, from: Cell): Int32Array {
  const dist = new Int32Array(width * height).fill(-1)
  const first = from.y * width + from.x
  if (solid[first]) return dist
  const queue = [first]
  dist[first] = 0
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]
    const x = i % width
    const y = (i - x) / width
    for (const s of STEPS) {
      const nx = x + s.x
      const ny = y + s.y
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const j = ny * width + nx
      if (solid[j] || dist[j] >= 0) continue
      dist[j] = dist[i] + 1
      queue.push(j)
    }
  }
  return dist
}

export function generateCave(cave: number, seed: number): Cave {
  const c = CONFIG.wild
  let s = seed >>> 0
  const rand = () => {
    const r = nextRandom(s)
    s = r.seed
    return r.value
  }
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))

  const size = c.size(Math.max(1, Math.floor(cave) || 1))
  const width = size
  const height = size
  const open = new Uint8Array(width * height)
  // The outer ring stays rock.
  const carve = (x: number, y: number) => {
    if (x >= 1 && y >= 1 && x <= width - 2 && y <= height - 2) open[y * width + x] = 1
  }
  const brush = (x: number, y: number) => {
    carve(x, y)
    carve(x + 1, y)
    carve(x, y + 1)
    carve(x + 1, y + 1)
  }
  const isOpen = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && open[y * width + x] === 1

  // The start chamber: room for the snake's body behind the head and a few cells ahead.
  const start = { x: int(6, Math.floor(width * 0.3)), y: int(4, height - 6) }
  for (let y = start.y - 2; y <= start.y + 2; y++) for (let x = start.x - 5; x <= start.x + 3; x++) carve(x, y)

  // Chambers: ragged discs scattered over the cave.
  const centres: Cell[] = [{ x: start.x - 1, y: start.y }]
  const count = Math.max(3, Math.round((width * height) / c.cellsPerChamber))
  for (let i = 0; i < count; i++) {
    const centre = { x: int(3, width - 4), y: int(3, height - 4) }
    const r = int(c.chamberRadius.min, c.chamberRadius.max)
    const reach = r + 1
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        if (dx * dx + dy * dy <= r * r + rand() * r * 1.5) carve(centre.x + dx, centre.y + dy)
      }
    }
    centres.push(centre)
  }

  // Tunnels: a winding 2-wide walk from a to b.
  const tunnel = (a: Cell, b: Cell) => {
    let x = Math.min(Math.max(a.x, 1), width - 3)
    let y = Math.min(Math.max(a.y, 1), height - 3)
    const tx = Math.min(Math.max(b.x, 1), width - 3)
    const ty = Math.min(Math.max(b.y, 1), height - 3)
    for (let guard = 0; (x !== tx || y !== ty) && guard < width * height * 4; guard++) {
      brush(x, y)
      if (rand() < 0.65) {
        if (x !== tx && (y === ty || rand() < 0.5)) x += Math.sign(tx - x)
        else y += Math.sign(ty - y)
      } else {
        const step = STEPS[int(0, 3)]
        x = Math.min(Math.max(x + step.x, 1), width - 3)
        y = Math.min(Math.max(y + step.y, 1), height - 3)
      }
    }
    brush(tx, ty)
  }
  // Each chamber joins the nearest one before it, so all are linked to the start...
  for (let i = 1; i < centres.length; i++) {
    let best = 0
    let bestD = Infinity
    for (let j = 0; j < i; j++) {
      const d = Math.abs(centres[i].x - centres[j].x) + Math.abs(centres[i].y - centres[j].y)
      if (d < bestD) {
        bestD = d
        best = j
      }
    }
    tunnel(centres[i], centres[best])
  }
  // ...and a few extra tunnels make loops, so not every way is there-and-back.
  const loops = Math.floor(centres.length / 4)
  for (let i = 0; i < loops; i++) tunnel(centres[int(0, centres.length - 1)], centres[int(0, centres.length - 1)])

  // Thicken: every open cell must sit in an open 2 x 2 block.
  for (let y = 1; y <= height - 2; y++) {
    for (let x = 1; x <= width - 2; x++) {
      if (!isOpen(x, y)) continue
      const inBlock = [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(
        ([ox, oy]) => isOpen(x + ox, y + oy) && isOpen(x + ox + 1, y + oy) && isOpen(x + ox, y + oy + 1) && isOpen(x + ox + 1, y + oy + 1),
      )
      if (!inBlock) brush(x + 1 <= width - 2 ? x : x - 1, y + 1 <= height - 2 ? y : y - 1)
    }
  }

  // Anything cut off from the start goes back to rock. (A 2 x 2 block is connected,
  // so this never breaks the thickness of what stays.)
  const solid = new Uint8Array(width * height)
  for (let i = 0; i < open.length; i++) solid[i] = open[i] ? 0 : 1
  const dist = distances(width, height, solid, start)
  const walls: Cell[] = []
  const reach: number[] = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (dist[i] < 0) walls.push({ x, y })
      else reach.push(dist[i])
    }
  }

  // The crack: a random cell among the farthest tenth by path.
  const sorted = [...reach].sort((a, b) => a - b)
  const far = sorted[Math.floor(0.9 * (sorted.length - 1))]
  const candidates: Cell[] = []
  for (let i = 0; i < dist.length; i++) if (dist[i] >= far && dist[i] > 0) candidates.push({ x: i % width, y: Math.floor(i / width) })
  const crack = candidates[int(0, candidates.length - 1)]

  return { width, height, walls, start, startDir: 'right', crack, seed: s }
}
