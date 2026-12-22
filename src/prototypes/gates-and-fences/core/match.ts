import { PENS, type FarmerColour, type Size } from '../config'
import { placeAnimals } from './animals'
import { build, emptyGame, isOver, type Game, type Gap, type Player } from './board'
import type { Level, Move } from './computer'
import { makeRng } from './rng'

export type Mode = { kind: 'computer'; level: Level } | { kind: 'two' }

export interface Match {
  mode: Mode
  size: Size
  seed: number
  colours: [FarmerColour, FarmerColour]
  game: Game
  gateArmed: boolean
  /** Snapshot at the start of each of the human's turns (computer mode only). */
  turnStarts: Game[]
  /** Pens closed by the last build, for the hop / "+N". */
  lastClosed: number[]
}

export type MatchAction =
  | { type: 'build'; gap: Gap }
  | { type: 'toggleGate' }
  | { type: 'undo' }
  | { type: 'computer'; move: Move }

export function newMatch(o: {
  mode: Mode
  size: Size
  seed: number
  colours: [FarmerColour, FarmerColour]
  starter: Player
}): Match {
  const computer = o.mode.kind === 'computer'
  const game = emptyGame(PENS[o.size], placeAnimals(o.size, makeRng(o.seed)), computer ? 0 : o.starter)
  return {
    mode: o.mode,
    size: o.size,
    seed: o.seed,
    colours: o.colours,
    game,
    gateArmed: false,
    turnStarts: computer ? [game] : [],
    lastClosed: [],
  }
}

export const isComputerTurn = (m: Match): boolean =>
  m.mode.kind === 'computer' && m.game.turn === 1 && !isOver(m.game)

const sameGame = (a: Game, b: Game): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)

/** Index of the latest turn-start snapshot that differs from the current game, or -1. */
function undoIndex(m: Match): number {
  for (let i = m.turnStarts.length - 1; i >= 0; i--) if (!sameGame(m.turnStarts[i], m.game)) return i
  return -1
}

export function canUndo(m: Match): boolean {
  return m.mode.kind === 'computer' && !isComputerTurn(m) && !isOver(m.game) && undoIndex(m) >= 0
}

export const nextStarter = (prev: Player): Player => (prev === 0 ? 1 : 0)

function apply(m: Match, gap: Gap, gate: boolean): Match {
  let result: { game: Game; closed: number[] }
  try {
    result = build(m.game, gap, gate)
  } catch {
    return m
  }
  const { game, closed } = result
  const startsHumanTurn = m.mode.kind === 'computer' && game.turn === 0 && m.game.turn !== 0
  return {
    ...m,
    game,
    gateArmed: false,
    lastClosed: closed,
    turnStarts: startsHumanTurn ? [...m.turnStarts, game] : m.turnStarts,
  }
}

export function reduce(m: Match, a: MatchAction): Match {
  switch (a.type) {
    case 'build':
      if (isOver(m.game) || isComputerTurn(m)) return m
      return apply(m, a.gap, m.gateArmed)
    case 'computer':
      if (!isComputerTurn(m)) return m
      return apply(m, a.move.gap, a.move.gate)
    case 'toggleGate':
      if (isOver(m.game) || isComputerTurn(m)) return m
      if (!m.game.gates[m.game.turn]) return m
      return { ...m, gateArmed: !m.gateArmed }
    case 'undo': {
      if (!canUndo(m)) return m
      const i = undoIndex(m)
      return { ...m, game: m.turnStarts[i], turnStarts: m.turnStarts.slice(0, i + 1), gateArmed: false, lastClosed: [] }
    }
  }
}
