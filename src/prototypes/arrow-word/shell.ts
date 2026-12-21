import { wrapClue } from './core/bank'
import { parseCode, toCode, type CodeParts } from './core/codes'
import { newPlay, type PlayState } from './core/play'
import { hashAnswers, type InProgress, type Streak } from './core/saves'
import type { Puzzle } from './core/types'

/**
 * Small pure helpers for the React shell: time and result text, the local day,
 * the tick clamp, turning play into a save and back, and fitting clue text.
 */

/** `m:ss`, minutes not capped at 60. */
export function formatTime(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function hintsText(hints: number): string {
  return hints === 0 ? 'no hints' : hints === 1 ? '1 hint' : `${hints} hints`
}

/** The line to copy and send: `S-ZEBRA-4821 · 3:12 · 1 hint`. */
export function resultLine(code: string, ms: number, hints: number): string {
  return `${code} · ${formatTime(ms)} · ${hintsText(hints)}`
}

/** 'YYYY-MM-DD' on the device's local calendar. */
export function localDay(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

/** The streak to show: it still counts if the last solve was today or yesterday. */
export function shownStreak(streak: Streak, now: Date): number {
  if (streak.lastDay === null) return 0
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  return streak.lastDay === localDay(now) || streak.lastDay === localDay(yesterday) ? streak.count : 0
}

/** Most time one frame may add, so a waking tab can't add a huge jump. */
export const MAX_TICK_MS = 250

/** A frame's seconds as timer ms: finite, not negative, at most MAX_TICK_MS. */
export function tickMs(seconds: number): number {
  const ms = seconds * 1000
  return Number.isFinite(ms) && ms > 0 ? Math.min(MAX_TICK_MS, Math.round(ms)) : 0
}

/** The in-progress save for this play. */
export function saveOf(s: PlayState, code: string): InProgress {
  return {
    code,
    entries: s.entries,
    elapsedMs: s.elapsedMs,
    hints: s.hints,
    checked: s.wrong,
    revealed: s.revealed,
    answersHash: hashAnswers(s.puzzle),
  }
}

/** The puzzle a save is for, or null if its code no longer reads (then the save should be dropped). */
export function saveParts(save: InProgress): CodeParts | null {
  const r = parseCode(save.code)
  return r.ok ? r.parts : null
}

/** What the title should do about Continue. */
export type ResumePlan =
  /** No save: no Continue. */
  | { kind: 'none' }
  /** The save's code no longer reads: forget it. */
  | { kind: 'drop' }
  /** Continue straight away with this play. */
  | { kind: 'ready'; parts: CodeParts; play: PlayState; code: string }
  /** Remake the puzzle and check the save against it before Continue works. */
  | { kind: 'check'; parts: CodeParts; save: InProgress }

/**
 * Plan Continue for the title. The game still in memory (Pause → Back to start) is used
 * as it is when it is the saved one; otherwise the save has to be checked first.
 */
export function planResume(save: InProgress | null, memory: { parts: CodeParts | null; game: PlayState | null }): ResumePlan {
  if (!save) return { kind: 'none' }
  const parts = saveParts(save)
  if (!parts) return { kind: 'drop' }
  const { game, parts: mp } = memory
  if (game && mp && !game.done && toCode(mp) === save.code && hashAnswers(game.puzzle) === save.answersHash) {
    return { kind: 'ready', parts: mp, play: game, code: save.code }
  }
  return { kind: 'check', parts, save }
}

const fits = (g: unknown[][], p: Puzzle) => g.length === p.rows && g.every((row) => row.length === p.cols)

/**
 * Play restored from a save, or null if the save was made for another puzzle
 * (a game update changed it) or its grids don't match this one.
 */
export function restorePlay(puzzle: Puzzle, save: InProgress): PlayState | null {
  if (save.answersHash !== hashAnswers(puzzle)) return null
  if (!fits(save.entries, puzzle) || !fits(save.checked, puzzle) || !fits(save.revealed, puzzle)) return null
  if (!save.entries.every((row) => row.every((e) => e === '' || /^[A-Z]$/.test(e)))) return null
  const s = newPlay(puzzle)
  const entries = save.entries.map((row) => row.slice())
  const filled = entries.some((row) => row.some((e) => e !== ''))
  return {
    ...s,
    entries,
    revealed: save.revealed.map((row) => row.slice()),
    wrong: save.checked.map((row) => row.slice()),
    elapsedMs: save.elapsedMs,
    hints: save.hints,
    started: save.elapsedMs > 0 || filled,
  }
}

/** Smallest clue text, in px; below this the clue is cut with "…" (the clue bar shows it whole). */
export const MIN_CLUE_PX = 7
/** Average character width and line height, as a share of the font size. */
const CHAR_W = 0.56
const LINE_H = 1.1

/** The largest font size (≤ max, ≥ 7) at which the wrapped clue fits a w × h box, and its lines. */
export function fitClue(text: string, w: number, h: number, max: number): { size: number; lines: string[] } {
  // First without splitting any word, then allowing splits, before cutting.
  const longest = Math.max(0, ...text.split(/\s+/).map((word) => word.length))
  for (const whole of [true, false]) {
    for (let size = Math.floor(max * 2) / 2; size >= MIN_CLUE_PX; size -= 0.5) {
      const chars = Math.floor(w / (CHAR_W * size))
      if (chars < 3 || (whole && chars < longest)) continue
      const lines = wrapClue(text, chars)
      if (lines.length * LINE_H * size <= h) return { size, lines }
    }
  }
  const chars = Math.max(3, Math.floor(w / (CHAR_W * MIN_CLUE_PX)))
  const maxLines = Math.max(1, Math.floor(h / (LINE_H * MIN_CLUE_PX)))
  const lines = wrapClue(text, chars)
  if (lines.length <= maxLines) return { size: MIN_CLUE_PX, lines }
  const kept = lines.slice(0, maxLines)
  const last = kept[maxLines - 1].replace(/-$/, '')
  kept[maxLines - 1] = last.slice(0, Math.max(1, chars - 1)) + '…'
  return { size: MIN_CLUE_PX, lines: kept }
}

/** Board zoom limits: 1 is the whole grid in view. */
export const MIN_SCALE = 1
export const MAX_SCALE = 3

/** The zoom, kept between MIN_SCALE and MAX_SCALE (junk becomes 1). */
export function clampScale(s: number): number {
  return Number.isFinite(s) ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, s)) : MIN_SCALE
}

/** A press that moved less than this many px is a tap; more is a pan. */
export const TAP_SLOP = 8

export function isTap(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) < TAP_SLOP
}

/**
 * The scroll offset (along one axis) that brings the span [start, end] into a view of `view` px
 * now scrolled to `scroll`, moving as little as it can. A span longer than the view shows its
 * start, unless that would hide `focus` (the cursor's square), which is then brought in instead.
 */
export function revealScroll(
  scroll: number,
  view: number,
  start: number,
  end: number,
  margin = 0,
  focus?: [number, number],
): number {
  if (end - start + 2 * margin > view) {
    const s = start - margin
    if (!focus || (focus[0] >= s && focus[1] <= s + view)) return s
    return revealScroll(scroll, view, focus[0], focus[1], Math.min(margin, Math.max(0, (view - (focus[1] - focus[0])) / 2)))
  }
  if (start - margin < scroll) return start - margin
  if (end + margin > scroll + view) return end + margin - view
  return scroll
}
