import { ANIMAL_POINTS } from '../config'
import { allGaps, build, gapKey, openGaps, pensOf, type Game, type Gap, type Player } from './board'
import { closingGaps, gapValue, safeGaps } from './analysis'
import { sheepdog, type Move } from './computer'
import type { Rng } from './rng'

/** A chain or loop of pens. `values` are the pens' points in taking order (along the chain or round the loop). */
export interface Component {
  pens: number[]
  loop: boolean
  values: number[]
}

/** A pen's side: the gap, its key, and the pen across it (if any). Cached per board size. */
interface Side {
  gap: Gap
  key: string
  other: number | undefined
}
const sideTables = new Map<number, Side[][]>()
function sideTable(n: number): Side[][] {
  let table = sideTables.get(n)
  if (!table) {
    table = Array.from({ length: n * n }, (_, pen) => {
      const r = Math.floor(pen / n)
      const c = pen % n
      const gaps: Gap[] = [
        { dir: 'h', r, c },
        { dir: 'h', r: r + 1, c },
        { dir: 'v', r, c },
        { dir: 'v', r, c: c + 1 },
      ]
      return gaps.map((gap) => ({ gap, key: gapKey(gap), other: pensOf(n, gap).find((p) => p !== pen) }))
    })
    sideTables.set(n, table)
  }
  return table
}

/** The open sides of a pen. (board.sides() counts the fenced ones; this is the same, without building keys.) */
const openSides = (g: Game, pen: number) => sideTable(g.n)[pen].filter((s) => !(s.key in g.fences))

/**
 * The chains and loops left on the board. Meant for positions with no safe gaps, where every unowned pen has at
 * most two open sides, except "junction" pens (three or four open sides) where chains meet. A junction is
 * listed as a chain of one: an approximation for the solver, which does not model chains merging once a
 * junction's arms are taken. foxMove only uses the solver at the leaves of a search on the real board, so the
 * moves it makes on and around junctions are still played out exactly.
 */
export function components(g: Game): Component[] {
  const n = g.n
  const open = Array.from({ length: n * n }, (_, p) => openSides(g, p))
  const live = open.map((o, p) => g.owners[p] === null && o.length > 0)
  const link = (p: number) => live[p] && open[p].length <= 2
  const linkNbrs = (p: number) => open[p].map((s) => s.other).filter((q): q is number => q !== undefined && link(q))
  const seen = new Set<number>()
  const comps: Component[] = []
  const make = (pens: number[], loop: boolean): Component => ({
    pens,
    loop,
    values: pens.map((p) => ANIMAL_POINTS[g.animals[p]]),
  })
  const walk = (start: number) => {
    const pens: number[] = []
    let prev = -1
    let p: number | undefined = start
    while (p !== undefined) {
      pens.push(p)
      seen.add(p)
      const from: number = p
      const next: number | undefined = linkNbrs(from).find((q) => q !== prev && !seen.has(q))
      prev = from
      p = next
    }
    return pens
  }
  // Chains start at an end: a link pen with fewer than two link neighbours.
  for (let p = 0; p < n * n; p++) if (link(p) && !seen.has(p) && linkNbrs(p).length < 2) comps.push(make(walk(p), false))
  // Every link pen left over sits on a loop.
  for (let p = 0; p < n * n; p++) if (link(p) && !seen.has(p)) comps.push(make(walk(p), true))
  for (let p = 0; p < n * n; p++) if (live[p] && !link(p)) comps.push(make([p], false))
  return comps
}

/** A component as the solver sees it. */
interface Part {
  key: string
  total: number
  /** What the receiver can hand back by double-dealing after a plain opening; the opener picks among these. */
  plainKeeps: number[]
  /** What the mover hands back if it opens with its gate and then double-deals; null when it can't. */
  gateKeep: number | null
}

function toPart(c: Component): Part {
  const v = c.values
  const len = v.length
  const total = v.reduce((a, b) => a + b, 0)
  let plainKeeps: number[] = []
  let gateKeep: number | null = null
  if (c.loop && len >= 4) {
    // The taker leaves the cheapest 4 in a row. (Approximation: the opener's choice of gap can rule some out.)
    let k = Infinity
    for (let i = 0; i < len; i++) k = Math.min(k, v[i] + v[(i + 1) % len] + v[(i + 2) % len] + v[(i + 3) % len])
    plainKeeps = [k]
    gateKeep = k
  } else if (len === 2) {
    // A plain opener builds between the two pens, so the receiver can't double-deal.
    // With a gate the mover opens an end and may hand both back.
    gateKeep = total
  } else if (len >= 3) {
    // A plain opener opens one end, which leaves the 2 pens at the far end as the receiver's only keep-back.
    const front = v[0] + v[1]
    const back = v[len - 2] + v[len - 1]
    plainKeeps = front === back ? [front] : [Math.min(front, back), Math.max(front, back)]
    gateKeep = Math.min(front, back)
  }
  const key = `${c.loop ? 'L' : 'C'}${len}/${total}/${plainKeeps.join('.')}/${gateKeep}`
  return { key, total, plainKeeps, gateKeep }
}

/**
 * The endgame solver. Moves considered, for the player who must open a component (no safe gaps, nothing to close):
 * - open C with a plain fence; the other player takes all of C and moves again, or double-deals (takes C minus
 *   the keep-back, gives the keep-back to the opener, who must move again);
 * - open C with the gate (if still held); the mover is then the taker, with the same two choices.
 *   (The plan's sketch had only "take it all" here; gate-then-double-deal is a real option and is included.)
 * Both gates are part of the state. Memoised negamax over sub-multisets of the components. Each distinct part
 * is interned as one character, so a state's key is its sorted characters plus the two gates; one solver can be
 * shared by many positions (foxMove scores every leaf of its search with the same one).
 */
function makeSolver() {
  const chars = new Map<string, string>()
  const table = new Map<string, Part>()
  const memo = new Map<string, number>()

  const encode = (comps: Component[]) =>
    comps
      .map((c) => {
        const part = toPart(c)
        let ch = chars.get(part.key)
        if (ch === undefined) {
          ch = String.fromCharCode(0x100 + chars.size)
          chars.set(part.key, ch)
          table.set(ch, part)
        }
        return ch
      })
      .sort()
      .join('')

  /** Margin for the mover; `s` = parts left, `gm`/`go` = mover's / other's gate. */
  const f = (s: string, gm: boolean, go: boolean): number => {
    if (s === '') return 0
    const id = s + (gm ? '1' : '0') + (go ? '1' : '0')
    const hit = memo.get(id)
    if (hit !== undefined) return hit
    let best = -Infinity
    for (let i = 0; i < s.length; i++) {
      if (i > 0 && s[i] === s[i - 1]) continue // identical parts: try one
      const c = table.get(s[i])!
      const rest = s.slice(0, i) + s.slice(i + 1)
      // Plain fence: the other player answers.
      const theyTakeAll = c.total + f(rest, go, gm)
      if (c.plainKeeps.length === 0) best = Math.max(best, -theyTakeAll)
      else {
        const moverAgain = f(rest, gm, go)
        for (const k of c.plainKeeps) best = Math.max(best, -Math.max(theyTakeAll, c.total - 2 * k - moverAgain))
      }
      // Gate: the mover keeps the turn and takes.
      if (gm) {
        best = Math.max(best, c.total + f(rest, false, go))
        if (c.gateKeep !== null) best = Math.max(best, c.total - 2 * c.gateKeep - f(rest, go, false))
      }
    }
    memo.set(id, best)
    return best
  }

  return (comps: Component[], gates: [boolean, boolean], toMove: Player, me: Player): number => {
    const other: Player = toMove === 0 ? 1 : 0
    const v = f(encode(comps), gates[toMove], gates[other])
    return toMove === me ? v : -v
  }
}

/** Best final point margin for `me` from here, both sides playing their best; `toMove` must open a component. */
export function solveEndgame(comps: Component[], gates: [boolean, boolean], toMove: Player, me: Player): number {
  return makeSolver()(comps, gates, toMove, me)
}

/** Same set as closingGaps(g), found from the 3-sided pens rather than by trying every open gap (much faster). */
function closers(g: Game): Gap[] {
  const out = new Map<string, Gap>()
  for (let p = 0; p < g.n * g.n; p++) {
    if (g.owners[p] !== null) continue
    const open = openSides(g, p)
    if (open.length === 1) out.set(open[0].key, open[0].gap)
  }
  return [...out.values()]
}

/**
 * The double-dealing fence, if the pens left to take are exactly the last 2 of a chain (one pen to close, its
 * neighbour at the chain's end) or the last 4 of a loop or chain opened at both ends. Building it ends the turn
 * and leaves those pens as pairs for the other player.
 */
function doubleDeal(g: Game): Gap | null {
  const n = g.n
  const caps: number[] = []
  for (let p = 0; p < n * n; p++) if (g.owners[p] === null && openSides(g, p).length === 1) caps.push(p)
  /** The 2-sided neighbour across a 3-sided pen's open side, with that neighbour's other open side. */
  const step = (a: number) => {
    const [side] = openSides(g, a)
    const b = side.other
    if (b === undefined || g.owners[b] !== null) return null
    const open = openSides(g, b)
    if (open.length !== 2) return null
    return { b, far: open.find((x) => x.key !== side.key)! }
  }
  if (caps.length === 1) {
    const s = step(caps[0])
    if (!s) return null
    // The far gap must be the chain's end: building it puts a side on no other unowned pen.
    const beyond = s.far.other
    return beyond === undefined || g.owners[beyond] !== null ? s.far.gap : null
  }
  if (caps.length === 2) {
    const [a, d] = caps
    const s1 = step(a)
    const s2 = step(d)
    if (!s1 || !s2 || s1.b === d || s2.b === a || s1.b === s2.b) return null
    return s1.far.key === s2.far.key ? s1.far.gap : null
  }
  return null
}

/** Searches the real board through captures and double-deals; the components solver scores the leaves. */
function makeSearch(n: number) {
  const keys = allGaps(n).map(gapKey)
  const memo = new Map<string, number>()
  const solve = makeSolver()
  const stateKey = (g: Game) =>
    keys.map((k) => (k in g.fences ? '1' : '0')).join('') + g.turn + Number(g.gates[0]) + Number(g.gates[1])

  /** Best margin of points still to come, for the player to move, in a position with no safe gaps. */
  const taker = (g: Game): number => {
    const key = stateKey(g)
    const hit = memo.get(key)
    if (hit !== undefined) return hit
    const closing = closers(g)
    let best: number
    if (closing.length === 0) best = solve(components(g), g.gates, g.turn, g.turn)
    else {
      best = -Infinity
      for (const c of closing) best = Math.max(best, gapValue(g, c) + taker(build(g, c, false).game))
      const dd = doubleDeal(g)
      if (dd) best = Math.max(best, -taker(build(g, dd, false).game))
    }
    memo.set(key, best)
    return best
  }
  return taker
}

interface Option {
  move: Move
  value: number
  /** Tie-break: lower is preferred (take before double-dealing; plain before spending the gate). */
  rank: number
}

/** Fox: Sheepdog while safe gaps last (never spending its gate), then a search over the chain endgame. */
export function foxMove(g: Game, rng: Rng): Move {
  const closing = closingGaps(g)
  const closingKeys = new Set(closing.map(gapKey))
  const quiet = safeGaps(g).filter((gap) => !closingKeys.has(gapKey(gap)))
  // Sheepdog closes the best pen or builds a safe gap here; it only reaches its gate when no safe gap is left.
  if (quiet.length > 0) return sheepdog(g, rng)

  const taker = makeSearch(g.n)
  const options: Option[] = []
  if (closing.length > 0) {
    for (const c of closing)
      options.push({ move: { gap: c, gate: false }, value: gapValue(g, c) + taker(build(g, c, false).game), rank: 0 })
    const dd = doubleDeal(g)
    if (dd) options.push({ move: { gap: dd, gate: false }, value: -taker(build(g, dd, false).game), rank: 1 })
  } else {
    for (const gap of openGaps(g)) {
      options.push({ move: { gap, gate: false }, value: -taker(build(g, gap, false).game), rank: 0 })
      if (g.gates[g.turn]) options.push({ move: { gap, gate: true }, value: taker(build(g, gap, true).game), rank: 1 })
    }
  }
  const top = Math.max(...options.map((o) => o.value))
  const best = options.filter((o) => o.value === top)
  const rank = Math.min(...best.map((o) => o.rank))
  const pool = best.filter((o) => o.rank === rank)
  // Nothing to choose from (a damaged board): fall back to Sheepdog rather than throw.
  if (pool.length === 0) return sheepdog(g, rng)
  return pool[Math.floor(rng() * pool.length)].move
}
