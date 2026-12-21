import { nextRandom } from '../../../game/random'
import { GENERAL, type BankWord } from './bank'
import { SA_WORDS } from './bankSa'
import { FIXED } from './fixed'
import { PICTURES, type PictureAnswer } from './pictureAnswers'
import { checkPuzzle } from './rules'
import { SIZES } from './types'
import type { Answer, Arrow, Cell, Dir, Puzzle, Size } from './types'

/**
 * The puzzle maker. It builds the pattern and the fill together, one row segment at a
 * time in reading order: at each empty square it puts a clue square, a single letter
 * (crossed by a down answer) or a whole across word ending in a clue square. Down
 * answers grow letter by letter and are kept to prefixes of bank words. Every clue square
 * is given its answer as it is placed (the across word after it, or a down answer it
 * commits the square below to), so the grid rules hold by construction; `checkPuzzle`
 * still has the last word. A search that runs past its step budget starts over with a
 * new pattern; after `MAKER.tries` it falls back to a fixed puzzle.
 */
export const MAKER = {
  /** Chance that a clue square is tried before words at an empty square. */
  density: 0.12,
  /** Fresh patterns to try before falling back. */
  tries: 40,
  /** Search steps (options tried) per pattern. */
  stepBudget: 600,
}

/** How much the clue chance rises per failed try. */
const DENSITY_STEP = 0.005
/** Random spread added to option scores. */
const NOISE = 0.25
/** Weight of how many ways a word's letters leave the down answers through them. */
const FLEX_WEIGHT = 0.05
/** Score of a clue square when it isn't picked first by the density roll. */
const CLUE_SCORE = 1
/** Per square: at most this many options pass the checks and are searched… */
const OPTION_CAP = 7
/** …of which at most this many across words and this many lone letters… */
const WORD_CAP = 4
const SINGLE_CAP = 2
/** …and at most this many options are checked at all. */
const TRY_CAP = 30
/** Give up on a pattern after this many steps without getting further into the grid. */
const STALL = 200
/** Score head start for SA words when the SA set is on. */
const SA_BONUS = 0.3

class Rng {
  constructor(private s: number) {}
  next(): number {
    const r = nextRandom(this.s)
    this.s = r.seed
    return r.value
  }
  int(n: number): number {
    return Math.floor(this.next() * n)
  }
  shuffle<T>(xs: T[]): T[] {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = this.int(i + 1)
      const t = xs[i]
      xs[i] = xs[j]
      xs[j] = t
    }
    return xs
  }
}

// ---------------------------------------------------------------------------
// Word pools: a trie per (size, sa) with the word lengths reachable from each node.

interface Pool {
  words: BankWord[]
  kids: Int32Array
  /** Index into `words` of the word ending at a node, or -1. */
  wordAt: Int32Array
  /** Bit n set when some word of length n passes through the node. */
  lens: Int32Array
  /** Shortest word length in the pool. */
  min: number
  /** Words of each length (0-9) through each node: byLen[node * 10 + length]. */
  byLen: Int32Array
}

const pools = new Map<string, Pool>()

function getPool(size: Size, sa: boolean): Pool {
  const key = `${size}:${sa}`
  const cached = pools.get(key)
  if (cached) return cached
  // Small grids keep to level-1 words; words of 2 to 9 letters fit the trie's length masks.
  const words = [...GENERAL, ...(sa ? SA_WORDS : [])].filter(
    (w) => w.word.length >= 2 && w.word.length <= 9 && (size === 'medium' || w.level === 1),
  )
  const cap = 1 + words.reduce((s, w) => s + w.word.length, 0)
  const kids = new Int32Array(cap * 26).fill(-1)
  const wordAt = new Int32Array(cap).fill(-1)
  const lens = new Int32Array(cap)
  let count = 1
  words.forEach((w, wi) => {
    const len = w.word.length
    let n = 0
    lens[0] |= 1 << len
    for (let k = 0; k < len; k++) {
      const x = w.word.charCodeAt(k) - 65
      let next = kids[n * 26 + x]
      if (next < 0) {
        next = count++
        kids[n * 26 + x] = next
      }
      n = next
      lens[n] |= 1 << len
    }
    wordAt[n] = wi
  })
  const min = Math.min(...words.map((w) => w.word.length))
  const byLen = new Int32Array(count * 10)
  for (const w of words) {
    let n = 0
    for (let k = 0; k < w.word.length; k++) {
      n = kids[n * 26 + w.word.charCodeAt(k) - 65]
      byLen[n * 10 + w.word.length]++
    }
  }
  const pool = { words, kids, wordAt, lens, min, byLen }
  pools.set(key, pool)
  return pool
}

function rangeMask(lo: number, hi: number): number {
  if (hi > 9) hi = 9
  if (lo > hi) return 0
  return ((1 << (hi + 1)) - 1) & ~((1 << lo) - 1)
}

// ---------------------------------------------------------------------------
// Pictures: 3×3 blocks against an edge, each with its answer laid in beside or below it.

interface Placed {
  pic: PictureAnswer
  top: number
  left: number
  dir: Dir
}

function choosePictures(size: Size, rng: Rng): Placed[] | null {
  const { cols: W, rows: H, pictures: count } = SIZES[size]
  const occ = new Uint8Array(W * H) // block, answer and closing clue squares
  const ring = new Uint8Array(W * H) // blocks grown by one square
  const out: Placed[] = []
  for (const pic of rng.shuffle([...PICTURES])) {
    if (out.length === count) break
    const L = pic.answer.length
    const cands: { p: Placed; block: number[]; rest: number[] }[] = []
    for (let t = 0; t + 3 <= H; t++) {
      for (let l = 0; l + 3 <= W; l++) {
        if (t !== 0 && l !== 0 && t !== H - 3 && l !== W - 3) continue
        const block: number[] = []
        for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) block.push((t + dr) * W + l + dc)
        if (block.some((i) => occ[i] || ring[i])) continue
        for (const dir of ['across', 'down'] as const) {
          const sr = dir === 'across' ? t + 1 : t + 3
          const sc = dir === 'across' ? l + 3 : l + 1
          const end = dir === 'across' ? sc + L : sr + L
          if (end > (dir === 'across' ? W : H)) continue
          const rest: number[] = []
          for (let k = 0; k <= L; k++) {
            const r = dir === 'across' ? sr : sr + k
            const c = dir === 'across' ? sc + k : sc
            if (r < H && c < W) rest.push(r * W + c)
          }
          if (rest.some((i) => occ[i])) continue
          cands.push({ p: { pic, top: t, left: l, dir }, block, rest })
        }
      }
    }
    if (cands.length === 0) continue
    const pick = cands[rng.int(cands.length)]
    for (const i of [...pick.block, ...pick.rest]) occ[i] = 1
    for (let r = pick.p.top - 1; r <= pick.p.top + 3; r++) {
      for (let c = pick.p.left - 1; c <= pick.p.left + 3; c++) if (r >= 0 && c >= 0 && r < H && c < W) ring[r * W + c] = 1
    }
    out.push(pick.p)
  }
  return out.length === count ? out : null
}

// ---------------------------------------------------------------------------
// The search.

const EMPTY = 0
const LETTER = 1
const CLUE = 2
const PIC = 3
const FREE = 0
const RESERVED = 1
const USED = 2
const BAD = -2

// Indices of the undoable arrays.
const K_KIND = 0
const K_LET = 1
const K_NODE = 2
const K_DLEN = 3
const K_MUST = 4
const K_NO = 5
const K_SR = 6
const K_SD = 7
const K_AS = 8
const K_DS = 9
const K_DO = 10
const K_OWN = 11

interface Option {
  kind: 'clue' | 'word' | 'single'
  letters: number[]
  wordIdx: number
}
const CLUE_OPTION: Option = { kind: 'clue', letters: [], wordIdx: -1 }

class Search {
  readonly W: number
  readonly H: number
  readonly N: number
  /** EMPTY, LETTER, CLUE or PIC. */
  readonly kind: Uint8Array
  readonly letter: Uint8Array
  /** Trie node of the down run ending at a letter (-1 inside a picture's down answer). */
  readonly node: Int32Array
  /** Length of the down run ending at a letter. */
  readonly dlen: Uint8Array
  /** Square must be a letter. */
  readonly must: Uint8Array
  /** Square must not be a letter. */
  readonly no: Uint8Array
  /** Clue square slots: right (FREE/USED) and down (FREE/RESERVED/USED). */
  readonly slotR: Uint8Array
  readonly slotD: Uint8Array
  /** Where the across answer starting here gets its clue: 1 left, 2 above, 3 picture. */
  readonly aSrc: Uint8Array
  /** Where the down answer starting here gets its clue: 1 above, 2 left, 3 picture. */
  readonly dSrc: Uint8Array
  /** The down clue this square would use if a down answer grows from it. */
  readonly dOpt: Uint8Array
  readonly fixedLet: Int8Array
  readonly fixedDown: Uint8Array
  readonly forcedClue: Uint8Array
  /** Picture index whose across answer starts here, or -1. */
  readonly picAcross: Int8Array
  readonly picAt: Int8Array
  /** Squares from here to the next picture, closing clue or edge, inclusive. */
  readonly spanDown: Uint8Array
  readonly spanAcross: Uint8Array
  readonly used = new Set<number>()
  readonly trail: number[] = []
  readonly arrs: (Uint8Array | Int32Array)[]
  readonly min: number
  /** The picture layout leaves a clue square that can never have an answer. */
  impossible = false
  /** Scratch: flexibility of each letter at each position of the segment being enumerated. */
  private readonly flex = new Float64Array(9 * 26)
  /** Depth of the search decision that filled each square (-1: not filled by a decision). */
  readonly owner: Int32Array
  /** Depth of the decision being applied. */
  private depth = 0
  steps = 0
  aborted = false
  best = 0
  bestStep = 0
  constructor(
    readonly pool: Pool,
    readonly size: Size,
    readonly sa: boolean,
    readonly pics: Placed[],
    readonly rng: Rng,
    readonly density: number,
    readonly budget: number,
  ) {
    const { cols: W, rows: H } = SIZES[size]
    this.min = pool.min
    this.W = W
    this.H = H
    const N = (this.N = W * H)
    this.kind = new Uint8Array(N)
    this.letter = new Uint8Array(N)
    this.node = new Int32Array(N)
    this.dlen = new Uint8Array(N)
    this.must = new Uint8Array(N)
    this.no = new Uint8Array(N)
    this.slotR = new Uint8Array(N)
    this.slotD = new Uint8Array(N)
    this.aSrc = new Uint8Array(N)
    this.dSrc = new Uint8Array(N)
    this.dOpt = new Uint8Array(N)
    this.fixedLet = new Int8Array(N).fill(-1)
    this.fixedDown = new Uint8Array(N)
    this.forcedClue = new Uint8Array(N)
    this.picAcross = new Int8Array(N).fill(-1)
    this.picAt = new Int8Array(N).fill(-1)
    this.owner = new Int32Array(N).fill(-1)
    this.spanDown = new Uint8Array(N)
    this.spanAcross = new Uint8Array(N)
    this.arrs = [this.kind, this.letter, this.node, this.dlen, this.must, this.no, this.slotR, this.slotD, this.aSrc, this.dSrc, this.dOpt, this.owner]

    pics.forEach((p, pi) => {
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const i = (p.top + dr) * W + p.left + dc
          this.kind[i] = PIC
          this.picAt[i] = pi
        }
      }
      const L = p.pic.answer.length
      const sr = p.dir === 'across' ? p.top + 1 : p.top + 3
      const sc = p.dir === 'across' ? p.left + 3 : p.left + 1
      for (let k = 0; k <= L; k++) {
        const r = p.dir === 'across' ? sr : sr + k
        const c = p.dir === 'across' ? sc + k : sc
        if (r >= H || c >= W) break
        const i = r * W + c
        if (k === L) this.forcedClue[i] = 1
        else {
          this.fixedLet[i] = p.pic.answer.charCodeAt(k) - 65
          if (p.dir === 'down') this.fixedDown[i] = 1
        }
      }
      if (p.dir === 'across') this.picAcross[sr * W + sc] = pi
    })
    const blocks = (i: number) => this.kind[i] === PIC || this.forcedClue[i] === 1
    for (let r = H - 1; r >= 0; r--) {
      for (let c = W - 1; c >= 0; c--) {
        const i = r * W + c
        this.spanDown[i] = blocks(i) ? 0 : 1 + (r + 1 < H ? this.spanDown[i + W] : 0)
        this.spanAcross[i] = blocks(i) ? 0 : 1 + (c + 1 < W ? this.spanAcross[i + 1] : 0)
      }
    }
    // A square that could never hold a clue with an answer (near the bottom-right corner,
    // say) must be a letter.
    for (let i = 0; i < N; i++) {
      if (this.kind[i] === PIC || this.fixedLet[i] >= 0) continue
      const r = (i / W) | 0
      const c = i % W
      const right = c + 1 < W && !blocks(i + 1) && (this.spanAcross[i + 1] >= this.min || this.spanDown[i + 1] >= this.min)
      const b = i + W
      const down = r + 1 < H && !blocks(b) && (this.spanDown[b] >= this.min || ((c === 0 || this.kind[b - 1] === PIC) && this.spanAcross[b] >= this.min))
      if (right || down) continue
      // A picture answer's closing clue square that could never hold an answer: this layout can't work.
      if (this.forcedClue[i]) this.impossible = true
      else this.must[i] = 1
    }
  }

  private set(a: number, i: number, v: number): void {
    const arr = this.arrs[a]
    this.trail.push(a, i, arr[i])
    arr[i] = v
  }

  private addUsed(w: number): void {
    this.used.add(w)
    this.trail.push(-1, w, 0)
  }

  private undo(mark: number): void {
    const t = this.trail
    while (t.length > mark) {
      const old = t.pop()!
      const i = t.pop()!
      const a = t.pop()!
      if (a < 0) this.used.delete(i)
      else this.arrs[a][i] = old
    }
  }

  private isStatic(i: number): boolean {
    return this.kind[i] === PIC || this.forcedClue[i] === 1
  }

  /** The trie node after putting letter x at i (-1 inside a picture's down answer), or BAD. */
  private downCheck(i: number, x: number): number {
    if (this.no[i]) return BAD
    const fl = this.fixedLet[i]
    if (fl >= 0 && fl !== x) return BAD
    if (this.fixedDown[i]) return -1
    const { W, H, kind } = this
    const r = (i / W) | 0
    const above = i - W
    let up = 0
    let len = 1
    if (r > 0 && kind[above] === LETTER) {
      up = this.node[above]
      len = this.dlen[above] + 1
    }
    const n = this.pool.kids[up * 26 + x]
    if (n < 0) return BAD
    const below = i + W
    if (r === H - 1 || this.isStatic(below)) {
      if (len === 1) return n
      const w = this.pool.wordAt[n]
      return len >= this.min && w >= 0 && !this.used.has(w) ? n : BAD
    }
    const fixedBelow = this.fixedLet[below]
    const belowMust = this.must[below] === 1 || fixedBelow >= 0
    if (this.no[below]) {
      if (belowMust) return BAD
      if (len === 1) return n
      const w = this.pool.wordAt[n]
      return len >= this.min && w >= 0 && !this.used.has(w) ? n : BAD
    }
    if (len === 1 && !belowMust) return n
    // Letters that must follow below lengthen the shortest possible answer; if a clue or
    // edge must follow them, the answer's length is exact.
    let k = 0
    let j = below
    while (j < this.N && !this.isStatic(j) && (this.must[j] || this.fixedLet[j] >= 0)) {
      k++
      j += W
    }
    const exact = k > 0 && (j >= this.N || this.isStatic(j) || this.no[j] === 1)
    let lo = len + k
    if (lo < this.min) lo = this.min
    const range = rangeMask(lo, exact ? lo : len - 1 + this.spanDown[i])
    if (!(this.pool.lens[n] & range)) return BAD
    if (fixedBelow >= 0) {
      const n2 = this.pool.kids[n * 26 + fixedBelow]
      if (n2 < 0 || !(this.pool.lens[n2] & range)) return BAD
    }
    return n
  }

  private consume(s: number, opt: number): void {
    if (opt === 1) this.set(K_SD, s - this.W, USED)
    else this.set(K_SR, s - 1, USED)
    this.set(K_DS, s, opt)
  }

  /** Put a letter; `single` when it is not part of an across answer. */
  private placeLetter(i: number, x: number, n: number, single: boolean): boolean {
    const { W, H, kind } = this
    const r = (i / W) | 0
    const c = i - r * W
    const above = i - W
    const below = i + W
    const aboveLetter = r > 0 && kind[above] === LETTER
    const len = aboveLetter ? this.dlen[above] + 1 : 1
    this.set(K_KIND, i, LETTER)
    this.set(K_OWN, i, this.depth)
    this.set(K_LET, i, x)
    this.set(K_NODE, i, n)
    this.set(K_DLEN, i, len)
    if (this.fixedDown[i]) {
      if (!aboveLetter) this.set(K_DS, i, 3)
      return true
    }
    const belowStatic = r === H - 1 || this.isStatic(below)
    if (belowStatic) {
      if (len === 1) {
        if (single) return false
      } else {
        const w = this.pool.wordAt[n]
        if (len < this.min || w < 0 || this.used.has(w)) return false
        this.addUsed(w)
      }
    }
    if (aboveLetter) {
      if (len === 2 && !this.dSrc[above]) {
        const opt = this.dOpt[above]
        if (!opt) return false
        this.consume(above, opt)
      }
      return true
    }
    // This square may start a down answer: find where its clue would be.
    const A = r > 0 && kind[above] === CLUE && this.slotD[above] !== USED
    const L = c > 0 && kind[i - 1] === CLUE && this.slotR[i - 1] === FREE
    const reserved = A && this.slotD[above] === RESERVED
    const forcedBelow = !belowStatic && (this.must[below] === 1 || this.fixedLet[below] >= 0)
    const required = single || reserved || forcedBelow
    const opt = reserved ? 1 : single && L ? 2 : A ? 1 : L ? 2 : 0
    if (required) {
      if (!opt || belowStatic || this.no[below]) return false
      this.consume(i, opt)
      if (!this.must[below]) this.set(K_MUST, below, 1)
    } else if (opt) {
      this.set(K_DO, i, opt)
    } else if (!belowStatic) {
      return this.markNo(below)
    }
    return true
  }

  /** Square b can't be a letter, so it will be a clue square: is there still an answer it could clue? */
  private markNo(b: number): boolean {
    this.set(K_NO, b, 1)
    return this.clueCanWork(b) && (b % this.W === 0 || !this.no[b - 1] || this.clueCanWork(b - 1))
  }

  private clueCanWork(b: number): boolean {
    const { W, H } = this
    const c = b % W
    const r = (b / W) | 0
    const open = (x: number) => this.kind[x] !== PIC && !this.forcedClue[x] && !this.no[x]
    return (c + 1 < W && open(b + 1)) || (r + 1 < H && open(b + W))
  }

  /** Reserve a clue square's down slot for an answer starting just below it. */
  private downCommit(C: number): boolean {
    const r = (C / this.W) | 0
    if (r === this.H - 1) return false
    const b = C + this.W
    if (this.kind[b] === PIC || this.forcedClue[b] || this.no[b]) return false
    // No room for a down answer below: only an across answer with nothing to its left can use it.
    if (this.spanDown[b] < this.min && !((b % this.W === 0 || this.kind[b - 1] === PIC) && this.spanAcross[b] >= this.min)) return false
    this.set(K_SD, C, RESERVED)
    if (!this.must[b]) this.set(K_MUST, b, 1)
    return true
  }

  private placeClue(i: number): boolean {
    if (this.must[i] || this.fixedLet[i] >= 0) return false
    const { W, kind } = this
    this.set(K_KIND, i, CLUE)
    this.set(K_OWN, i, this.depth)
    const r = (i / W) | 0
    const c = i - r * W
    const above = i - W
    if (!this.forcedClue[i] && r > 0 && kind[above] === LETTER && !this.fixedDown[above]) {
      const len = this.dlen[above]
      if (len >= 2) {
        const w = this.pool.wordAt[this.node[above]]
        if (len < this.min || w < 0 || this.used.has(w)) return false
        this.addUsed(w)
      }
    }
    if (c === W - 1 || kind[i + 1] === PIC) return this.downCommit(i)
    return true
  }

  /** A clue square left of a segment that didn't use it must clue down instead. */
  private resolveLeft(i: number): boolean {
    if (i % this.W === 0) return true
    const L = i - 1
    if (this.kind[L] === CLUE && this.slotR[L] === FREE && this.slotD[L] === FREE) return this.downCommit(L)
    return true
  }

  /** Apply an option at i; the next square to fill, or -1. */
  private apply(i: number, o: Option): number {
    const { W, kind } = this
    const c = i % W
    if (o.kind === 'clue') return this.placeClue(i) && this.resolveLeft(i) ? i + 1 : -1
    const L = o.letters.length
    if (o.kind === 'word') {
      if (this.picAcross[i] >= 0) this.set(K_AS, i, 3)
      else if (c > 0 && kind[i - 1] === CLUE) {
        this.set(K_SR, i - 1, USED)
        this.set(K_AS, i, 1)
      } else if (i >= W && kind[i - W] === CLUE && this.slotD[i - W] !== USED) {
        this.set(K_SD, i - W, USED)
        this.set(K_AS, i, 2)
      } else return -1
      if (o.wordIdx >= 0) {
        if (this.used.has(o.wordIdx)) return -1
        this.addUsed(o.wordIdx)
      }
    }
    for (let k = 0; k < L; k++) {
      const n = this.downCheck(i + k, o.letters[k])
      if (n === BAD || !this.placeLetter(i + k, o.letters[k], n, o.kind === 'single')) return -1
    }
    const end = i + L
    if (c + L < W && kind[end] !== PIC) {
      if (!this.placeClue(end)) return -1
      if (!this.resolveLeft(i)) return -1
      return end + 1
    }
    return this.resolveLeft(i) ? end : -1
  }

  private options(i: number): Option[] {
    const { W, kind, rng } = this
    if (this.forcedClue[i]) return [CLUE_OPTION]
    const pa = this.picAcross[i]
    if (pa >= 0) {
      const ans = this.pics[pa].pic.answer
      return [{ kind: 'word', letters: [...ans].map((ch) => ch.charCodeAt(0) - 65), wordIdx: -1 }]
    }
    const { H } = this
    const c = i % W
    const r = (i / W) | 0
    const canClue = this.clueFits(i)
    const fromLeft = c > 0 && kind[i - 1] === CLUE
    const fromAbove = !fromLeft && r > 0 && kind[i - W] === CLUE && this.slotD[i - W] !== USED
    // Each option is scored by the clue squares it makes per square it fills (lower is
    // better): its closing clue square, plus one under every letter that can't start or
    // continue a down answer. Noise varies the grids; SA words get a head start.
    const dead = (k: number): number => {
      const idx = i + k
      if (r === H - 1 || this.isStatic(idx + W)) return 0
      if (r > 0 && kind[idx - W] === LETTER) return 0
      if (k === 0 && fromAbove) return 1
      return r > 0 && kind[idx - W] === CLUE && this.slotD[idx - W] !== USED ? 0 : 1
    }
    const closes = (L: number) => (c + L < W && kind[i + L] !== PIC && !this.forcedClue[i + L] ? 1 : 0)
    const scored: { o: Option; score: number }[] = []
    const noise = () => rng.next() * NOISE
    if (fromLeft || fromAbove) {
      const { words: list } = this.pool
      const deadSum = [0]
      for (let k = 0; k < 9; k++) deadSum.push(deadSum[k] + (k < this.spanAcross[i] ? dead(k) : 0))
      for (const w of this.enumerate(i)) {
        const word = list[w].word
        const L = word.length
        const letters: number[] = []
        for (let k = 0; k < L; k++) letters.push(word.charCodeAt(k) - 65)
        const cl = closes(L)
        let fl = 0
        for (let k = 0; k < L; k++) fl += this.flex[k * 26 + letters[k]]
        const score = (deadSum[L] + cl) / (L + cl) - (FLEX_WEIGHT * fl) / L + noise() - (this.sa && list[w].sa ? SA_BONUS : 0)
        scored.push({ o: { kind: 'word', letters, wordIdx: w }, score })
      }
    }
    const startsDown = r === 0 || kind[i - W] !== LETTER
    const singleEnds = c + 1 === W || kind[i + 1] === PIC || this.forcedClue[i + 1] === 1 || this.clueFits(i + 1)
    for (let x = 0; x < 26 && singleEnds; x++) {
      const n = this.downCheck(i, x)
      if (n === BAD) continue
      // A lone letter with nothing above must start a down answer of 3 or more.
      if (startsDown && n >= 0 && !(this.pool.lens[n] & rangeMask(this.min, this.spanDown[i]))) continue
      const cl = closes(1)
      scored.push({ o: { kind: 'single', letters: [x], wordIdx: -1 }, score: cl / (1 + cl) + noise() })
    }
    if (canClue) scored.push({ o: CLUE_OPTION, score: rng.next() < this.density ? -1 : CLUE_SCORE + noise() })
    scored.sort((p, q) => p.score - q.score)
    const out: Option[] = []
    for (const { o } of scored) out.push(o)
    return out
  }

  /**
   * Lookahead: could row rr still be filled, given what is above it? Squares whose
   * column above isn't decided yet are taken as open. Optimistic (it ignores rows further
   * down and repeated words) but exact enough to catch most dead ends a row early.
   */
  private rowCanWork(rr: number): boolean {
    const { W, H, kind } = this
    if (rr >= H) return true
    const base = rr * W
    const letters: number[] = []
    const clueOk: boolean[] = []
    const aboveClue: boolean[] = []
    const aboveLetter: boolean[] = []
    const canDown: boolean[] = []
    for (let c = 0; c < W; c++) {
      const i = base + c
      const above = i - W
      const open = rr > 0 && kind[above] === EMPTY
      aboveLetter[c] = rr > 0 && (open || kind[above] === LETTER)
      aboveClue[c] = rr > 0 && (open || (kind[above] === CLUE && this.slotD[above] !== USED))
      if (kind[i] !== EMPTY || this.forcedClue[i]) {
        letters[c] = 0
        clueOk[c] = kind[i] === CLUE || this.forcedClue[i] === 1
      } else if (open) {
        letters[c] = this.fixedLet[i] >= 0 ? 1 << this.fixedLet[i] : (1 << 26) - 1
        clueOk[c] = !this.must[i] && this.fixedLet[i] < 0
      } else {
        let m = 0
        for (let x = 0; x < 26; x++) if (this.downCheck(i, x) !== BAD) m |= 1 << x
        letters[c] = m
        let ok = !this.must[i] && this.fixedLet[i] < 0
        if (ok && rr > 0 && kind[above] === LETTER && !this.fixedDown[above] && this.dlen[above] >= 2) {
          const w = this.pool.wordAt[this.node[above]]
          ok = this.dlen[above] >= this.min && w >= 0 && !this.used.has(w)
        }
        clueOk[c] = ok
      }
      const b = i + W
      canDown[c] =
        rr + 1 < H &&
        kind[b] !== PIC &&
        !this.forcedClue[b] &&
        !this.no[b] &&
        (this.spanDown[b] >= this.min || ((c === 0 || kind[b - 1] === PIC) && this.spanAcross[b] >= this.min))
    }
    const { kids, wordAt, lens } = this.pool
    // Ends of across words that can start at c: bitmask of lengths.
    const wordEnds = (c: number): number => {
      let span = 0
      while (c + span < W && span < 9 && kind[base + c + span] !== PIC && !this.forcedClue[base + c + span] && letters[c + span]) span++
      let out = 0
      const walk = (n: number, d: number) => {
        const m = letters[c + d]
        for (let x = 0; x < 26; x++) {
          if (!(m & (1 << x))) continue
          const k = kids[n * 26 + x]
          if (k < 0) continue
          const d1 = d + 1
          if (d1 >= this.min && wordAt[k] >= 0 && !this.used.has(wordAt[k]) && !(out & (1 << d1))) {
            const end = c + d1
            if (end === W || kind[base + end] === PIC || clueOk[end]) out |= 1 << d1
          }
          if (d1 < span && lens[k] & rangeMask(d1 + 1, span) & ~out) walk(k, d1)
        }
      }
      if (span >= this.min) walk(0, 0)
      return out
    }
    const memo = new Int8Array(W * 4 + 4).fill(-1)
    const ends = new Int32Array(W).fill(-1)
    // f(c, needWord, leftClue): can squares c.. be filled?
    const f = (c: number, needWord: boolean, leftClue: boolean): boolean => {
      if (c >= W) return !needWord
      const key = c * 4 + (needWord ? 2 : 0) + (leftClue ? 1 : 0)
      if (memo[key] >= 0) return memo[key] === 1
      let ok = false
      const i = base + c
      if (kind[i] === PIC) ok = !needWord && f(c + 1, false, false)
      else if (kind[i] === CLUE || this.forcedClue[i]) ok = !needWord && f(c + 1, !canDown[c], true)
      else if (this.picAcross[i] >= 0) {
        // A picture's answer: its letters are fixed and a clue square (or the edge) follows.
        const L = this.pics[this.picAcross[i]].pic.answer.length
        ok = !needWord
        for (let k = 0; k < L && ok; k++) ok = letters[c + k] !== 0
        if (ok) ok = c + L === W ? f(W, false, false) : f(c + L + 1, !canDown[c + L], true)
      } else {
        if (!needWord && clueOk[c]) ok = f(c + 1, !canDown[c], true)
        if (!ok && (leftClue || aboveClue[c])) {
          if (ends[c] < 0) ends[c] = wordEnds(c)
          const e = ends[c]
          for (let L = this.min; L <= 9 && !ok; L++) {
            if (!(e & (1 << L))) continue
            const end = c + L
            ok = end === W || kind[base + end] === PIC ? f(end, false, false) : f(end + 1, !canDown[end], true)
          }
        }
        // A lone letter needs a down answer through it: one coming from above, or room to start one.
        const downRoom = this.spanDown[i] >= this.min && (aboveClue[c] || leftClue)
        // It also gives a clue square on its left an answer when it starts a down answer
        // from it (right-then-down).
        const usesLeft = leftClue && this.spanDown[i] >= this.min && (rr === 0 || kind[i - W] !== LETTER)
        if (!ok && (!needWord || usesLeft) && letters[c] && (aboveLetter[c] || downRoom)) {
          const end = c + 1
          ok = end === W || kind[base + end] === PIC ? f(end, false, false) : clueOk[end] && f(end + 1, !canDown[end], true)
        }
      }
      memo[key] = ok ? 1 : 0
      return ok
    }
    // The row may already be part-filled: start the check at its first empty square.
    let c0 = 0
    while (c0 < W && kind[base + c0] !== EMPTY) c0++
    if (c0 >= W) return true
    const lc = c0 > 0 && kind[base + c0 - 1] === CLUE
    const need = lc && this.slotR[base + c0 - 1] === FREE && this.slotD[base + c0 - 1] === FREE && !canDown[c0 - 1]
    return f(c0, need, lc)
  }

  /** How many ways (log2) the down answer through square i, at trie node n, can still end in the room left. */
  private fit(i: number, n: number): number {
    const { W, kind } = this
    const r = (i / W) | 0
    const above = i - W
    const len = r > 0 && kind[above] === LETTER ? this.dlen[above] + 1 : 1
    if (len === 1) return 8
    const hi = Math.min(9, len - 1 + this.spanDown[i])
    let sum = 0
    for (let L = Math.max(len, this.min); L <= hi; L++) sum += this.pool.byLen[n * 10 + L]
    return Math.log2(1 + sum)
  }

  /** Could a clue square go at i now: not a square that must hold a letter, and the down answer above it (if any) is complete. */
  private clueFits(i: number): boolean {
    if (this.must[i] || this.fixedLet[i] >= 0) return false
    const above = i - this.W
    if (above < 0 || this.kind[above] !== LETTER || this.fixedDown[above]) return true
    const len = this.dlen[above]
    if (len < 2) return true
    const w = this.pool.wordAt[this.node[above]]
    return len >= this.min && w >= 0 && !this.used.has(w)
  }

  /** Bank words that fit across from i, ending at an edge, a picture or a square that can be a clue. */
  private enumerate(i: number): number[] {
    const { W, kind } = this
    const c = i % W
    let span = Math.min(9, this.spanAcross[i])
    const masks: number[] = []
    const flex = this.flex
    for (let k = 0; k < span; k++) {
      let m = 0
      for (let x = 0; x < 26; x++) {
        const n = this.downCheck(i + k, x)
        if (n === BAD) continue
        m |= 1 << x
        flex[k * 26 + x] = n < 0 ? 8 : this.fit(i + k, n)
      }
      if (!m) {
        span = k
        break
      }
      masks.push(m)
    }
    const out: number[] = []
    if (span < this.min) return out
    const { kids, wordAt, lens } = this.pool
    const endOk = (d: number) => {
      const end = i + d
      return c + d === W || kind[end] === PIC || this.forcedClue[end] === 1 || this.clueFits(end)
    }
    const walk = (n: number, d: number) => {
      const m = masks[d]
      for (let x = 0; x < 26; x++) {
        if (!(m & (1 << x))) continue
        const k = kids[n * 26 + x]
        if (k < 0) continue
        const d1 = d + 1
        if (d1 >= this.min) {
          const w = wordAt[k]
          if (w >= 0 && !this.used.has(w) && endOk(d1)) out.push(w)
        }
        if (d1 < span && lens[k] & rangeMask(d1 + 1, span)) walk(k, d1)
      }
    }
    walk(0, 0)
    return out
  }

  /**
   * The decisions that limit what can go at a segment starting at pos: those that filled
   * the columns above it (the down answers its letters must continue) and the square to
   * its left.
   */
  private conflicts(pos: number): Set<number> {
    const { W, kind, owner } = this
    const r = (pos / W) | 0
    const c = pos % W
    const out = new Set<number>()
    if (c > 0 && owner[pos - 1] >= 0) out.add(owner[pos - 1])
    const last = Math.min(W - 1, c + this.spanAcross[pos] + 1)
    for (let j = Math.max(0, c - 1); j <= last; j++) {
      for (let rr = r - 1; rr >= 0; rr--) {
        const i = rr * W + j
        if (kind[i] === PIC) break
        if (owner[i] >= 0) out.add(owner[i])
        if (kind[i] !== LETTER) break
      }
    }
    return out
  }

  /** Add the decisions that filled any square of rows r0 to r1 to the conflict set. */
  private blameRows(cs: Set<number>, r0: number, r1: number): void {
    const { W, owner } = this
    for (let i = Math.max(0, r0) * W; i < Math.min(this.H, r1 + 1) * W; i++) if (owner[i] >= 0) cs.add(owner[i])
  }

  /**
   * Depth-first search over segments with conflict-directed backjumping: null on success,
   * else the set of earlier decisions that caused the failure. When a failure below doesn't
   * involve this decision, trying its other options can't help, so the search jumps
   * straight back to the newest decision that does.
   */
  private solve(pos: number): Set<number> | null {
    while (pos < this.N && this.kind[pos] !== EMPTY) pos++
    if (pos > this.best) {
      this.best = pos
      this.bestStep = this.steps
    }
    const d = this.depth
    if (pos >= this.N) {
      if (this.finished()) return null
      return new Set(Array.from({ length: d }, (_, k) => k))
    }
    const row = (pos / this.W) | 0
    const cs = this.conflicts(pos)
    // Options come best first; only those that pass the checks count towards the caps.
    let words = 0
    let singles = 0
    let viable = 0
    let tried = 0
    for (const o of this.options(pos)) {
      if (viable >= OPTION_CAP || tried >= TRY_CAP) break
      if (o.kind === 'word' && words >= WORD_CAP) continue
      if (o.kind === 'single' && singles >= SINGLE_CAP) continue
      tried++
      if (this.steps > this.budget || this.steps - this.bestStep > STALL) {
        this.aborted = true
        return cs
      }
      const mark = this.trail.length
      const next = this.apply(pos, o)
      if (next < 0) {
        this.undo(mark)
        continue
      }
      if (!(this.rowCanWork(row) && this.rowCanWork(row + 1))) {
        // The lookahead depends on the whole of this row and the one above: blame them all.
        this.undo(mark)
        this.blameRows(cs, row - 1, row)
        continue
      }
      viable++
      this.steps++
      if (o.kind === 'word') words++
      if (o.kind === 'single') singles++
      this.depth = d + 1
      const sub = this.solve(next)
      this.depth = d
      if (sub === null) return null
      this.undo(mark)
      if (this.aborted) return cs
      if (!sub.has(d)) return sub
      for (const x of sub) if (x !== d) cs.add(x)
    }
    return cs
  }

  private finished(): boolean {
    for (let i = 0; i < this.N; i++) {
      if (this.kind[i] === CLUE && this.slotR[i] !== USED && this.slotD[i] !== USED) return false
    }
    return true
  }

  run(): boolean {
    return this.solve(0) === null
  }

  /** The filled grid as a Puzzle, with clues picked by the seed. */
  toPuzzle(seed: number): Puzzle {
    const { W, H, kind } = this
    const byWord = new Map(this.pool.words.map((w) => [w.word, w]))
    const cells: Cell[][] = []
    for (let r = 0; r < H; r++) {
      const row: Cell[] = []
      for (let c = 0; c < W; c++) {
        const i = r * W + c
        if (kind[i] === PIC) {
          const p = this.pics[this.picAt[i]]
          row.push({ kind: 'picture', pictureId: p.pic.id, top: p.top, left: p.left })
        } else if (kind[i] === CLUE) row.push({ kind: 'clue', answerIds: [] })
        else row.push({ kind: 'letter', solution: String.fromCharCode(65 + this.letter[i]) })
      }
      cells.push(row)
    }
    const isLetter = (r: number, c: number) => r >= 0 && c >= 0 && r < H && c < W && kind[r * W + c] === LETTER
    const answers: Answer[] = []
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const i = r * W + c
        for (const dir of ['across', 'down'] as const) {
          const dr = dir === 'down' ? 1 : 0
          const dc = dir === 'across' ? 1 : 0
          if (!isLetter(r, c) || isLetter(r - dr, c - dc) || !isLetter(r + dr, c + dc)) continue
          let word = ''
          while (isLetter(r + dr * word.length, c + dc * word.length)) word += String.fromCharCode(65 + this.letter[(r + dr * word.length) * W + c + dc * word.length])
          const src = dir === 'across' ? this.aSrc[i] : this.dSrc[i]
          const id = answers.length + 1
          let from: Answer['from']
          let clue: string
          let lengths = [word.length]
          if (src === 3) {
            const p = this.pics[this.picAt[dir === 'across' ? i - 1 : i - W]]
            from = { kind: 'picture', pictureId: p.pic.id }
            lengths = [...p.pic.lengths]
            clue = `(${lengths.join(',')})`
          } else {
            const fromLeft = (dir === 'across') === (src === 1)
            const arrow: Arrow = dir === 'across' ? (fromLeft ? 'right' : 'down-then-across') : fromLeft ? 'right-then-down' : 'down'
            const fr = fromLeft ? r : r - 1
            const fc = fromLeft ? c - 1 : c
            from = { kind: 'clue', row: fr, col: fc, arrow }
            const cell = cells[fr][fc]
            if (cell.kind === 'clue') cell.answerIds.push(id)
            const bank = byWord.get(word)!
            clue = bank.clues[this.rng.int(bank.clues.length)]
          }
          answers.push({ id, row: r, col: c, dir, length: word.length, word, clue, lengths, from })
        }
      }
    }
    return { size: this.size, sa: this.sa, seed, rows: H, cols: W, cells, answers, fixed: false }
  }
}

/** The maker without the fallback: a legal puzzle, or null when every try ran out. */
export function tryMake(size: Size, sa: boolean, seed: number): Puzzle | null {
  const rng = new Rng(seed >>> 0)
  const pool = getPool(size, sa)
  for (let t = 0; t < MAKER.tries; t++) {
    let search: Search | null = null
    for (let k = 0; k < 20 && !search; k++) {
      const pics = choosePictures(size, rng)
      if (!pics) continue
      const s = new Search(pool, size, sa, pics, rng, MAKER.density + t * DENSITY_STEP, MAKER.stepBudget)
      if (!s.impossible) search = s
    }
    if (!search) continue
    if (!search.run()) continue
    const p = search.toPuzzle(seed)
    if (checkPuzzle(p).length === 0) return p
  }
  return null
}

/** Always a legal puzzle: the maker's, or a hand-made one picked by the seed. */
export function makePuzzle(size: Size, sa: boolean, seed: number): Puzzle {
  const made = tryMake(size, sa, seed)
  if (made) return made
  const list = FIXED[size]
  const base = list[(seed >>> 0) % list.length]
  return { ...base, sa, seed }
}
