import type { CodeParts } from './core/codes'
import type { MakeReply, MakeRequest } from './core/maker.worker'
import type { Puzzle, Size } from './core/types'

/** The parts of a Worker the maker uses, so tests can stand in for one. */
export interface WorkerLike {
  postMessage(m: MakeRequest): void
  terminate(): void
  onmessage: ((e: { data: MakeReply }) => void) | null
  onerror: ((e: unknown) => void) | null
}

export interface MakerDeps {
  /** Build the worker. May throw (no Worker support): then puzzles are made on the main thread. */
  spawn: () => WorkerLike
  /** The main-thread maker, for when there is no worker. */
  local: (size: Size, sa: boolean, seed: number) => Puzzle
  /** Run main-thread work later, after the waiting screen has painted. */
  defer: (fn: () => void) => void
}

export interface Maker {
  /** The puzzle for these parts. If `signal` aborts first, the promise never settles. */
  make(parts: CodeParts, signal?: AbortSignal): Promise<Puzzle>
  /** Stop all work: the worker is ended and nothing waiting will settle. */
  dispose(): void
}

interface Waiting {
  req: MakeRequest
  resolve: (p: Puzzle) => void
  reject: (e: Error) => void
}

/**
 * One game's puzzle maker. A worker is started on the first request and kept for
 * the next; replies are matched to requests by id. If a worker can't be built or
 * breaks, puzzles are made on the main thread instead.
 */
export function createMaker({ spawn, local, defer }: MakerDeps): Maker {
  let worker: WorkerLike | null = null
  let noWorker = false
  let disposed = false
  let nextId = 1
  const waiting = new Map<number, Waiting>()

  const makeLocally = (w: Waiting) =>
    defer(() => {
      // Cancelled or disposed meanwhile: skip the work.
      if (disposed || waiting.get(w.req.id) !== w) return
      try {
        w.resolve(local(w.req.size, w.req.sa, w.req.seed))
      } catch (err) {
        w.reject(err instanceof Error ? err : new Error(String(err)))
      }
    })

  const stopWorker = () => {
    if (!worker) return
    worker.onmessage = null
    worker.onerror = null
    worker.terminate()
    worker = null
  }

  /** The worker, started if need be; null once workers are known not to work. */
  const getWorker = (): WorkerLike | null => {
    if (worker || noWorker) return worker
    try {
      const w = spawn()
      w.onmessage = (e) => {
        const reply = e.data
        const job = waiting.get(reply.id)
        if (!job) return
        waiting.delete(reply.id)
        if (reply.ok) job.resolve(reply.puzzle)
        else job.reject(new Error(reply.error))
      }
      w.onerror = () => {
        // The worker broke (for example its script failed to load): finish everything here.
        stopWorker()
        noWorker = true
        for (const job of waiting.values()) makeLocally(job)
      }
      worker = w
    } catch {
      noWorker = true
    }
    return worker
  }

  const send = (job: Waiting) => {
    const w = getWorker()
    if (w) w.postMessage(job.req)
    else makeLocally(job)
  }

  return {
    make(parts, signal) {
      return new Promise<Puzzle>((resolve, reject) => {
        if (disposed || signal?.aborted) return
        const req: MakeRequest = { id: nextId++, size: parts.size, sa: parts.sa, seed: parts.seed }
        const job: Waiting = {
          req,
          resolve: (p) => {
            if (waiting.get(req.id) === job) waiting.delete(req.id)
            resolve(p)
          },
          reject: (e) => {
            if (waiting.get(req.id) === job) waiting.delete(req.id)
            reject(e)
          },
        }
        waiting.set(req.id, job)
        signal?.addEventListener(
          'abort',
          () => {
            if (!waiting.delete(req.id)) return
            if (!worker) return
            // A worker can't drop a job it has started: end it, and send what is still wanted to a new one.
            stopWorker()
            for (const other of waiting.values()) send(other)
          },
          { once: true },
        )
        send(job)
      })
    },
    dispose() {
      disposed = true
      waiting.clear()
      stopWorker()
    },
  }
}
