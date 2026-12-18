/** The best score, kept in the browser. Storage can be blocked (private mode): then nothing is saved and the game goes on. */
export const BEST_KEY = 'oz.appliance-defiance.best'

function defaultStorage(): Storage {
  return globalThis.localStorage
}

/** The saved best score, or 0 if there is none, it is junk, or storage cannot be read. */
export function loadBest(storage?: Pick<Storage, 'getItem'>): number {
  try {
    const raw = (storage ?? defaultStorage()).getItem(BEST_KEY)
    if (raw === null || !/^\d+$/.test(raw)) return 0
    const value = Number(raw)
    return Number.isSafeInteger(value) ? value : 0
  } catch {
    return 0
  }
}

/** Save `score` if it beats the saved best. Returns the best after saving. */
export function saveBest(score: number, storage?: Pick<Storage, 'getItem' | 'setItem'>): number {
  const best = loadBest(storage)
  if (score <= best) return best
  try {
    ;(storage ?? defaultStorage()).setItem(BEST_KEY, String(Math.floor(score)))
  } catch {
    // Storage is blocked: the score simply is not kept.
  }
  return Math.floor(score)
}
