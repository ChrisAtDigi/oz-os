import { ANIMAL_POINTS, FARMER_COLOURS } from '../config'
import { allGaps, gapKey, isOver, type Game } from './board'
import type { Level } from './computer'
import type { Match } from './match'

/** Where the game in progress and the won / lost record are kept in the browser. */
export const GAME_KEY = 'oz.gates-and-fences.game'
export const RECORD_KEY = 'oz.gates-and-fences.record'

export type Record3 = { won: number; lost: number; tied: number }
type Record3s = Record<Level, Record3>

const LEVELS: Level[] = ['lamb', 'sheepdog', 'fox']

function defaultStorage(): Storage {
  return globalThis.localStorage
}

/** Bests/records seen this session, so blocked storage still shows the right record. */
let sessionRecord: Record3s | null = null

const emptyRecord = (): Record3s => ({
  lamb: { won: 0, lost: 0, tied: 0 },
  sheepdog: { won: 0, lost: 0, tied: 0 },
  fox: { won: 0, lost: 0, tied: 0 },
})

const count = (x: unknown): number => (typeof x === 'number' && Number.isSafeInteger(x) && x >= 0 ? x : 0)

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Does this look enough like a Match to resume? */
function looksLikeMatch(m: unknown): m is Match {
  if (!isObject(m) || !isObject(m.game) || !isObject(m.mode)) return false
  const g = m.game
  const n = g.n
  if (n !== 3 && n !== 4 && n !== 5) return false
  if (!isObject(g.fences)) return false
  if (!Array.isArray(g.owners) || g.owners.length !== n * n) return false
  if (!Array.isArray(g.animals) || g.animals.length !== n * n) return false
  if (!Array.isArray(g.scores) || g.scores.length !== 2) return false
  if (!Array.isArray(g.gates) || g.gates.length !== 2) return false
  if (g.turn !== 0 && g.turn !== 1) return false
  if (!Array.isArray(m.colours) || m.colours.length !== 2) return false
  if (!m.colours.every((c) => typeof c === 'string' && Object.prototype.hasOwnProperty.call(FARMER_COLOURS, c))) return false
  if (!g.animals.every((a) => typeof a === 'string' && Object.prototype.hasOwnProperty.call(ANIMAL_POINTS, a))) return false
  // Every gap fenced but the game not over: the computer would have nothing to build.
  if (allGaps(n).every((gap) => gapKey(gap) in (g.fences as object)) && !isOver(g as unknown as Game)) return false
  if (!Array.isArray(m.turnStarts) || !Array.isArray(m.lastClosed)) return false
  return m.mode.kind === 'two' || (m.mode.kind === 'computer' && LEVELS.includes(m.mode.level as Level))
}

export function saveMatch(m: Match, s?: Pick<Storage, 'setItem'>): void {
  try {
    ;(s ?? defaultStorage()).setItem(GAME_KEY, JSON.stringify({ v: 1, match: m }))
  } catch {
    // Storage is blocked: the game just can't be carried on later.
  }
}

export function loadMatch(s?: Pick<Storage, 'getItem'>): Match | null {
  try {
    const raw = (s ?? defaultStorage()).getItem(GAME_KEY)
    if (raw === null) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isObject(parsed) || parsed.v !== 1 || !looksLikeMatch(parsed.match)) return null
    return parsed.match
  } catch {
    return null
  }
}

export function clearMatch(s?: Pick<Storage, 'removeItem'>): void {
  try {
    ;(s ?? defaultStorage()).removeItem(GAME_KEY)
  } catch {
    // Nothing to do.
  }
}

export function loadRecord(s?: Pick<Storage, 'getItem'>): Record3s {
  let raw: string | null
  try {
    raw = (s ?? defaultStorage()).getItem(RECORD_KEY)
  } catch {
    // Storage is blocked: use what this session has seen.
    return sessionRecord ?? emptyRecord()
  }
  const out = emptyRecord()
  if (raw === null) return out
  try {
    const parsed: unknown = JSON.parse(raw)
    if (isObject(parsed) && parsed.v === 1 && isObject(parsed.record)) {
      for (const l of LEVELS) {
        const r = parsed.record[l]
        if (isObject(r)) out[l] = { won: count(r.won), lost: count(r.lost), tied: count(r.tied) }
      }
    }
  } catch {
    // Junk: start again from nothing.
  }
  return out
}

export function addResult(
  level: Level,
  r: 'won' | 'lost' | 'tied',
  s?: Pick<Storage, 'getItem' | 'setItem'>,
): Record3s {
  const record = loadRecord(s)
  record[level] = { ...record[level], [r]: record[level][r] + 1 }
  sessionRecord = record
  try {
    ;(s ?? defaultStorage()).setItem(RECORD_KEY, JSON.stringify({ v: 1, record }))
  } catch {
    // Blocked: the record lasts until the page reloads.
  }
  return record
}

/** For tests: forget the record remembered this session. */
export function forgetSessionRecord(): void {
  sessionRecord = null
}
