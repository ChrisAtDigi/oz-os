/** The best run's coins, kept in the browser. Blocked storage (private mode) just means nothing is kept. */
export const BEST_KEY = 'oz.chomp-run.best'

export function loadBest(): number {
  try {
    return parseInt(globalThis.localStorage.getItem(BEST_KEY) || '0', 10) || 0
  } catch {
    return 0
  }
}

export function saveBest(best: number): void {
  try {
    globalThis.localStorage.setItem(BEST_KEY, String(best))
  } catch {
    // Storage is blocked: the best simply is not kept.
  }
}
