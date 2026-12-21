import { makePuzzle } from './maker'
import type { Puzzle, Size } from './types'

/**
 * Makes puzzles off the main thread, so the window never freezes (a Medium
 * puzzle can take about a second). One request in, one reply out, matched by id.
 */

export interface MakeRequest {
  id: number
  size: Size
  sa: boolean
  seed: number
}

export type MakeReply = { id: number; ok: true; puzzle: Puzzle } | { id: number; ok: false; error: string }

/** The worker's own global scope, typed without the WebWorker lib. */
interface WorkerScope {
  onmessage: ((e: MessageEvent<MakeRequest>) => void) | null
  postMessage(reply: MakeReply): void
}

const scope = self as unknown as WorkerScope

scope.onmessage = (e) => {
  const { id, size, sa, seed } = e.data
  try {
    scope.postMessage({ id, ok: true, puzzle: makePuzzle(size, sa, seed) })
  } catch (err) {
    scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) })
  }
}
