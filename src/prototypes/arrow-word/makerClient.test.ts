import { describe, expect, it } from 'vitest'
import type { MakeReply, MakeRequest } from './core/maker.worker'
import type { Puzzle } from './core/types'
import { createMaker, type WorkerLike } from './makerClient'

/** A stand-in for a Worker: it records what was posted and lets the test reply. */
class FakeWorker implements WorkerLike {
  posted: MakeRequest[] = []
  terminated = false
  onmessage: ((e: { data: MakeReply }) => void) | null = null
  onerror: ((e: unknown) => void) | null = null
  postMessage(m: MakeRequest) {
    this.posted.push(m)
  }
  terminate() {
    this.terminated = true
  }
  reply(r: MakeReply) {
    this.onmessage?.({ data: r })
  }
}

const fakePuzzle = (seed: number) => ({ seed }) as unknown as Puzzle
const now = (fn: () => void) => fn()
const flush = () => new Promise((r) => setTimeout(r, 0))

function setup() {
  const workers: FakeWorker[] = []
  const localCalls: number[] = []
  const maker = createMaker({
    spawn: () => {
      const w = new FakeWorker()
      workers.push(w)
      return w
    },
    local: (_size, _sa, seed) => {
      localCalls.push(seed)
      return fakePuzzle(seed)
    },
    defer: now,
  })
  return { maker, workers, localCalls }
}

describe('createMaker', () => {
  it('starts no worker until the first puzzle is asked for', () => {
    const { workers } = setup()
    expect(workers).toHaveLength(0)
  })

  it('matches each reply to its request by id, whatever the order', async () => {
    const { maker, workers } = setup()
    const a = maker.make({ size: 'small', sa: false, seed: 1 })
    const b = maker.make({ size: 'medium', sa: true, seed: 2 })
    expect(workers).toHaveLength(1)
    const [ra, rb] = workers[0].posted
    expect(rb).toMatchObject({ size: 'medium', sa: true, seed: 2 })
    workers[0].reply({ id: rb.id, ok: true, puzzle: fakePuzzle(2) })
    workers[0].reply({ id: ra.id, ok: true, puzzle: fakePuzzle(1) })
    expect(await a).toEqual(fakePuzzle(1))
    expect(await b).toEqual(fakePuzzle(2))
  })

  it('rejects when the worker reports a failure', async () => {
    const { maker, workers } = setup()
    const a = maker.make({ size: 'small', sa: false, seed: 1 })
    workers[0].reply({ id: workers[0].posted[0].id, ok: false, error: 'boom' })
    await expect(a).rejects.toThrow('boom')
  })

  it('makes on the main thread when a worker cannot be built', async () => {
    const localCalls: number[] = []
    const maker = createMaker({
      spawn: () => {
        throw new Error('no workers here')
      },
      local: (_size, _sa, seed) => {
        localCalls.push(seed)
        return fakePuzzle(seed)
      },
      defer: now,
    })
    expect(await maker.make({ size: 'small', sa: false, seed: 7 })).toEqual(fakePuzzle(7))
    expect(localCalls).toEqual([7])
  })

  it('rejects, not throws, when the main-thread maker fails', async () => {
    const maker = createMaker({
      spawn: () => {
        throw new Error('no workers')
      },
      local: () => {
        throw new Error('bad seed')
      },
      defer: now,
    })
    await expect(maker.make({ size: 'small', sa: false, seed: 7 })).rejects.toThrow('bad seed')
  })

  it('finishes waiting puzzles on the main thread if the worker breaks', async () => {
    const { maker, workers, localCalls } = setup()
    const a = maker.make({ size: 'small', sa: false, seed: 3 })
    workers[0].onerror?.(new Event('error'))
    expect(await a).toEqual(fakePuzzle(3))
    expect(localCalls).toEqual([3])
    expect(workers[0].terminated).toBe(true)
    // And stays on the main thread after that.
    await maker.make({ size: 'small', sa: false, seed: 4 })
    expect(workers).toHaveLength(1)
    expect(localCalls).toEqual([3, 4])
  })

  it('cancelling a request stops the busy worker and sends the rest to a new one', async () => {
    const { maker, workers } = setup()
    const stop = new AbortController()
    let settled = false
    void maker.make({ size: 'medium', sa: false, seed: 1 }, stop.signal).finally(() => (settled = true))
    const b = maker.make({ size: 'small', sa: false, seed: 2 })
    stop.abort()
    expect(workers[0].terminated).toBe(true)
    expect(workers).toHaveLength(2)
    expect(workers[1].posted).toHaveLength(1)
    expect(workers[1].posted[0]).toMatchObject({ seed: 2 })
    workers[1].reply({ id: workers[1].posted[0].id, ok: true, puzzle: fakePuzzle(2) })
    expect(await b).toEqual(fakePuzzle(2))
    await flush()
    // A cancelled request never settles: its caller has gone.
    expect(settled).toBe(false)
  })

  it('cancelling the only request leaves no worker running until the next one', () => {
    const { maker, workers } = setup()
    const stop = new AbortController()
    void maker.make({ size: 'medium', sa: false, seed: 1 }, stop.signal)
    stop.abort()
    expect(workers[0].terminated).toBe(true)
    expect(workers).toHaveLength(1)
    void maker.make({ size: 'small', sa: false, seed: 2 })
    expect(workers).toHaveLength(2)
  })

  it('ignores a request whose signal is already aborted', () => {
    const { maker, workers } = setup()
    const stop = new AbortController()
    stop.abort()
    void maker.make({ size: 'small', sa: false, seed: 1 }, stop.signal)
    expect(workers).toHaveLength(0)
  })

  it('dispose stops the worker and skips main-thread work not yet started', async () => {
    let run: (() => void) | null = null
    const localCalls: number[] = []
    const maker = createMaker({
      spawn: () => {
        throw new Error('no workers')
      },
      local: (_size, _sa, seed) => {
        localCalls.push(seed)
        return fakePuzzle(seed)
      },
      defer: (fn) => {
        run = fn
      },
    })
    void maker.make({ size: 'small', sa: false, seed: 1 })
    maker.dispose()
    run!()
    expect(localCalls).toEqual([])

    const { maker: m2, workers } = setup()
    void m2.make({ size: 'small', sa: false, seed: 1 })
    m2.dispose()
    expect(workers[0].terminated).toBe(true)
  })

  it('ignores replies for unknown ids', async () => {
    const { maker, workers } = setup()
    const a = maker.make({ size: 'small', sa: false, seed: 1 })
    workers[0].reply({ id: 999, ok: true, puzzle: fakePuzzle(999) })
    workers[0].reply({ id: workers[0].posted[0].id, ok: true, puzzle: fakePuzzle(1) })
    expect(await a).toEqual(fakePuzzle(1))
  })
})
