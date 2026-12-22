import { FARMER_CELLS_TALL, FARMER_IDLE_OFFSET, INPUT_LOCK_MAX_MS, POP_MS } from './config'
import { allGaps, gapKey, isOver, winner, type Gap, type Player } from './core/board'
import { gapMid, type Layout } from './core/geometry'
import type { Match } from './core/match'

/** The computer may start its 700 ms wait: its turn, and nothing paused, hidden or mid-build. */
export function computerMayMove(o: {
  computerTurn: boolean
  paused: boolean
  visible: boolean
  pageHidden: boolean
  locked: boolean
}): boolean {
  return o.computerTurn && !o.paused && o.visible && !o.pageHidden && !o.locked
}

/** How long input waits after a build: the walk and the pop, capped; with reduced motion, one fade. */
export function lockMs(walk: number, reduced: boolean): number {
  return reduced ? Math.min(POP_MS, INPUT_LOCK_MAX_MS) : Math.min(walk + POP_MS, INPUT_LOCK_MAX_MS)
}

/** A finished game against the computer, from the child's (player 0's) side; otherwise null. */
export function resultFor(m: Match): 'won' | 'lost' | 'tied' | null {
  if (m.mode.kind !== 'computer' || !isOver(m.game)) return null
  const w = winner(m.game)
  return w === 'tie' ? 'tied' : w === 0 ? 'won' : 'lost'
}

/** The corner post by a farmer's spot off the board: Pip bottom-left, Moss top-right. */
export function homePost(who: Player, n: number): { r: number; c: number } {
  return who === 0 ? { r: n, c: 0 } : { r: 0, c: n }
}

/**
 * Does the farmer who just built walk home once the fence is up? Yes when the turn has
 * passed or the game is over; no while they keep building (a closed pen, or a gate).
 */
export function walksHome(builder: Player, turnNow: Player, over: boolean): boolean {
  return over || turnNow !== builder
}

const ARROWS: Record<string, { x: number; y: number }> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
}
const UNIT: Layout = { cell: 1, x0: 0, y0: 0 }
/** Sideways distance counts this much more than distance along the arrow. */
const SIDEWAYS_WEIGHT = 2

/** The keyboard highlight after an arrow key: the closest gap that way (or the first gap, or no move). */
export function moveFocus(n: number, focus: Gap | null, key: string): Gap | null {
  const gaps = allGaps(n)
  if (!focus) return gaps[0] ?? null
  const d = ARROWS[key]
  if (!d) return focus
  const from = gapMid(UNIT, focus)
  let best: Gap = focus
  let bestScore = Infinity
  for (const g of gaps) {
    if (gapKey(g) === gapKey(focus)) continue
    const m = gapMid(UNIT, g)
    const dx = m.x - from.x
    const dy = m.y - from.y
    const along = dx * d.x + dy * d.y
    if (along <= 0) continue
    const sideways = Math.abs(dx * d.y - dy * d.x)
    const score = along + SIDEWAYS_WEIGHT * sideways
    if (score < bestScore) {
      bestScore = score
      best = g
    }
  }
  return best
}

/**
 * Where a farmer waits while it isn't their turn: just outside the board, Pip off the
 * bottom-left corner and Moss off the top-right, kept inside the drawing box. Feet position.
 */
export function idleSpot(player: Player, n: number, l: Layout, box: { w: number; h: number }): { x: number; y: number } {
  const side = l.cell * n
  const off = l.cell * FARMER_IDLE_OFFSET
  const halfW = (l.cell * FARMER_CELLS_TALL) / 2
  const tall = l.cell * FARMER_CELLS_TALL
  const want = player === 0 ? { x: l.x0 - off, y: l.y0 + side + off } : { x: l.x0 + side + off, y: l.y0 - off }
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi))
  return { x: clamp(want.x, halfW, box.w - halfW), y: clamp(want.y, tall, box.h) }
}
