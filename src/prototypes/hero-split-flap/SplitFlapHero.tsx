import { useCallback, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { LumenPage, useHeroStage } from '../../hero/LumenPage'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useMotion } from '../../motion'
import styles from './splitFlap.module.css'

const CONFIG = {
  /** Top row. It flips in once and stays. */
  lead: 'WE MAKE',
  /** Bottom row cycles through these, in order, for ever. */
  words: ['WEBSITES', 'BRANDS', 'STORIES'],
  /** Cells per row. Must fit the longest word. */
  columns: 8,
  /** Time for one flap to fall, i.e. to advance one character (ms). */
  flapMs: 55,
  /** Each column starts this much later than the one to its left (ms). */
  columnStaggerMs: 70,
  /** The bottom row starts this long after the top row on load (ms). */
  rowDelayMs: 380,
  /** How long a finished word stays before the next one starts (ms). */
  holdMs: 2600,
  /** Cell width as a fraction of the hero height (upper limit). */
  cellByHeight: 0.17,
  /** Largest cell width in px. */
  cellMax: 128,
  /** Cell height as a multiple of its width. */
  cellAspect: 1.42,
}

/** The drum of characters every cell flips through, in order. */
const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const ROWS = 2

interface Cell {
  /** Index into CHARS of the character now showing. */
  cur: number
  /** Index it is flipping towards. */
  target: number
  /** Progress of the flap now falling, 0–1. */
  t: number
  /** Seconds to wait before starting. */
  delay: number
}

interface CellEls {
  top: HTMLElement
  bottom: HTMLElement
  flapTop: HTMLElement
  flapTopGlyph: HTMLElement
  flapBottom: HTMLElement
  flapBottomGlyph: HTMLElement
}

function indices(text: string): number[] {
  return text
    .padEnd(CONFIG.columns)
    .slice(0, CONFIG.columns)
    .split('')
    .map((ch) => Math.max(0, CHARS.indexOf(ch)))
}

function setText(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text
}

/**
 * Draw one cell. Four half-height pieces make a flap:
 * the fixed top already shows the next character, the fixed bottom still shows
 * the current one, the falling top carries the current character down to the
 * hinge, and the falling bottom brings the next character the rest of the way.
 */
function paint(cell: Cell, els: CellEls) {
  const flipping = cell.cur !== cell.target && cell.delay <= 0
  const cur = CHARS[cell.cur]
  const next = flipping ? CHARS[(cell.cur + 1) % CHARS.length] : cur
  setText(els.top, next)
  setText(els.bottom, cur)
  setText(els.flapTopGlyph, cur)
  setText(els.flapBottomGlyph, next)
  const first = flipping ? Math.min(1, cell.t * 2) : 0
  const second = flipping ? Math.max(0, cell.t * 2 - 1) : 0
  els.flapTop.style.transform = `rotateX(${-90 * first}deg)`
  els.flapTop.style.visibility = first >= 1 ? 'hidden' : 'visible'
  els.flapBottom.style.transform = `rotateX(${90 - 90 * second}deg)`
  els.flapBottom.style.visibility = second > 0 ? 'visible' : 'hidden'
}

function Board() {
  const stage = useHeroStage()
  const motion = useMotion()
  const board = useRef<HTMLDivElement>(null)
  const cells = useRef<Cell[]>([])
  const els = useRef<CellEls[]>([])
  const word = useRef(0)
  const held = useRef(0)

  const seconds = motion.t.seconds

  /** Point one row at a new text, left to right. */
  const aim = useCallback(
    (row: number, text: string, extraDelay: number) => {
      indices(text).forEach((target, col) => {
        const cell = cells.current[row * CONFIG.columns + col]
        if (!cell) return
        cell.target = target
        cell.t = 0
        cell.delay = extraDelay + seconds(CONFIG.columnStaggerMs) * col
      })
    },
    [seconds]
  )

  const paintAll = useCallback(() => {
    cells.current.forEach((cell, i) => {
      const e = els.current[i]
      if (e) paint(cell, e)
    })
  }, [])

  // Find the pieces of every cell once, then set the starting picture:
  // blank and about to flip, or (reduced motion) already finished.
  useLayoutEffect(() => {
    const root = board.current
    if (!root) return
    const found: CellEls[] = []
    root.querySelectorAll<HTMLElement>('[data-cell]').forEach((cell) => {
      const part = (name: string) => cell.querySelector<HTMLElement>(`[data-part="${name}"]`)
      const top = part('top')
      const bottom = part('bottom')
      const flapTop = part('flapTop')
      const flapTopGlyph = part('flapTopGlyph')
      const flapBottom = part('flapBottom')
      const flapBottomGlyph = part('flapBottomGlyph')
      if (top && bottom && flapTop && flapTopGlyph && flapBottom && flapBottomGlyph) {
        found.push({ top, bottom, flapTop, flapTopGlyph, flapBottom, flapBottomGlyph })
      }
    })
    els.current = found
    cells.current = Array.from({ length: ROWS * CONFIG.columns }, () => ({ cur: 0, target: 0, t: 0, delay: 0 }))
    word.current = 0
    held.current = 0

    if (stage.reduced) {
      const final = [...indices(CONFIG.lead), ...indices(CONFIG.words[0])]
      cells.current.forEach((cell, i) => {
        cell.cur = final[i]
        cell.target = final[i]
      })
    } else {
      aim(0, CONFIG.lead, 0)
      aim(1, CONFIG.words[0], seconds(CONFIG.rowDelayMs))
    }
    paintAll()
    // Restart only when reduced motion is switched; tuning tokens mid-run
    // changes the speed of the running board without resetting it.
  }, [stage.reduced])

  useFrameLoop((dt) => {
    const step = dt / Math.max(0.001, seconds(CONFIG.flapMs))
    let busy = false
    cells.current.forEach((cell, i) => {
      if (cell.cur === cell.target) return
      busy = true
      const e = els.current[i]
      if (!e) return
      if (cell.delay > 0) {
        cell.delay -= dt
        if (cell.delay > 0) return
      }
      cell.t += step
      while (cell.t >= 1 && cell.cur !== cell.target) {
        cell.cur = (cell.cur + 1) % CHARS.length
        cell.t -= 1
      }
      if (cell.cur === cell.target) cell.t = 0
      paint(cell, e)
    })

    if (busy) {
      held.current = 0
      return
    }
    held.current += dt
    if (held.current >= seconds(CONFIG.holdMs)) {
      held.current = 0
      word.current = (word.current + 1) % CONFIG.words.length
      aim(1, CONFIG.words[word.current], 0)
    }
  }, stage.active && !stage.reduced)

  const pad = Math.max(20, stage.width * 0.06)
  const gapRatio = 0.09
  const cell = Math.max(
    20,
    Math.min(
      (stage.width - pad * 2 - 28) / (CONFIG.columns + (CONFIG.columns - 1) * gapRatio),
      stage.height * CONFIG.cellByHeight,
      CONFIG.cellMax
    )
  )
  const vars = {
    '--cw': `${cell}px`,
    '--ch': `${cell * CONFIG.cellAspect}px`,
    '--gap': `${cell * gapRatio}px`,
  } as CSSProperties

  return (
    <div className={styles.root} style={vars}>
      <h1 className={styles.srOnly}>We make websites, brands and stories.</h1>
      <div className={styles.panel} aria-hidden="true">
        <div className={styles.caption}>
          <span>Lumen · Studio board</span>
          <span className={styles.live}>
            <i /> Now making
          </span>
        </div>
        <div ref={board} className={styles.board}>
          {Array.from({ length: ROWS }, (_, row) => (
            <div key={row} className={`${styles.row} ${row === 1 ? styles.accent : ''}`}>
              {Array.from({ length: CONFIG.columns }, (_, col) => (
                <span key={col} className={styles.cell} data-cell="">
                  <span className={`${styles.half} ${styles.top}`}>
                    <span className={styles.glyph} data-part="top" />
                  </span>
                  <span className={`${styles.half} ${styles.bottom}`}>
                    <span className={styles.glyph} data-part="bottom" />
                  </span>
                  <span className={`${styles.half} ${styles.top} ${styles.flap}`} data-part="flapTop">
                    <span className={styles.glyph} data-part="flapTopGlyph" />
                  </span>
                  <span className={`${styles.half} ${styles.bottom} ${styles.flap}`} data-part="flapBottom">
                    <span className={styles.glyph} data-part="flapBottomGlyph" />
                  </span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className={styles.sub}>Sites, identities and stories for people with something to say.</p>
    </div>
  )
}

export function SplitFlapHero() {
  return (
    <LumenPage effect="Split-flap headline" trigger="on load" tone="dark" scrollLength={0}>
      <Board />
    </LumenPage>
  )
}
