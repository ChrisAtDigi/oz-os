import { ANIMAL_POINTS } from '../config'
import { build, gapKey, openGaps, pensOf, sides, type Game, type Gap } from './board'

/** Pens a gap would close (4th side), not yet owned. */
export function closedBy(g: Game, gap: Gap): number[] {
  return pensOf(g.n, gap).filter((pen) => g.owners[pen] === null && sides(g, pen) === 3)
}

/** Points a gap would take right now. */
export const gapValue = (g: Game, gap: Gap): number =>
  closedBy(g, gap).reduce((sum, pen) => sum + ANIMAL_POINTS[g.animals[pen]], 0)

/** Gaps that close at least one pen. */
export const closingGaps = (g: Game): Gap[] => openGaps(g).filter((gap) => closedBy(g, gap).length > 0)

/** Gaps that bring no pen to 3 sides. */
export function safeGaps(g: Game): Gap[] {
  return openGaps(g).filter((gap) => {
    const key = gapKey(gap)
    const next = { ...g, fences: { ...g.fences, [key]: { by: g.turn, gate: false } } }
    return pensOf(g.n, gap).every((pen) => g.owners[pen] !== null || sides(next, pen) !== 3)
  })
}

/**
 * Points the other player could take straight after the player to move builds `gap` as a plain fence,
 * by greedily closing pens until none can be closed.
 */
export function giveaway(g: Game, gap: Gap): number {
  const mover = g.turn
  const other = mover === 0 ? 1 : 0
  let game = build(g, gap, false).game
  game = { ...game, turn: other }
  const before = game.scores[other]
  for (;;) {
    const next = closingGaps(game)[0]
    if (!next) break
    game = build(game, next, false).game
  }
  return game.scores[other] - before
}
