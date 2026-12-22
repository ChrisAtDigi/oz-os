import { ANIMAL_POINTS, type AnimalKind } from '../config'

export type Player = 0 | 1
/** h: r 0..n, c 0..n-1. v: r 0..n-1, c 0..n. */
export interface Gap {
  dir: 'h' | 'v'
  r: number
  c: number
}
export type GapKey = string
export const gapKey = (g: Gap): GapKey => `${g.dir}${g.r},${g.c}`

export interface Fence {
  by: Player
  gate: boolean
}
export interface Game {
  n: number
  /** Index r * n + c. */
  animals: AnimalKind[]
  fences: Record<GapKey, Fence>
  /** Per pen. */
  owners: (Player | null)[]
  scores: [number, number]
  turn: Player
  /** true = still has its gate. */
  gates: [boolean, boolean]
}

export function emptyGame(n: number, animals: AnimalKind[], starter: Player): Game {
  return {
    n,
    animals: [...animals],
    fences: {},
    owners: Array.from({ length: n * n }, () => null),
    scores: [0, 0],
    turn: starter,
    gates: [true, true],
  }
}

export function allGaps(n: number): Gap[] {
  const gaps: Gap[] = []
  for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) gaps.push({ dir: 'h', r, c })
  for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) gaps.push({ dir: 'v', r, c })
  return gaps
}

export const openGaps = (g: Game): Gap[] => allGaps(g.n).filter((gap) => !(gapKey(gap) in g.fences))

export function sides(g: Game, pen: number): number {
  const r = Math.floor(pen / g.n)
  const c = pen % g.n
  const edges: Gap[] = [
    { dir: 'h', r, c },
    { dir: 'h', r: r + 1, c },
    { dir: 'v', r, c },
    { dir: 'v', r, c: c + 1 },
  ]
  return edges.filter((e) => gapKey(e) in g.fences).length
}

/** The one or two pens a gap borders. */
export function pensOf(n: number, gap: Gap): number[] {
  const { r, c } = gap
  const cells: [number, number][] = gap.dir === 'h' ? [[r - 1, c], [r, c]] : [[r, c - 1], [r, c]]
  return cells.filter(([pr, pc]) => pr >= 0 && pr < n && pc >= 0 && pc < n).map(([pr, pc]) => pr * n + pc)
}

export function build(g: Game, gap: Gap, gate: boolean): { game: Game; closed: number[] } {
  const key = gapKey(gap)
  if (key in g.fences) throw new Error('gap taken')
  if (gate && !g.gates[g.turn]) throw new Error('no gate')

  const player = g.turn
  const game: Game = {
    ...g,
    animals: [...g.animals],
    fences: { ...g.fences, [key]: { by: player, gate } },
    owners: [...g.owners],
    scores: [...g.scores],
    gates: [...g.gates],
  }
  if (gate) game.gates[player] = false

  const closed = pensOf(g.n, gap).filter((pen) => game.owners[pen] === null && sides(game, pen) === 4)
  for (const pen of closed) {
    game.owners[pen] = player
    game.scores[player] += ANIMAL_POINTS[game.animals[pen]]
  }
  if (closed.length === 0 && !gate) game.turn = player === 0 ? 1 : 0
  return { game, closed }
}

export const isOver = (g: Game): boolean => g.owners.every((o) => o !== null)

export function winner(g: Game): Player | 'tie' {
  if (g.scores[0] === g.scores[1]) return 'tie'
  return g.scores[0] > g.scores[1] ? 0 : 1
}

/** Test helper: a game with the given fences placed (by player 0, no gates) and no pens claimed. */
export function fromFences(n: number, keys: GapKey[], animals?: AnimalKind[], turn: Player = 0): Game {
  const g = emptyGame(n, animals ?? Array.from({ length: n * n }, () => 'sheep' as const), turn)
  for (const key of keys) g.fences[key] = { by: 0, gate: false }
  return g
}
