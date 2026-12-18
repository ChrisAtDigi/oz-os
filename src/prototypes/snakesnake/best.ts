/**
 * Best scores (Classic one per speed level, Wild one for all) and the deepest
 * Wild cave, kept in the browser. Storage can be blocked (private mode): then
 * they are remembered only until the page reloads, and the game goes on.
 */
export type BestMode = 'classic' | 'wild'

/** Where the deepest Wild cave reached is kept. */
export const DEEPEST_KEY = 'oz.snakesnake.deepest'

type Store = Pick<Storage, 'getItem'>
type WritableStore = Pick<Storage, 'getItem' | 'setItem'>

/** Bests seen this session, so a blocked storage still shows the right best. */
const session = new Map<string, number>()

/** Classic keeps a best per level; Wild has no levels, so `level` is ignored for it. */
export function bestKey(mode: BestMode, level: number): string {
  return mode === 'wild' ? 'oz.snakesnake.best.wild' : `oz.snakesnake.${mode}.${level}.best`
}

function defaultStorage(): Storage {
  return globalThis.localStorage
}

function stored(key: string, storage?: Store): number {
  try {
    const raw = (storage ?? defaultStorage()).getItem(key)
    if (raw === null || !/^\d+$/.test(raw)) return 0
    const value = Number(raw)
    return Number.isSafeInteger(value) ? value : 0
  } catch {
    return 0
  }
}

/** The best kept at `key`: 0 if there is none, it is junk, or storage cannot be read. */
function loadKey(key: string, storage?: Store): number {
  return Math.max(stored(key, storage), session.get(key) ?? 0)
}

/** Keep `value` at `key` if it beats what is there. Returns the best to show, even if storage fails. */
function saveKey(key: string, value: number, storage?: WritableStore): number {
  const v = Math.max(0, Math.floor(value))
  const best = Math.max(loadKey(key, storage), v)
  session.set(key, best)
  if (v > stored(key, storage)) {
    try {
      ;(storage ?? defaultStorage()).setItem(key, String(v))
    } catch {
      // Storage is blocked: the value is kept for this session only.
    }
  }
  return best
}

/** The best for this mode and level: 0 if there is none, it is junk, or storage cannot be read. */
export function loadBest(mode: BestMode, level: number, storage?: Store): number {
  return loadKey(bestKey(mode, level), storage)
}

/** Save `score` if it beats the best. Returns the best to show, even if storage fails. */
export function saveBest(mode: BestMode, level: number, score: number, storage?: WritableStore): number {
  return saveKey(bestKey(mode, level), score, storage)
}

/** The deepest Wild cave reached, 0 if none yet. */
export function loadDeepest(storage?: Store): number {
  return loadKey(DEEPEST_KEY, storage)
}

/** Remember `cave` if it is deeper than before. Returns the deepest to show. */
export function saveDeepest(cave: number, storage?: WritableStore): number {
  return saveKey(DEEPEST_KEY, cave, storage)
}

/** For tests: forget the bests remembered this session. */
export function forgetSessionBests(): void {
  session.clear()
}
