import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createStepper, type Stepper } from '../../game/fixedStep'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useReducedMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import type { PrototypeProps } from '../manifest'
import { ArrowPad } from './ArrowPad'
import { loadBest, saveBest } from './best'
import { CONFIG } from './config'
import { GameOver } from './GameOver'
import { Hud } from './Hud'
import { dirFromKey, dirFromSwipe, isConfirmKey, isGameKey, isPauseKey } from './input'
import { createRig, type Rig } from './render/rig'
import { classicConfig, type Orientation } from './sim/classic'
import { createGame, queueTurn, tick } from './sim/snake'
import type { Dir, GameEvent, GameState } from './sim/types'
import { Title } from './Title'
import styles from './snakesnake.module.css'

type Screen = 'title' | 'playing' | 'paused' | 'over'

/** Seconds on a steady clock, for the game-over guard. */
const clock = () => performance.now() / 1000

const orientationOf = (width: number, height: number): Orientation => (width >= height ? 'landscape' : 'portrait')

function coarsePointer(): boolean {
  try {
    return globalThis.matchMedia?.('(pointer: coarse)').matches ?? false
  } catch {
    return false
  }
}

/** SnakeSnake: Classic for now; Wild comes next. */
export function SnakeSnake(_props: PrototypeProps) {
  const frame = useWindowFrame()
  const reduced = useReducedMotion()

  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const rig = useRef<Rig | null>(null)

  // The game lives in refs: the loop changes it every frame and React need not know.
  const game = useRef<GameState>(createGame(classicConfig(1, orientationOf(frame.width, frame.height)), 1))
  const stepper = useRef<Stepper>(createStepper(game.current.config.tick, CONFIG.maxStepsPerFrame))
  const events = useRef<GameEvent[]>([])
  /** The finger being followed for a swipe: where the current stroke started. */
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)

  const [screen, setScreen] = useState<Screen>('title')
  const [failed, setFailed] = useState(false)
  const [level, setLevel] = useState(1)
  const [pad, setPad] = useState(coarsePointer)
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(() => loadBest('classic', 1))
  const [newBest, setNewBest] = useState(false)
  /** The level of the game being played, which the title's picker may since have changed. */
  const [playLevel, setPlayLevel] = useState(1)
  /** When the game ended (clock seconds), so the over screen ignores a frantic press; null before then. */
  const overAt = useRef<number | null>(null)
  const saved = useRef(false)

  const draw = () => {
    rig.current?.render(game.current, events.current, reduced)
    events.current.length = 0
  }

  // Build the scene once; tear it down when the window closes.
  useEffect(() => {
    const el = host.current
    if (!el) return
    let made: Rig
    try {
      made = createRig(el)
    } catch {
      setFailed(true)
      return
    }
    rig.current = made
    setFailed(false)
    return () => {
      made.dispose()
      if (rig.current === made) rig.current = null
    }
  }, [])

  // One frame whenever the size, the screen or reduced motion changes, so there is always a picture behind the screens.
  // On the title the board follows the window's shape; once a game starts its board is fixed until it ends.
  useEffect(() => {
    if (screen === 'title') {
      const orientation = orientationOf(frame.width, frame.height)
      const config = classicConfig(level, orientation)
      if (config.width !== game.current.config.width) game.current = createGame(config, 1)
    }
    rig.current?.resize(frame.width, frame.height, pad)
    draw()
    // `draw` reads only refs and `reduced`.
  }, [frame.width, frame.height, screen, reduced, failed, level, pad])

  // Pause when the window is minimised or another window takes focus.
  useEffect(() => {
    if (!frame.visible || !frame.focused) setScreen((s) => (s === 'playing' ? 'paused' : s))
  }, [frame.visible, frame.focused])

  // Take the keyboard when the window opens or comes back into focus.
  useEffect(() => {
    if (frame.focused) root.current?.focus()
  }, [frame.focused])

  useFrameLoop((dt) => {
    const g = game.current
    stepper.current.advance(dt, () => tick(g, events.current))
    draw()
    if (g.score !== score) setScore(g.score)
    if (g.over) {
      // Saved once, as the game ends. Blocked storage just means it is kept for this session only.
      if (!saved.current) {
        saved.current = true
        overAt.current = clock()
        const previous = loadBest('classic', playLevel)
        setBest(saveBest('classic', playLevel, g.score))
        setNewBest(g.score > previous)
      }
      setScreen('over')
    }
  }, frame.visible && frame.focused && screen === 'playing' && !failed)

  const overReady = () => overAt.current === null || clock() - overAt.current >= CONFIG.overGuard

  const start = () => {
    // The board's shape is chosen now, from the window, and kept until the game ends.
    const config = classicConfig(level, orientationOf(frame.width, frame.height))
    game.current = createGame(config, (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0)
    stepper.current = createStepper(config.tick, CONFIG.maxStepsPerFrame)
    events.current.length = 0
    swipe.current = null
    setScore(0)
    setPlayLevel(level)
    setNewBest(false)
    saved.current = false
    overAt.current = null
    setScreen('playing')
    root.current?.focus()
  }

  const resume = () => {
    // Keys pressed while paused never reach the game, and nothing queued before the pause survives it.
    game.current.queue.length = 0
    stepper.current.reset()
    swipe.current = null
    setScreen('playing')
    root.current?.focus()
  }

  const toTitle = () => {
    setBest(loadBest('classic', level))
    setScreen('title')
    root.current?.focus()
  }

  const pickLevel = (l: number) => {
    setLevel(l)
    setBest(loadBest('classic', l))
  }

  const turn = (dir: Dir) => {
    if (screen === 'playing') queueTurn(game.current, dir)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys count only while this window is the focused one, and never with a modifier held.
    if (failed || !frame.focused) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    // A focused button or checkbox on the title keeps its own Space and Enter.
    const onControl = event.target !== event.currentTarget
    if (onControl && isConfirmKey(event.key) && screen !== 'playing') return
    if (isGameKey(event.key)) event.preventDefault()
    if (event.repeat) return

    if (screen === 'playing') {
      if (isPauseKey(event.key)) setScreen('paused')
      else {
        const dir = dirFromKey(event)
        if (dir) queueTurn(game.current, dir)
      }
    } else if (screen === 'paused') {
      if (isConfirmKey(event.key) || isPauseKey(event.key)) resume()
    } else if (screen === 'title') {
      if (isConfirmKey(event.key)) start()
    } else if (screen === 'over' && overReady()) {
      if (isConfirmKey(event.key)) start()
      else if (event.key === 'Escape') toTitle()
    }
  }

  /** Swipes anywhere on the game area turn, as soon as they are long enough; one stroke can make several turns. */
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    root.current?.focus()
    if (screen !== 'playing' || swipe.current) return
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const s = swipe.current
    if (!s || s.id !== event.pointerId || screen !== 'playing') return
    const dir = dirFromSwipe(event.clientX - s.x, event.clientY - s.y)
    if (!dir) return
    queueTurn(game.current, dir)
    swipe.current = { id: s.id, x: event.clientX, y: event.clientY }
  }

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (swipe.current?.id === event.pointerId) swipe.current = null
  }

  return (
    <div
      ref={root}
      className={styles.root}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <div ref={host} className={styles.canvas} aria-hidden="true" />

      {failed ? (
        <div className={styles.screen} role="status">
          <div className={styles.panel}>
            <p>This game needs WebGL, which is not available here.</p>
          </div>
        </div>
      ) : (
        <>
          {screen !== 'title' && (
            <Hud score={score} level={playLevel} onPause={screen === 'playing' ? () => setScreen('paused') : undefined} />
          )}
          {screen === 'playing' && pad && <ArrowPad onTurn={turn} />}

          {screen === 'title' && (
            <Title level={level} best={best} pad={pad} onLevel={pickLevel} onPad={setPad} onPlay={start} />
          )}

          {screen === 'paused' && (
            <div className={styles.screen}>
              <div className={styles.panel}>
                <h2 className={styles.heading}>Paused</h2>
                <button className={styles.button} onClick={resume}>
                  Resume
                </button>
                <button className={styles.linkButton} onClick={toTitle}>
                  Back to title
                </button>
              </div>
            </div>
          )}

          {screen === 'over' && (
            <GameOver
              won={game.current.over === 'won'}
              score={score}
              best={best}
              newBest={newBest}
              onAgain={() => overReady() && start()}
              onTitle={() => overReady() && toTitle()}
            />
          )}
        </>
      )}
    </div>
  )
}
