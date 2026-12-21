import type { Puzzle, Size } from './types'

/**
 * Arrow Word's saves: best times, the daily streak, clean solves, the South
 * African switch and the game in progress. Storage can be blocked (private
 * mode): then bests are remembered until the page reloads and play goes on.
 * Pattern: src/prototypes/snakesnake/best.ts. No Date here: the shell passes the day in.
 */
type Store = Pick<Storage, 'getItem'>
type WritableStore = Pick<Storage, 'getItem' | 'setItem'>
type RemovableStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const KEY = {
  best: (size: Size) => `oz.arrow-word.best.${size}`,
  streak: 'oz.arrow-word.streak',
  clean: 'oz.arrow-word.clean',
  sa: 'oz.arrow-word.sa',
  progress: 'oz.arrow-word.progress',
}

/** Values seen this session, so blocked storage still shows the right best, streak and count. */
const session = new Map<string, string>()

/** For tests: forget what was remembered this session. */
export function forgetSessionSaves(): void {
  session.clear()
}

function defaultStorage(): Storage {
  return globalThis.localStorage
}

function read(key: string, storage?: Store): string | null {
  try {
    const raw = (storage ?? defaultStorage()).getItem(key)
    if (raw !== null) return raw
  } catch {
    // Blocked: fall back to this session's copy.
  }
  return session.get(key) ?? null
}

function write(key: string, value: string, storage?: WritableStore): void {
  session.set(key, value)
  try {
    ;(storage ?? defaultStorage()).setItem(key, value)
  } catch {
    // Blocked: kept for this session only.
  }
}

function positiveInt(raw: string | null): number | null {
  if (raw === null || !/^\d+$/.test(raw)) return null
  const n = Number(raw)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/** The best (lowest) solve time in ms for this size, or null. */
export function loadBestTime(size: Size, storage?: Store): number | null {
  return positiveInt(read(KEY.best(size), storage))
}

/** Keep `ms` if it beats the best. Returns the best to show, even if storage fails. */
export function saveBestTime(size: Size, ms: number, storage?: WritableStore): number {
  const v = Math.max(1, Math.floor(ms))
  const old = loadBestTime(size, storage)
  if (old !== null && old <= v) return old
  write(KEY.best(size), String(v), storage)
  return v
}

export interface Streak {
  count: number
  lastDay: string | null
}

export function loadStreak(storage?: Store): Streak {
  try {
    const raw = read(KEY.streak, storage)
    if (raw === null) return { count: 0, lastDay: null }
    const v: unknown = JSON.parse(raw)
    if (typeof v === 'object' && v !== null) {
      const { count, lastDay } = v as Record<string, unknown>
      if (typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 && typeof lastDay === 'string') {
        return { count, lastDay }
      }
    }
  } catch {
    // Junk: start again.
  }
  return { count: 0, lastDay: null }
}

/** Days since 1970-01-01 for a valid 'YYYY-MM-DD' (Gregorian, leap years included), else null. Pure arithmetic: no Date. */
function dayNumber(day: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1) return null
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
  const dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]
  if (d > dim) return null
  // days-from-civil (March-based year so the leap day falls at the end).
  const yy = mo <= 2 ? y - 1 : y
  const era = Math.floor(yy / 400)
  const yoe = yy - era * 400
  const doy = Math.floor((153 * (mo + (mo > 2 ? -3 : 9)) + 2) / 5) + d - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146_097 + doe - 719_468
}

/**
 * Record a solve on local day `day` ('YYYY-MM-DD'). Same day: unchanged. Next
 * calendar day: +1. Any later gap: back to 1. An earlier day (clock moved back)
 * or a junk `day`: unchanged (`lastDay` is '' only if there has never been a solve).
 */
export function recordSolve(day: string, storage?: WritableStore): { count: number; lastDay: string } {
  const prev = loadStreak(storage)
  const today = dayNumber(day)
  if (today === null) return { count: prev.count, lastDay: prev.lastDay ?? '' }
  const last = prev.lastDay === null ? null : dayNumber(prev.lastDay)
  let count: number
  if (last === null) count = 1
  else if (today === last) return { count: prev.count, lastDay: prev.lastDay as string }
  else if (today < last) return { count: prev.count, lastDay: prev.lastDay as string }
  else count = today === last + 1 ? prev.count + 1 : 1
  const next = { count, lastDay: day }
  write(KEY.streak, JSON.stringify(next), storage)
  return next
}

/** Solves finished without any hint, check or reveal. */
export function loadClean(storage?: Store): number {
  return positiveInt(read(KEY.clean, storage)) ?? 0
}

export function addClean(storage?: WritableStore): number {
  const n = loadClean(storage) + 1
  write(KEY.clean, String(n), storage)
  return n
}

/** The "South African words" switch. */
export function loadSa(storage?: Store): boolean {
  return read(KEY.sa, storage) === '1'
}

export function saveSa(on: boolean, storage?: WritableStore): void {
  write(KEY.sa, on ? '1' : '0', storage)
}

export interface InProgress {
  code: string
  entries: string[][]
  elapsedMs: number
  hints: number
  checked: boolean[][]
  revealed: boolean[][]
  answersHash: string
}

/** Remember the game in progress, or forget it with null. */
export function saveInProgress(p: InProgress | null, storage?: RemovableStore): void {
  try {
    // Inside the try: with storage blocked, merely reading localStorage throws.
    const s = storage ?? defaultStorage()
    if (p === null) s.removeItem(KEY.progress)
    else s.setItem(KEY.progress, JSON.stringify(p))
  } catch {
    // Blocked: nothing to resume later, and play goes on.
  }
}

function grid(v: unknown, kind: 'string' | 'boolean'): unknown[][] | null {
  if (!Array.isArray(v)) return null
  const rows: unknown[][] = []
  for (const row of v) {
    if (!Array.isArray(row) || !row.every((x) => typeof x === kind)) return null
    rows.push(row)
  }
  return rows
}

function sameShape(a: unknown[][], b: unknown[][]): boolean {
  return a.length === b.length && a.every((row, i) => row.length === b[i].length)
}

/** The game in progress, or null if there is none, it is junk, or storage cannot be read. */
export function loadInProgress(storage?: Store): InProgress | null {
  try {
    const raw = (storage ?? defaultStorage()).getItem(KEY.progress)
    if (raw === null) return null
    const v: unknown = JSON.parse(raw)
    if (typeof v !== 'object' || v === null) return null
    const o = v as Record<string, unknown>
    if (typeof o.code !== 'string' || typeof o.answersHash !== 'string') return null
    if (typeof o.elapsedMs !== 'number' || !Number.isFinite(o.elapsedMs) || o.elapsedMs < 0) return null
    if (typeof o.hints !== 'number' || !Number.isFinite(o.hints) || o.hints < 0) return null
    const entries = grid(o.entries, 'string')
    const checked = grid(o.checked, 'boolean')
    const revealed = grid(o.revealed, 'boolean')
    if (!entries || !checked || !revealed) return null
    if (!sameShape(entries, checked) || !sameShape(entries, revealed)) return null
    return v as InProgress
  } catch {
    return null
  }
}

/** A short stable hash (8 hex digits, FNV-1a) of the answer words in order. A save made against a different puzzle won't match. */
export function hashAnswers(p: Puzzle): string {
  let h = 0x811c9dc5
  const text = p.answers.map((a) => a.word).join('|')
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}
