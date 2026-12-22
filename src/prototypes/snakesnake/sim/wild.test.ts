import { describe, expect, it } from 'vitest'
import { classicConfig } from './classic'
import { createGame, queueTurn, tick } from './snake'
import { CONFIG } from '../config'
import { layoutSnake, solidGrid } from './cave'
import { createWildGame, descend, startWild, wadeStep, wildConfig } from './wild'
import type { Cell, GameEvent, GameState, ModeConfig } from './types'

/** A small open Wild board, the head at (5, 5) moving right, the crack tucked in a corner. */
function board(over: Partial<ModeConfig> = {}): ModeConfig {
  return {
    width: 12,
    height: 10,
    walls: [],
    wallsDeadly: false,
    startLength: 4,
    startDir: 'right',
    start: { x: 5, y: 5 },
    tick: 0.16,
    pointsPerDot: 1,
    bonus: null,
    wild: wildConfig(1),
    ...over,
  }
}

function game(over: Partial<ModeConfig> = {}, hearts?: number): GameState {
  return startWild(board(over), 1, { x: 0, y: 9 }, hearts)
}

function run(state: GameState, ticks = 1): GameEvent[] {
  const events: GameEvent[] = []
  for (let i = 0; i < ticks; i++) tick(state, events)
  return events
}

const bug = (cell: Cell, kind: 'small' | 'big' | 'heart' = 'small') => ({ cell, kind })

describe('Wild rules', () => {
  it('starts with no dot, full hearts and nothing eaten', () => {
    const s = game()
    expect(s.food).toBeNull()
    expect(s.wild!.hearts).toBe(3)
    expect(s.wild!.stopped).toBe(false)
    expect(s.wild!.eatenHere).toBe(0)
    expect(s.wild!.crack.open).toBe(false)
  })

  it('bumping a wall stops the snake and costs one heart', () => {
    const s = game({ walls: [{ x: 6, y: 5 }] })
    const events = run(s)
    expect(s.over).toBeNull()
    expect(s.wild!.stopped).toBe(true)
    expect(s.wild!.hearts).toBe(2)
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
    expect(events).toContainEqual({ type: 'bumped', cell: { x: 6, y: 5 } })
    // Stopped: further ticks without a turn do nothing and cost nothing.
    run(s, 5)
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
    expect(s.wild!.hearts).toBe(2)
  })

  it('the edge of the cave bumps like a wall', () => {
    const s = game({ start: { x: 11, y: 5 } })
    const events = run(s)
    expect(s.wild!.stopped).toBe(true)
    expect(events).toContainEqual({ type: 'bumped', cell: { x: 12, y: 5 } })
  })

  it('a turn back into the wall while stopped does nothing', () => {
    const s = game({ walls: [{ x: 6, y: 5 }, { x: 5, y: 4 }] })
    run(s)
    // The same way again is not even queued.
    queueTurn(s, 'right')
    expect(s.queue).toEqual([])
    // A turn into another wall is dropped at the tick, free.
    queueTurn(s, 'up')
    const events = run(s)
    expect(events).toEqual([])
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
    expect(s.wild!.hearts).toBe(2)
    expect(s.wild!.stopped).toBe(true)
    expect(s.queue).toEqual([])
  })

  it('a turn into open space moves on', () => {
    const s = game({ walls: [{ x: 6, y: 5 }] })
    run(s)
    queueTurn(s, 'down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 6 })
    expect(s.wild!.stopped).toBe(false)
    expect(s.dir).toBe('down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 7 })
    expect(s.wild!.hearts).toBe(2)
  })

  it('queued turns are cleared by a bump', () => {
    const s = game({ walls: [{ x: 5, y: 4 }] })
    queueTurn(s, 'up')
    queueTurn(s, 'left')
    const events = run(s)
    expect(events).toContainEqual({ type: 'bumped', cell: { x: 5, y: 4 } })
    expect(s.queue).toEqual([])
    expect(s.wild!.hearts).toBe(2)
    // The way it last moved is kept, so Down (not a reversal of that) is allowed.
    expect(s.dir).toBe('right')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
    queueTurn(s, 'down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 6 })
    expect(s.wild!.hearts).toBe(2)
  })

  it('biting the body costs a heart and drops the tail', () => {
    const s = game()
    s.snake = [
      { x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 },
      { x: 4, y: 6 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 3, y: 4 },
    ]
    s.dir = 'left'
    const events = run(s)
    expect(s.over).toBeNull()
    expect(s.wild!.hearts).toBe(2)
    expect(events).toContainEqual({ type: 'bit', cell: { x: 4, y: 5 }, lost: 3 })
    expect(s.snake).toEqual([
      { x: 4, y: 5 }, { x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 },
    ])
    expect(s.wild!.stopped).toBe(false)
  })

  it('a bite never leaves fewer than 3 segments', () => {
    const s = game()
    s.snake = [{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 4, y: 3 }]
    s.dir = 'up'
    queueTurn(s, 'left')
    run(s)
    expect(s.wild!.hearts).toBe(2)
    expect(s.snake).toEqual([{ x: 4, y: 4 }, { x: 5, y: 4 }, { x: 5, y: 5 }])

    // Shortest case: a 4-long loop on a growing tick bites its own tail.
    const t = game()
    t.snake = [{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 4 }]
    t.dir = 'up'
    t.grow = 1
    queueTurn(t, 'left')
    run(t)
    expect(t.wild!.hearts).toBe(2)
    expect(t.snake.length).toBeGreaterThanOrEqual(3)
    expect(t.snake[0]).toEqual({ x: 4, y: 4 })
  })

  it('losing the last heart ends the run', () => {
    const s = game({ walls: [{ x: 6, y: 5 }] }, 1)
    const events = run(s)
    expect(s.wild!.hearts).toBe(0)
    expect(s.over).toBe('hearts')
    expect(events).toContainEqual({ type: 'bumped', cell: { x: 6, y: 5 } })
    queueTurn(s, 'down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 5, y: 5 })
  })

  it('a heart-bug restores a heart, never above 3', () => {
    const s = game({}, 2)
    s.wild!.bugs = [bug({ x: 6, y: 5 }, 'heart'), bug({ x: 7, y: 5 }, 'heart')]
    const events = run(s)
    expect(s.wild!.hearts).toBe(3)
    expect(events).toContainEqual({ type: 'bug', cell: { x: 6, y: 5 }, kind: 'heart' })
    run(s)
    expect(s.wild!.hearts).toBe(3)
    expect(s.wild!.eatenHere).toBe(2)
    expect(s.wild!.bugs).toEqual([])
  })

  it('the crack opens after `seal` bugs', () => {
    const s = game()
    const seal = s.config.wild!.seal
    expect(seal).toBe(5)
    s.wild!.bugs = [6, 7, 8, 9, 10].map((x) => bug({ x, y: 5 }))
    const before = run(s, 4)
    expect(s.wild!.crack.open).toBe(false)
    expect(before.some((e) => e.type === 'crackOpened')).toBe(false)
    const events = run(s)
    expect(s.wild!.crack.open).toBe(true)
    expect(events).toContainEqual({ type: 'crackOpened', cell: { x: 0, y: 9 } })
    expect(s.wild!.eatenHere).toBe(5)
    expect(s.score).toBe(5)
    // Each bug grows the snake by one.
    run(s)
    expect(s.snake).toHaveLength(9)
  })

  it('Classic still dies on a wall', () => {
    const s = createGame(classicConfig(1, 'landscape'), 1)
    s.food = { x: 0, y: 0 }
    expect(s.wild).toBeUndefined()
    const events = run(s, 20)
    expect(s.over).toBe('wall')
    expect(events.some((e) => e.type === 'died')).toBe(true)
    expect(events.some((e) => e.type === 'bumped')).toBe(false)
  })
})

/** A Wild run in a generated cave with the snake grown to `length` (extra segments stacked on the tail cell). */
function grown(seed: number, length: number, cave = 1): GameState {
  const s = createWildGame(cave, seed)
  while (s.snake.length < length) s.snake.push({ ...s.snake[s.snake.length - 1] })
  return s
}

/** The snake is a valid chain: in bounds, on open ground, no cell twice, each next to the one before. */
function expectValidSnake(s: GameState) {
  const { width, height, walls } = s.config
  const solid = solidGrid(width, height, walls)
  const seen = new Set<number>()
  s.snake.forEach((c, i) => {
    expect(c.x >= 0 && c.y >= 0 && c.x < width && c.y < height).toBe(true)
    expect(solid[c.y * width + c.x]).toBe(0)
    expect(seen.has(c.y * width + c.x)).toBe(false)
    seen.add(c.y * width + c.x)
    if (i > 0) expect(Math.abs(c.x - s.snake[i - 1].x) + Math.abs(c.y - s.snake[i - 1].y)).toBe(1)
  })
}

describe('Going deeper', () => {
  it('entering the open crack starts the squeeze and holds the snake in it', () => {
    const s = game({}, 3)
    s.wild!.crack = { cell: { x: 7, y: 5 }, open: true }
    run(s)
    expect(s.wild!.squeezing).toBe(false)
    const events = run(s)
    expect(s.snake[0]).toEqual({ x: 7, y: 5 })
    expect(s.wild!.squeezing).toBe(true)
    expect(events).toContainEqual({ type: 'squeezing', cell: { x: 7, y: 5 } })
    // Held in the crack until the squeeze is done: ticks and turns do nothing.
    queueTurn(s, 'up')
    run(s, 4)
    expect(s.snake[0]).toEqual({ x: 7, y: 5 })
    expect(s.wild!.hearts).toBe(3)
  })

  it('a closed crack is ordinary floor', () => {
    const s = game()
    s.wild!.crack = { cell: { x: 6, y: 5 }, open: false }
    const events = run(s, 2)
    expect(s.snake[0]).toEqual({ x: 7, y: 5 })
    expect(s.wild!.squeezing).toBe(false)
    expect(events.some((e) => e.type === 'squeezing' || e.type === 'squeezed')).toBe(false)
    expect(s.config.wild!.cave).toBe(1)
  })

  it('the squeeze halves the length, rounded up, never below 3', () => {
    for (const [from, to] of [
      [4, 3],
      [5, 3],
      [7, 4],
      [9, 5],
      [20, 10],
    ]) {
      const s = grown(11, from)
      descend(s, [])
      expect(s.snake.length).toBe(to)
    }
  })

  it('lost length is banked as points, with the cave bonus added', () => {
    const s = grown(12, 9)
    s.score = 40
    const events: GameEvent[] = []
    descend(s, events)
    const lost = 9 - 5
    const banked = lost * s.config.wild!.bugs.smallPoints
    expect(s.wild!.banked).toBe(banked)
    expect(s.score).toBe(40 + banked + wildConfig(2).caveBonus)
    expect(events).toContainEqual({ type: 'squeezed', cave: 2, banked })
  })

  it('hearts refill in each new cave', () => {
    const s = grown(13, 6)
    s.wild!.hearts = 1
    descend(s, [])
    expect(s.wild!.hearts).toBe(wildConfig(2).hearts)
  })

  it('the glow is at least its starting radius after the squeeze, and kept if brighter', () => {
    const dim = grown(14, 6)
    dim.wild!.glow = 1.2
    descend(dim, [])
    expect(dim.wild!.glow).toBe(CONFIG.wild.glow.start)
    const bright = grown(14, 6)
    bright.wild!.glow = 5.6
    descend(bright, [])
    expect(bright.wild!.glow).toBe(5.6)
  })

  it('the new cave is bigger, its seal higher, its tick faster', () => {
    const s = grown(15, 6)
    const before = s.config
    descend(s, [])
    expect(s.config.wild!.cave).toBe(2)
    expect(s.config.width).toBeGreaterThan(before.width)
    expect(s.config.wild!.seal).toBeGreaterThan(before.wild!.seal)
    expect(s.config.tick).toBeLessThan(before.tick)
  })

  it('starts the new cave fresh: crack sealed, nothing eaten, new bugs, seen round the snake', () => {
    const s = grown(16, 6)
    s.wild!.crack.open = true
    s.wild!.eatenHere = 9
    s.wild!.squeezing = true
    s.wild!.stopped = true
    s.queue.push('up')
    descend(s, [])
    const w = s.wild!
    expect(w.crack.open).toBe(false)
    expect(w.eatenHere).toBe(0)
    expect(w.squeezing).toBe(false)
    expect(s.queue).toEqual([])
    expect(w.bugs.length).toBeGreaterThanOrEqual(s.config.wild!.seal + 3)
    expect(w.seen.length).toBe(s.config.width * s.config.height)
    expect(w.seen[s.snake[0].y * s.config.width + s.snake[0].x]).toBe(1)
    expect(s.over).toBeNull()
    // Not on a bug, and free to move ahead.
    for (const b of w.bugs) expect(s.snake.some((c) => c.x === b.cell.x && c.y === b.cell.y)).toBe(false)
  })

  it('a long snake is laid out without overlapping walls or itself, the way ahead open', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const length of [12, 40, 90]) {
        const s = grown(seed, length, 1 + (seed % 4))
        descend(s, [])
        expect(s.snake.length).toBe(Math.max(3, Math.ceil(length / 2)))
        expectValidSnake(s)
        // The cell ahead of the head is open floor and not the body, so the first move is safe.
        const head = s.snake[0]
        const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.dir]
        const ahead = { x: head.x + step[0], y: head.y + step[1] }
        const solid = solidGrid(s.config.width, s.config.height, s.config.walls)
        expect(solid[ahead.y * s.config.width + ahead.x]).toBe(0)
        expect(s.snake.some((c) => c.x === ahead.x && c.y === ahead.y)).toBe(false)
      }
    }
  })
})

describe('Arriving in a new cave', () => {
  it('the snake waits for a direction, costing nothing, and straight on sets it off', () => {
    const s = grown(17, 6)
    descend(s, [])
    const head = { ...s.snake[0] }
    expect(s.wild!.stopped).toBe(true)
    run(s, 20)
    expect(s.snake[0]).toEqual(head)
    expect(s.wild!.hearts).toBe(3)
    queueTurn(s, s.dir)
    run(s)
    expect(s.wild!.stopped).toBe(false)
    expect(s.snake[0]).not.toEqual(head)
  })

  it('a new run waits in cave 1 for a direction too, and straight on sets it off', () => {
    for (const seed of [1, 2, 3, 99]) {
      const s = createWildGame(1, seed)
      const head = { ...s.snake[0] }
      expect(s.wild!.stopped).toBe(true)
      const events = run(s, 20)
      expect(events).toEqual([])
      expect(s.snake[0]).toEqual(head)
      expect(s.wild!.hearts).toBe(3)
      queueTurn(s, s.dir)
      run(s)
      expect(s.wild!.stopped).toBe(false)
      expect(s.snake[0]).not.toEqual(head)
    }
  })

  it('straight on does nothing while moving', () => {
    const s = game()
    queueTurn(s, 'right')
    expect(s.queue).toEqual([])
  })
})

describe('layoutSnake', () => {
  it('lays a short snake in a straight line back from the start', () => {
    const solid = new Uint8Array(12 * 10)
    const cells = layoutSnake(12, 10, solid, { x: 6, y: 5 }, 'right', 4)
    expect(cells).toEqual([
      { x: 6, y: 5 },
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 3, y: 5 },
    ])
  })

  it('coils a snake too long for the straight line, never onto rock, itself or the cell ahead', () => {
    // A 5 x 4 room in rock: the straight line back has room for only 4.
    const w = 9
    const h = 8
    const solid = new Uint8Array(w * h).fill(1)
    for (let y = 2; y <= 5; y++) for (let x = 2; x <= 6; x++) solid[y * w + x] = 0
    const cells = layoutSnake(w, h, solid, { x: 5, y: 3 }, 'right', 14)
    expect(cells.length).toBe(14)
    expect(cells[0]).toEqual({ x: 5, y: 3 })
    const keys = new Set(cells.map((c) => c.y * w + c.x))
    expect(keys.size).toBe(14)
    for (const c of cells) expect(solid[c.y * w + c.x]).toBe(0)
    expect(keys.has(3 * w + 6)).toBe(false)
    for (let i = 1; i < cells.length; i++) expect(Math.abs(cells[i].x - cells[i - 1].x) + Math.abs(cells[i].y - cells[i - 1].y)).toBe(1)
  })
})

/** Inside the start chamber carved round `start` (cave.ts): 5 back, 3 ahead, 2 either side. */
const inStart = (start: Cell, c: Cell) => c.x >= start.x - 5 && c.x <= start.x + 3 && c.y >= start.y - 2 && c.y <= start.y + 2
const near = (a: Cell, b: Cell) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1
const onAny = (c: Cell, cells: Cell[]) => cells.some((d) => d.x === c.x && d.y === c.y)

describe('Puddles and crystals', () => {
  it('a puddle slows the snake to every other tick', () => {
    const s = game()
    s.wild!.puddles = [{ x: 6, y: 5 }, { x: 7, y: 5 }]
    const xs: number[] = []
    for (let i = 0; i < 7; i++) {
      run(s)
      xs.push(s.snake[0].x)
    }
    // Into the puddle at full speed, then a move every other tick while the head is in it.
    expect(xs).toEqual([6, 6, 7, 7, 8, 9, 10])
  })

  it('a turn asked for while wading waits for the next move', () => {
    const s = game()
    s.wild!.puddles = [{ x: 6, y: 5 }]
    run(s)
    queueTurn(s, 'down')
    run(s)
    expect(s.snake[0]).toEqual({ x: 6, y: 5 })
    run(s)
    expect(s.snake[0]).toEqual({ x: 6, y: 6 })
  })

  it('wading is drawn as one slow move over two ticks', () => {
    const s = game()
    s.wild!.puddles = [{ x: 6, y: 5 }]
    expect(wadeStep(s)).toBeNull()
    run(s)
    // In the puddle: this move is drawn over this tick and the held one after it.
    expect(wadeStep(s)).toBe('into')
    run(s)
    expect(wadeStep(s)).toBe('held')
    run(s)
    expect(s.snake[0]).toEqual({ x: 7, y: 5 })
    expect(wadeStep(s)).toBeNull()
  })

  it('no puddles before cave 3, none at the start or crack', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const cave of [1, 2, 3, 5, 12]) {
        const s = createWildGame(cave, seed)
        const w = s.wild!
        if (cave < 3) {
          expect(w.puddles).toEqual([])
          continue
        }
        expect(w.puddles.length).toBeGreaterThanOrEqual(wildConfig(cave).puddles)
        const solid = solidGrid(s.config.width, s.config.height, s.config.walls)
        const keys = new Set<number>()
        for (const p of w.puddles) {
          expect(solid[p.y * s.config.width + p.x]).toBe(0)
          expect(inStart(s.config.start, p)).toBe(false)
          expect(near(p, w.crack.cell)).toBe(false)
          expect(onAny(p, s.snake)).toBe(false)
          expect(onAny(p, w.bugs.map((b) => b.cell))).toBe(false)
          keys.add(p.y * s.config.width + p.x)
        }
        expect(keys.size).toBe(w.puddles.length)
      }
    }
  })

  it('puddles appear on the way down too, clear of the arriving snake', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = grown(seed, 30, 2)
      descend(s, [])
      const w = s.wild!
      expect(s.config.wild!.cave).toBe(3)
      expect(w.puddles.length).toBeGreaterThanOrEqual(wildConfig(3).puddles)
      for (const p of w.puddles) {
        expect(onAny(p, s.snake)).toBe(false)
        expect(inStart(s.config.start, p)).toBe(false)
      }
    }
  })

  it('brushing a crystal lights it for good', () => {
    const s = game()
    s.wild!.crystals = [{ cell: { x: 8, y: 4 }, lit: false }]
    // Head at (6, 5): two cells off, not brushed.
    expect(run(s).some((e) => e.type === 'crystalLit')).toBe(false)
    expect(s.wild!.crystals[0].lit).toBe(false)
    // Head at (7, 5): next to it (diagonally).
    expect(run(s)).toContainEqual({ type: 'crystalLit', cell: { x: 8, y: 4 } })
    expect(s.wild!.crystals[0].lit).toBe(true)
    // Lit once: passing on does not light it again or put it out.
    expect(run(s, 3).some((e) => e.type === 'crystalLit')).toBe(false)
    expect(s.wild!.crystals[0].lit).toBe(true)
  })

  it('no crystals before cave 5; from there, beside rock and clear of the rest', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const cave of [1, 3, 4, 5, 8, 12]) {
        const s = createWildGame(cave, seed)
        const w = s.wild!
        if (cave < 5) {
          expect(w.crystals).toEqual([])
          continue
        }
        expect(w.crystals.length).toBe(wildConfig(cave).crystals)
        const { width } = s.config
        const solid = solidGrid(width, s.config.height, s.config.walls)
        for (const { cell: c, lit } of w.crystals) {
          expect(lit).toBe(false)
          expect(solid[c.y * width + c.x]).toBe(0)
          const besideRock = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => solid[(c.y + dy) * width + c.x + dx] === 1)
          expect(besideRock).toBe(true)
          expect(inStart(s.config.start, c)).toBe(false)
          expect(near(c, w.crack.cell)).toBe(false)
          expect(onAny(c, s.snake)).toBe(false)
          expect(onAny(c, w.puddles)).toBe(false)
          expect(onAny(c, w.bugs.map((b) => b.cell))).toBe(false)
        }
      }
    }
  })
})
