import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useReducedMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import { usePauseRequest } from '../../os/WindowManager/usePauseRequest'
import { useWindowStore } from '../../stores/windowStore'
import type { PrototypeProps } from '../manifest'
import { Board, GridOutline } from './Board'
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
import { SIZES, type Size } from './core/types'
import { Finish, type FinishStats } from './Finish'
import { Keyboard } from './Keyboard'
import { createMaker, type Maker, type WorkerLike } from './makerClient'
import { localDay, planResume, restorePlay, saveOf, shownStreak, tickMs } from './shell'
import { Title } from './Title'
import { TopBar } from './TopBar'
import styles from './arrowWord.module.css'

type Screen = 'title' | 'making' | 'playing' | 'paused' | 'finish'

/** Save the game in progress at least this often while the timer runs. */
const SAVE_EVERY_MS = 5_000

/** A new puzzle's seed: any of the million a code can name. */
const newSeed = () => Math.floor(Math.random() * 1_000_000)

/** Narrower than this (px), the game opens maximised. */
const NARROW_PX = 600

/**
 * A puzzle maker for one game. Puzzles are made in a Web Worker (a Medium one can
 * take about a second); where a worker can't start, on the main thread after a
 * frame, so the "Setting your puzzle…" screen paints first.
 */
const newMaker = (): Maker =>
  createMaker({
    // A real Worker's events carry more than WorkerLike reads.
    spawn: () => new Worker(new URL('./core/maker.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike,
    local: makePuzzle,
    defer: (fn) => requestAnimationFrame(() => setTimeout(fn, 0)),
  })

/** Full screen, with the older webkit names some browsers still use. */
type FsDocument = Document & {
  webkitFullscreenEnabled?: boolean
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }
const fsDoc = () => document as FsDocument
const canFullScreen = () => Boolean(fsDoc().fullscreenEnabled || fsDoc().webkitFullscreenEnabled)
const fullScreenElement = () => fsDoc().fullscreenElement ?? fsDoc().webkitFullscreenElement ?? null
/** Run a call that may return a promise, ignoring a refusal (the browser may say no). */
const quietly = (r: Promise<void> | void | undefined) => {
  if (r instanceof Promise) r.catch(() => {})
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
  /**
   * Continue on the title. 'checking': a save exists and its puzzle is being remade to check it
   * (Continue shows, disabled, and new games wait). 'ready': checked, Continue works.
   */
  const [resumable, setResumable] = useState<
    { status: 'checking'; code: string } | { status: 'ready'; parts: CodeParts; play: PlayState; code: string } | null
  >(null)
  const [finish, setFinish] = useState<FinishStats | null>(null)
  const [pageHidden, setPageHidden] = useState(() => document.hidden)
  /** Bumped to re-read the title's saves (bests, streak, Continue). */
  const [titleVersion, setTitleVersion] = useState(0)
  /** A one-line message for the title, after a puzzle couldn't be made. */
  const [notice, setNotice] = useState<string | null>(null)
  const [fullScreenOn, setFullScreenOn] = useState(false)
  /** The top bar's place for the board's zoom buttons. */
  const [zoomSlot, setZoomSlot] = useState<HTMLDivElement | null>(null)

  // One puzzle maker (and so at most one worker) per game, started when first needed, ended on close.
  const maker = useRef<Maker | null>(null)
  const buildPuzzle = useCallback((p: CodeParts, signal: AbortSignal) => {
    maker.current ??= newMaker()
    return maker.current.make(p, signal)
  }, [])
  useEffect(
    () => () => {
      maker.current?.dispose()
      maker.current = null
    },
    [],
  )

  const code = parts ? toCode(parts) : ''

  /** The play last written to the in-progress save. */
  const saved = useRef<PlayState | null>(null)
  /** The latest game, its parts and code: for the save made as the window closes, and the title's Continue. */
  const latest = useRef<{ game: PlayState | null; parts: CodeParts | null; code: string }>({ game: null, parts: null, code: '' })
  latest.current = { game, parts, code }

  const dispatch = useCallback((a: PlayAction) => setGame((s) => (s ? play(s, a) : s)), [])

  // On a narrow screen (a phone), open maximised: once, when the game first shows.
  useEffect(() => {
    if (window.innerWidth < NARROW_PX && frame.windowId) useWindowStore.getState().setWindowState(frame.windowId, 'maximized')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Track full screen, however it was left (the button, Escape, or the browser).
  useEffect(() => {
    const onChange = () => setFullScreenOn(fullScreenElement() === root.current && root.current !== null)
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])

  const toggleFullScreen = useCallback(() => {
    const el = root.current as FsElement | null
    if (!el) return
    if (fullScreenElement()) {
      const d = fsDoc()
      quietly(d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.())
    } else {
      quietly(el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.())
    }
    el.focus({ preventScroll: true })
  }, [])
  const fullScreen = useMemo(
    () => (canFullScreen() ? { on: fullScreenOn, toggle: toggleFullScreen } : null),
    [fullScreenOn, toggleFullScreen],
  )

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

  // The tablet nav bar's Pause button.
  usePauseRequest(() => setScreen((s) => (s === 'playing' ? 'paused' : s)))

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

  // Make the pending puzzle (in the worker) while "Setting your puzzle…" shows.
  useEffect(() => {
    if (screen !== 'making' || !pending) return
    const stop = new AbortController()
    buildPuzzle(pending, stop.signal).then(
      (puzzle) => {
        if (!stop.signal.aborted) enterPlay(pending, newPlay(puzzle))
      },
      () => {
        if (stop.signal.aborted) return
        // Never stick on the waiting screen: back to the title with a short reason.
        setNotice(`Couldn't set up ${toCode(pending)}. Try another puzzle.`)
        setPending(null)
        setTitleVersion((v) => v + 1)
        setScreen('title')
      },
    )
    return () => stop.abort()
  }, [screen, pending, enterPlay, buildPuzzle])

  // On the title, offer the game in progress. The game still in memory (Pause → Back to start) is
  // used as it is. Otherwise Continue shows straight away but disabled while the puzzle is remade
  // and checked against the save (a game update may have changed it); a save that fails is dropped
  // quietly. A layout effect, so the Continue slot is there on the title's first paint and nothing
  // shifts. Leaving the title, or starting another puzzle, cancels a check still running.
  useLayoutEffect(() => {
    setResumable(null)
    if (screen !== 'title') return
    const plan = planResume(loadInProgress(), latest.current)
    if (plan.kind === 'none') return
    if (plan.kind === 'drop') {
      saveInProgress(null)
      return
    }
    if (plan.kind === 'ready') {
      setResumable({ status: 'ready', parts: plan.parts, play: plan.play, code: plan.code })
      return
    }
    const { parts: p, save } = plan
    setResumable({ status: 'checking', code: save.code })
    const stop = new AbortController()
    buildPuzzle(p, stop.signal).then(
      (puzzle) => {
        if (stop.signal.aborted) return
        const s = restorePlay(puzzle, save)
        if (s) setResumable({ status: 'ready', parts: p, play: s, code: save.code })
        else {
          saveInProgress(null)
          setResumable(null)
        }
      },
      // The puzzle couldn't be remade this time: no Continue, but the save is kept for next time.
      () => {
        if (!stop.signal.aborted) setResumable(null)
      },
    )
    return () => stop.abort()
  }, [screen, titleVersion, buildPuzzle])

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
    setNotice(null)
    setPending(p)
    setScreen('making')
  }

  const newPuzzle = () => {
    // The puzzle being left stays saved only if nothing better replaces it: the new one will.
    start({ size: parts?.size ?? 'small', sa: parts?.sa ?? sa, seed: newSeed() })
  }

  const toTitle = () => {
    // Bring the save up to date, so the title's Continue can use the game in memory as it is.
    if (game && parts && !game.done) {
      saveInProgress(saveOf(game, toCode(parts)))
      saved.current = game
    }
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
            fullScreen={fullScreen}
            zoomSlot={setZoomSlot}
            elapsedMs={game.elapsedMs}
            hints={game.hints}
            code={code}
            onCopy={copyText}
            onNew={newPuzzle}
            onPause={() => setScreen('paused')}
          />
          <Board
            key={code}
            puzzle={game.puzzle}
            entries={game.entries}
            revealed={game.revealed}
            wrong={game.wrong}
            cursor={game.cursor}
            dir={game.dir}
            activeAnswerId={game.activeAnswerId}
            onTap={onTap}
            zoomSlot={zoomSlot}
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
          checking={resumable?.status === 'checking'}
          notice={notice}
          onSa={(on) => {
            setSa(on)
            saveSa(on)
          }}
          onPlay={(size) => {
            // A new game would replace the save: not while it is still being checked.
            if (resumable?.status !== 'checking') start({ size, sa, seed: newSeed() })
          }}
          onCode={(text) => {
            if (resumable?.status === 'checking') return null
            const r = parseCode(text)
            if (!r.ok) return r.reason
            start(r.parts)
            return null
          }}
          onContinue={() => {
            if (resumable?.status === 'ready') {
              setNotice(null)
              enterPlay(resumable.parts, resumable.play)
            }
          }}
        />
      )}

      {screen === 'making' && pending && (
        <div className={styles.game} role="status">
          <div className={styles.topBarSpacer} />
          <GridOutline rows={SIZES[pending.size].rows} cols={SIZES[pending.size].cols} />
          <p className={styles.making}>Setting your puzzle…</p>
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
