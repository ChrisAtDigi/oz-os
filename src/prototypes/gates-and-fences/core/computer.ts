import { LAMB_TAKE_CHANCE } from '../config'
import { gapKey, openGaps, pensOf, sides, type Game, type Gap } from './board'
import { closingGaps, gapValue, giveaway, safeGaps } from './analysis'
import { foxMove } from './fox'
import type { Rng } from './rng'

export type Level = 'lamb' | 'sheepdog' | 'fox'
export interface Move {
  gap: Gap
  gate: boolean
}

const pick = <T>(items: T[], rng: Rng): T => items[Math.floor(rng() * items.length)]

/** The items with the best score; ties broken by rng. */
function best<T>(items: T[], score: (t: T) => number, rng: Rng, dir: 1 | -1 = 1): T {
  let top = -Infinity
  let tied: T[] = []
  for (const it of items) {
    const s = score(it) * dir
    if (s > top) {
      top = s
      tied = [it]
    } else if (s === top) tied.push(it)
  }
  return pick(tied, rng)
}

/** Does building this gap give a goose pen its third side? */
function givesGooseThirdSide(g: Game, gap: Gap): boolean {
  const next = { ...g, fences: { ...g.fences, [gapKey(gap)]: { by: g.turn, gate: false } } }
  return pensOf(g.n, gap).some((pen) => g.owners[pen] === null && g.animals[pen] === 'goose' && sides(next, pen) === 3)
}

function lamb(g: Game, rng: Rng): Move {
  const closing = closingGaps(g)
  if (closing.length > 0 && rng() < LAMB_TAKE_CHANCE) return { gap: pick(closing, rng), gate: false }
  const closingKeys = new Set(closing.map(gapKey))
  const rest = openGaps(g).filter((x) => !closingKeys.has(gapKey(x)))
  const kind = rest.filter((x) => !givesGooseThirdSide(g, x))
  const pool = [kind, rest, openGaps(g)].find((p) => p.length > 0)
  if (!pool) throw new Error('no open gap')
  return { gap: pick(pool, rng), gate: false }
}

export function sheepdog(g: Game, rng: Rng): Move {
  const closing = closingGaps(g)
  if (closing.length > 0) return { gap: best(closing, (x) => gapValue(g, x), rng), gate: false }
  const safe = safeGaps(g)
  if (safe.length > 0) return { gap: pick(safe, rng), gate: false }
  const open = openGaps(g)
  if (g.gates[g.turn]) return { gap: best(open, (x) => giveaway(g, x), rng), gate: true }
  return { gap: best(open, (x) => giveaway(g, x), rng, -1), gate: false }
}

export function chooseMove(g: Game, level: Level, rng: Rng): Move {
  if (level === 'lamb') return lamb(g, rng)
  if (level === 'fox') return foxMove(g, rng)
  return sheepdog(g, rng)
}

/** chooseMove, but null when no gap is open (a damaged board), so the shell can fall back instead of stalling. */
export function tryChooseMove(g: Game, level: Level, rng: Rng): Move | null {
  if (openGaps(g).length === 0) return null
  try {
    return chooseMove(g, level, rng)
  } catch {
    return null
  }
}
