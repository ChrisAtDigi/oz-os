/**
 * Best scores, one per mode and speed level, kept in the browser. Storage can
 * be blocked (private mode): then the best is remembered only until the page
 * reloads, and the game goes on.
 */
export type BestMode = 'classic'

type Store = Pick<Storage, 'getItem'>
type WritableStore = Pick<Storage, 'getItem' | 'setItem'>

/** Bests seen this session, so a blocked storage still shows the right best. */
const session = new Map<string, number>()

export function bestKey(mode: BestMode, level: number): string {
  return `oz.snakesnake.${mode}.${level}.best`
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

/** The best for this mode and level: 0 if there is none, it is junk, or storage cannot be read. */
export function loadBest(mode: BestMode, level: number, storage?: Store): number {
  const key = bestKey(mode, level)
  return Math.max(stored(key, storage), session.get(key) ?? 0)
}

/** Save `score` if it beats the best. Returns the best to show, even if storage fails. */
export function saveBest(mode: BestMode, level: number, score: number, storage?: WritableStore): number {
  const key = bestKey(mode, level)
  const value = Math.max(0, Math.floor(score))
  const previous = loadBest(mode, level, storage)
  const best = Math.max(previous, value)
  session.set(key, best)
  if (value > stored(key, storage)) {
    try {
      ;(storage ?? defaultStorage()).setItem(key, String(value))
    } catch {
      // Storage is blocked: the score is kept for this session only.
    }
  }
  return best
}

/** For tests: forget the bests remembered this session. */
export function forgetSessionBests(): void {
  session.clear()
}
