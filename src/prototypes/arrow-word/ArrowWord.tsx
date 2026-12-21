import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useReducedMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import type { PrototypeProps } from '../manifest'
import { Board } from './Board'
import { ClueBar } from './ClueBar'
import { parseCode, toCode, type CodeParts } from './core/codes'
import { makePuzzle } from './core/maker'
import { newPlay, play, type PlayAction, type PlayState } from './core/play'
import {
  addClean,
  loadBestTime,
  loadClean,
  loadInProgress,
  loadSa,
  loadStreak,
  recordSolve,
  saveBestTime,
  saveInProgress,
  saveSa,
} from './core/saves'
import type { Puzzle, Size } from './core/types'
import { Finish, type FinishStats } from './Finish'
import { Keyboard } from './Keyboard'
import { localDay, restorePlay, saveOf, saveParts, shownStreak, tickMs } from './shell'
import { Title } from './Title'
import { TopBar } from './TopBar'
import styles from './arrowWord.module.css'

type Screen = 'title' | 'making' | 'playing' | 'paused' | 'finish'

/** Save the game in progress at least this often while the timer runs. */
const SAVE_EVERY_MS = 5_000

/** A new puzzle's seed: any of the million a code can name. */
const newSeed = () => Math.floor(Math.random() * 1_000_000)

/**
 * Make the puzzle for these parts. It can take about a second on Medium, so it
 * waits for a frame first: the "Making your puzzle…" screen paints before the
 * work starts. Kept in this one function so it can move to a worker later.
 */
function buildPuzzle(parts: CodeParts): Promise<Puzzle> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(() => resolve(makePuzzle(parts.size, parts.sa, parts.seed)), 0))
  })
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Select the first answer, so the player can type straight away. */
function withFirstAnswer(s: PlayState): PlayState {
  const first = s.puzzle.answers[0]
  return first ? play(s, { type: 'tapCell', row: first.row, col: first.col }) : s
}

const KEY_MOVES: Record<string, { dr: -1 | 0 | 1; dc: -1 | 0 | 1 }> = {
  ArrowUp: { dr: -1, dc: 0 },
  ArrowDown: { dr: 1, dc: 0 },
  ArrowLeft: { dr: 0, dc: -1 },
  ArrowRight: { dr: 0, dc: 1 },
}

/** Arrow Word: a crossword with the clues in the grid, played on its own keyboard or the real one. */
export function ArrowWord(_props: PrototypeProps) {
  const frame = useWindowFrame()
  const reduced = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)

  const [screen, setScreen] = useState<Screen>('title')
  const [sa, setSa] = useState(loadSa)
  const [parts, setParts] = useState<CodeParts | null>(null)
  const [game, setGame] = useState<PlayState | null>(null)
  /** The puzzle being made for a new game. */
  const [pending, setPending] = useState<CodeParts | null>(null)
  /** The game in progress, checked and ready: Continue shows only when this is set. */
  const [resumable, setResumable] = useState<{ parts: CodeParts; play: PlayState; code: string } | null>(null)
  const [finish, setFinish] = useState<FinishStats | null>(null)
  const [pageHidden, setPageHidden] = useState(() => document.hidden)
  /** Bumped to re-read the title's saves (bests, streak, Continue). */
  const [titleVersion, setTitleVersion] = useState(0)

  const code = parts ? toCode(parts) : ''

  /** The play last written to the in-progress save. */
  const saved = useRef<PlayState | null>(null)
  /** The latest game and code, for the save made as the window closes. */
  const latest = useRef<{ game: PlayState | null; code: string }>({ game: null, code: '' })
  latest.current = { game, code }

  const dispatch = useCallback((a: PlayAction) => setGame((s) => (s ? play(s, a) : s)), [])

  // Hidden time never counts: the page in the background stops the timer.
  useEffect(() => {
    const onVisibility = () => setPageHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // Take the keyboard when the window comes into focus, or a game starts.
  useEffect(() => {
    if (frame.focused && screen === 'playing') root.current?.focus()
  }, [frame.focused, screen])

  // The timer: only while playing, the window shown and the page in front.
  useFrameLoop((dt) => {
    const ms = tickMs(dt)
    if (ms > 0) dispatch({ type: 'tick', ms })
  }, frame.visible && !pageHidden && screen === 'playing')

  /** Start playing `s`, the puzzle for `p`, and save it as the game in progress. */
  const enterPlay = useCallback((p: CodeParts, s0: PlayState) => {
    const s = withFirstAnswer(s0)
    saveInProgress(saveOf(s, toCode(p)))
    saved.current = s
    setParts(p)
    setGame(s)
    setPending(null)
    setResumable(null)
    setFinish(null)
    setScreen('playing')
  }, [])

  // Make the pending puzzle, after the "Making your puzzle…" screen has painted.
  useEffect(() => {
    if (screen !== 'making' || !pending) return
    let cancelled = false
    void buildPuzzle(pending).then((puzzle) => {
      if (!cancelled) enterPlay(pending, newPlay(puzzle))
    })
    return () => {
      cancelled = true
    }
  }, [screen, pending, enterPlay])

  // On the title, check the game in progress before offering Continue: its code must read, and
  // the remade puzzle must match it (a game update may have changed it). Otherwise drop it quietly.
  // Leaving the title, or starting another puzzle, cancels a check still running.
  useEffect(() => {
    setResumable(null)
    if (screen !== 'title') return
    const save = loadInProgress()
    if (!save) return
    const p = saveParts(save)
    if (!p) {
      saveInProgress(null)
      return
    }
    let cancelled = false
    void buildPuzzle(p).then((puzzle) => {
      if (cancelled) return
      const s = restorePlay(puzzle, save)
      if (s) setResumable({ parts: p, play: s, code: save.code })
      else saveInProgress(null)
    })
    return () => {
      cancelled = true
    }
  }, [screen, titleVersion])

  // Save as you go: after each change to the grid or hints, and every few seconds of play.
  useEffect(() => {
    if (!game || !parts || game.done) return
    const last = saved.current
    const changed =
      !last ||
      last.puzzle !== game.puzzle ||
      last.entries !== game.entries ||
      last.revealed !== game.revealed ||
      last.wrong !== game.wrong ||
      last.hints !== game.hints ||
      game.elapsedMs - last.elapsedMs >= SAVE_EVERY_MS
    if (!changed) return
    saveInProgress(saveOf(game, toCode(parts)))
    saved.current = game
  }, [game, parts])
  // And once more when the window closes.
  useEffect(
    () => () => {
      const { game: g, code: c } = latest.current
      if (g && !g.done && c) saveInProgress(saveOf(g, c))
    },
    [],
  )

  // Solved: stop, record the time, streak and clean solve, and forget the save.
  useEffect(() => {
    if (!game?.done || screen !== 'playing' || !parts) return
    const before = loadBestTime(parts.size)
    const best = saveBestTime(parts.size, game.elapsedMs)
    const streak = recordSolve(localDay(new Date())).count
    const clean = game.hints === 0 ? addClean() : loadClean()
    saveInProgress(null)
    setFinish({
      code: toCode(parts),
      elapsedMs: game.elapsedMs,
      hints: game.hints,
      streak,
      clean,
      best,
      newBest: before === null || best < before,
    })
    setScreen('finish')
  }, [game?.done, screen, parts, game])

  const start = (p: CodeParts) => {
    setPending(p)
    setScreen('making')
  }

  const newPuzzle = () => {
    // The puzzle being left stays saved only if nothing better replaces it: the new one will.
    start({ size: parts?.size ?? 'small', sa: parts?.sa ?? sa, seed: newSeed() })
  }

  const toTitle = () => {
    setTitleVersion((v) => v + 1)
    setScreen('title')
  }

  const resume = () => {
    setScreen('playing')
    root.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (screen !== 'playing' || !frame.focused) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    // A focused button (the menu) keeps its own Space, Enter and Tab.
    const onControl = event.target !== event.currentTarget
    const k = event.key
    if (/^[a-z]$/i.test(k)) dispatch({ type: 'type', letter: k })
    else if (k === 'Backspace') dispatch({ type: 'backspace' })
    else if (KEY_MOVES[k]) dispatch({ type: 'move', ...KEY_MOVES[k] })
    else if ((k === ' ' || k === 'Tab') && !onControl) dispatch({ type: 'switchDir' })
    else if (k === 'Escape') setScreen('paused')
    else return
    event.preventDefault()
  }

  const onTap = useCallback((row: number, col: number) => dispatch({ type: 'tapCell', row, col }), [dispatch])
  const keys = useMemo(
    () => ({
      onLetter: (letter: string) => dispatch({ type: 'type', letter }),
      onBackspace: () => dispatch({ type: 'backspace' }),
      onSwitch: () => dispatch({ type: 'switchDir' }),
      onHintLetter: () => dispatch({ type: 'hintLetter' }),
      onHintWord: () => dispatch({ type: 'hintWord' }),
      onCheck: () => dispatch({ type: 'check' }),
    }),
    [dispatch],
  )

  const titleData = useMemo(
    () => ({
      best: { small: loadBestTime('small'), medium: loadBestTime('medium') } as Record<Size, number | null>,
      streak: shownStreak(loadStreak(), new Date()),
      clean: loadClean(),
    }),
    // Re-read whenever the title is shown again.
    [titleVersion],
  )

  const activeAnswer = game && game.activeAnswerId !== null ? (game.puzzle.answers.find((a) => a.id === game.activeAnswerId) ?? null) : null
  const showGame = game && parts && (screen === 'playing' || screen === 'paused' || screen === 'finish')

  return (
    <div ref={root} className={styles.root} data-reduced={reduced ? 'true' : 'false'} tabIndex={0}
      onKeyDown={onKeyDown}
      // Squares and keys keep focus off themselves; a press anywhere in play takes the keyboard back to the game.
      onMouseDown={() => {
        if (screen === 'playing') root.current?.focus({ preventScroll: true })
      }}
    >
      {showGame && (
        <div className={styles.game} aria-hidden={screen !== 'playing'}>
          <TopBar
            elapsedMs={game.elapsedMs}
            hints={game.hints}
            code={code}
            onCopy={copyText}
            onNew={newPuzzle}
            onPause={() => setScreen('paused')}
          />
          <Board
            puzzle={game.puzzle}
            entries={game.entries}
            revealed={game.revealed}
            wrong={game.wrong}
            cursor={game.cursor}
            dir={game.dir}
            activeAnswerId={game.activeAnswerId}
            onTap={onTap}
          />
          <ClueBar answer={activeAnswer} notQuite={game.notQuite} />
          <Keyboard {...keys} />
        </div>
      )}

      {screen === 'title' && (
        <Title
          sa={sa}
          best={titleData.best}
          streak={titleData.streak}
          clean={titleData.clean}
          continueCode={resumable?.code ?? null}
          onSa={(on) => {
            setSa(on)
            saveSa(on)
          }}
          onPlay={(size) => start({ size, sa, seed: newSeed() })}
          onCode={(text) => {
            const r = parseCode(text)
            if (!r.ok) return r.reason
            start(r.parts)
            return null
          }}
          onContinue={() => {
            if (resumable) enterPlay(resumable.parts, resumable.play)
          }}
        />
      )}

      {screen === 'making' && (
        <div className={styles.screen} role="status">
          <div className={styles.panel}>
            <p className={styles.making}>Making your puzzle…</p>
          </div>
        </div>
      )}

      {screen === 'paused' && (
        <div className={styles.screen} data-solid="true">
          <div className={styles.panel}>
            <h2 className={styles.heading}>Paused</h2>
            <button type="button" className={styles.button} onClick={resume}>
              Resume
            </button>
            <button type="button" className={styles.smallButton} onClick={newPuzzle}>
              New puzzle
            </button>
            <button type="button" className={styles.linkButton} onClick={toTitle}>
              Back to start
            </button>
          </div>
        </div>
      )}

      {screen === 'finish' && finish && <Finish stats={finish} onCopy={copyText} onNew={newPuzzle} onBack={toTitle} />}
    </div>
  )
}
