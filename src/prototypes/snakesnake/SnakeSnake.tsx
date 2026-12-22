import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createStepper, type Stepper } from '../../game/fixedStep'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useReducedMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import { usePauseRequest } from '../../os/WindowManager/usePauseRequest'
import type { PrototypeProps } from '../manifest'
import { ArrowPad } from './ArrowPad'
import { loadBest, loadDeepest, saveBest, saveDeepest } from './best'
import { CONFIG } from './config'
import { GameOver } from './GameOver'
import { CaveBurst, Hud, type WildHud } from './Hud'
import { dirFromKey, dirFromSwipe, isConfirmKey, isGameKey, isPauseKey } from './input'
import { glowShare } from './render/light'
import { createRig, type Rig } from './render/rig'
import { classicConfig, type Orientation } from './sim/classic'
import { advanceGlow } from './sim/light'
import { createGame, queueTurn, tick } from './sim/snake'
import { createWildGame, descend } from './sim/wild'
import type { Dir, GameEvent, GameState } from './sim/types'
import { Title } from './Title'
import styles from './snakesnake.module.css'

type Screen = 'title' | 'playing' | 'paused' | 'over'
type Mode = 'classic' | 'wild'

/** Steps in the HUD's light gauge, so the HUD redraws a few times a second at most, not every frame. */
const GAUGE_STEPS = 40

function wildHudOf(g: GameState): WildHud | null {
  const w = g.wild
  const wc = g.config.wild
  if (!w || !wc) return null
  return {
    hearts: w.hearts,
    maxHearts: wc.hearts,
    cave: wc.cave,
    eaten: w.eatenHere,
    seal: wc.seal,
    open: w.crack.open,
    light: Math.round(glowShare(w.glow, wc.glow.min, wc.glow.max) * GAUGE_STEPS) / GAUGE_STEPS,
  }
}

const sameHud = (a: WildHud | null, b: WildHud | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.hearts === b.hearts &&
    a.cave === b.cave &&
    a.eaten === b.eaten &&
    a.open === b.open &&
    a.light === b.light &&
    a.seal === b.seal)

/** Seconds the "CAVE n" burst shows as a new cave begins. */
const BURST_TIME = 1.5

const newSeed = () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0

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

/** SnakeSnake: Classic on a monochrome board, or Wild in dark caves. */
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
  const [wildBest, setWildBest] = useState(() => loadBest('wild', 1))
  const [deepest, setDeepest] = useState(() => loadDeepest())
  const [newBest, setNewBest] = useState(false)
  /** The mode of the game being played (or last played). */
  const [mode, setMode] = useState<Mode>('classic')
  const [hud, setHud] = useState<WildHud | null>(null)
  /** How far into the next tick the game is, so a redraw while paused keeps the snake where it was. */
  const alpha = useRef<number | undefined>(undefined)
  /** The level of the game being played, which the title's picker may since have changed. */
  const [playLevel, setPlayLevel] = useState(1)
  /** When the game ended (clock seconds), so the over screen ignores a frantic press; null before then. */
  const overAt = useRef<number | null>(null)
  const saved = useRef(false)
  /** Seconds the snake has been going down the crack (Wild). */
  const squeezeFor = useRef(0)
  /** The screen fading to dark as the snake goes down, and back in the new cave. */
  const [fade, setFade] = useState<'in' | 'out' | null>(null)
  /** The cave whose "CAVE n" burst is showing. */
  const [burst, setBurst] = useState<number | null>(null)
  const squeezeTime = reduced ? CONFIG.wild.squeeze.timeReduced : CONFIG.wild.squeeze.time

  const draw = () => {
    rig.current?.render(game.current, events.current, reduced, alpha.current)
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
      // The title always shows a Classic board, even after a Wild run.
      if (game.current.wild || config.width !== game.current.config.width) game.current = createGame(config, 1)
    }
    rig.current?.resize(frame.width, frame.height, pad)
    draw()
    // `draw` reads only refs and `reduced`.
  }, [frame.width, frame.height, screen, reduced, failed, level, pad])

  // Pause when the window is minimised or another window takes focus.
  useEffect(() => {
    if (!frame.visible || !frame.focused) setScreen((s) => (s === 'playing' ? 'paused' : s))
  }, [frame.visible, frame.focused])

  // The tablet nav bar's Pause button.
  usePauseRequest(() => setScreen((s) => (s === 'playing' ? 'paused' : s)))

  // Take the keyboard when the window opens or comes back into focus.
  useEffect(() => {
    if (frame.focused) root.current?.focus()
  }, [frame.focused])

  // The fade back in, and the burst word, go after a moment.
  useEffect(() => {
    if (fade !== 'out') return
    const t = setTimeout(() => setFade(null), CONFIG.wild.squeeze.fadeOut * 1000)
    return () => clearTimeout(t)
  }, [fade])
  useEffect(() => {
    if (burst === null) return
    const t = setTimeout(() => setBurst(null), BURST_TIME * 1000)
    return () => clearTimeout(t)
  }, [burst])

  useFrameLoop((dt) => {
    const g = game.current
    if (g.wild?.squeezing) {
      // Going down: the rig pulls the snake into the crack while the screen fades; then the next cave.
      squeezeFor.current += dt
      if (squeezeFor.current >= squeezeTime) {
        squeezeFor.current = 0
        descend(g, events.current)
        stepper.current = createStepper(g.config.tick, CONFIG.maxStepsPerFrame)
        alpha.current = undefined
        const cave = g.config.wild?.cave ?? 1
        setDeepest(saveDeepest(cave))
        setBurst(cave)
        setFade('out')
      }
    } else {
      alpha.current = stepper.current.advance(dt, () => tick(g, events.current))
      // Wild's glow fades with time played, stopped or not; never while paused or squeezing.
      if (g.wild) advanceGlow(g, dt)
      if (events.current.some((e) => e.type === 'squeezing')) {
        squeezeFor.current = 0
        setFade('in')
      }
    }
    draw()
    if (g.score !== score) setScore(g.score)
    if (g.wild) {
      const next = wildHudOf(g)
      if (!sameHud(hud, next)) setHud(next)
    }
    if (g.over) {
      // Saved once, as the game ends. Blocked storage just means it is kept for this session only.
      if (!saved.current) {
        saved.current = true
        overAt.current = clock()
        if (g.wild) {
          const previous = loadBest('wild', 1)
          setWildBest(saveBest('wild', 1, g.score))
          setDeepest(saveDeepest(g.config.wild?.cave ?? 1))
          setNewBest(g.score > previous)
        } else {
          const previous = loadBest('classic', playLevel)
          setBest(saveBest('classic', playLevel, g.score))
          setNewBest(g.score > previous)
        }
      }
      setScreen('over')
    }
  }, frame.visible && frame.focused && screen === 'playing' && !failed)

  const overReady = () => overAt.current === null || clock() - overAt.current >= CONFIG.overGuard

  const start = (as: Mode = mode) => {
    if (as === 'wild') {
      game.current = createWildGame(1, newSeed())
      setHud(wildHudOf(game.current))
    } else {
      // The board's shape is chosen now, from the window, and kept until the game ends.
      const config = classicConfig(level, orientationOf(frame.width, frame.height))
      game.current = createGame(config, newSeed())
      setHud(null)
    }
    setMode(as)
    stepper.current = createStepper(game.current.config.tick, CONFIG.maxStepsPerFrame)
    alpha.current = undefined
    events.current.length = 0
    swipe.current = null
    setScore(0)
    setPlayLevel(level)
    setNewBest(false)
    saved.current = false
    overAt.current = null
    squeezeFor.current = 0
    setFade(null)
    setBurst(null)
    setScreen('playing')
    root.current?.focus()
  }

  /** Pausing from the button keeps the keyboard on the game, so P, Escape and Enter resume. */
  const pause = () => {
    setScreen('paused')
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
    setWildBest(loadBest('wild', 1))
    setDeepest(loadDeepest())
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
      if (isConfirmKey(event.key)) start('classic')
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
      data-mode={mode === 'wild' && screen !== 'title' ? 'wild' : 'classic'}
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
            <Hud
              score={score}
              level={playLevel}
              wild={mode === 'wild' && hud ? hud : undefined}
              onPause={screen === 'playing' ? pause : undefined}
            />
          )}
          {screen === 'playing' && pad && <ArrowPad onTurn={turn} />}

          {mode === 'wild' && screen !== 'title' && fade && (
            <div
              className={styles.squeezeFade}
              data-phase={fade}
              style={{ animationDuration: `${fade === 'in' ? squeezeTime : CONFIG.wild.squeeze.fadeOut}s` }}
              aria-hidden="true"
            />
          )}
          {/* Keyed by cave so each one's burst plays from the start. */}
          {mode === 'wild' && screen !== 'title' && burst !== null && <CaveBurst key={burst} cave={burst} />}

          {screen === 'title' && (
            <Title
              level={level}
              best={best}
              wildBest={wildBest}
              deepest={deepest}
              pad={pad}
              onLevel={pickLevel}
              onPad={setPad}
              onPlay={() => start('classic')}
              onPlayWild={() => start('wild')}
            />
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
              best={mode === 'wild' ? wildBest : best}
              newBest={newBest}
              cave={mode === 'wild' ? game.current.config.wild?.cave : undefined}
              deepest={mode === 'wild' ? deepest : undefined}
              onAgain={() => overReady() && start()}
              onTitle={() => overReady() && toTitle()}
            />
          )}
        </>
      )}
    </div>
  )
}
