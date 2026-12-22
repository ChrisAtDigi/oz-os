import { MIN_CELL_PX, TAP_BAND_CELL, TAP_BAND_MIN_PX, WALK_MS } from '../config'
import { allGaps, type Gap } from './board'

/** px; the board's top-left post is at (x0, y0). */
export interface Layout {
  cell: number
  x0: number
  y0: number
}

export function layoutFor(n: number, w: number, h: number, pad: number): Layout {
  const cell = Math.min((w - 2 * pad) / n, (h - 2 * pad) / n)
  return { cell, x0: (w - cell * n) / 2, y0: (h - cell * n) / 2 }
}

export function fits(n: number, w: number, h: number, pad: number): boolean {
  return layoutFor(n, w, h, pad).cell >= MIN_CELL_PX
}

export function gapMid(l: Layout, gap: Gap): { x: number; y: number } {
  return gap.dir === 'h'
    ? { x: l.x0 + (gap.c + 0.5) * l.cell, y: l.y0 + gap.r * l.cell }
    : { x: l.x0 + gap.c * l.cell, y: l.y0 + (gap.r + 0.5) * l.cell }
}

/**
 * The gap whose midpoint is closest to (x, y), or null when that is farther than cell/2 or the point
 * is outside the band round the gap's fence line (measured at right angles to the line), so a tap on
 * the animal in the middle of a pen builds nothing.
 */
export function nearestGap(n: number, l: Layout, x: number, y: number): Gap | null {
  let best: Gap | null = null
  let bestM = { x: 0, y: 0 }
  let bestD = Infinity
  for (const gap of allGaps(n)) {
    const m = gapMid(l, gap)
    const d = Math.hypot(m.x - x, m.y - y)
    if (d < bestD) {
      bestD = d
      best = gap
      bestM = m
    }
  }
  if (!best || bestD > l.cell / 2) return null
  const across = best.dir === 'h' ? Math.abs(y - bestM.y) : Math.abs(x - bestM.x)
  return across <= Math.max(TAP_BAND_MIN_PX, l.cell * TAP_BAND_CELL) ? best : null
}

/** Where the farmer stands after building: the gap's top/left end post. */
export function nearestPost(to: Gap): { r: number; c: number } {
  return { r: to.r, c: to.c }
}

export function walkMs(fromPost: { r: number; c: number }, to: Gap): number {
  return postWalkMs(fromPost, nearestPost(to))
}

/** How long a walk from post to post takes: by the number of steps along the fence lines. */
export function postWalkMs(a: { r: number; c: number }, b: { r: number; c: number }): number {
  const steps = Math.abs(a.r - b.r) + Math.abs(a.c - b.c)
  return Math.min(WALK_MS.max, Math.max(WALK_MS.min, WALK_MS.min + WALK_MS.perStep * steps))
}

export interface WalkPath {
  x: number[]
  y: number[]
  /** When each corner is reached, as fractions of the walk (keyframe times). */
  times: number[]
}

/**
 * The farmer's walk in px: along the fence lines, an L shape (across first, then up or down),
 * so the corner comes at its share of the distance.
 */
export function walkPath(from: { x: number; y: number }, to: { x: number; y: number }): WalkPath {
  const across = Math.abs(to.x - from.x)
  const down = Math.abs(to.y - from.y)
  const total = across + down
  const corner = total === 0 ? 0.5 : across / total
  return { x: [from.x, to.x, to.x], y: [from.y, from.y, to.y], times: [0, corner, 1] }
}
