import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createStepper } from '../../game/fixedStep'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useReducedMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import { usePauseRequest } from '../../os/WindowManager/usePauseRequest'
import type { PrototypeProps } from '../manifest'
import { loadBest, saveBest } from './best'
import { CONFIG } from './config'
import { Hud, StageBurst } from './Hud'
import {
  confirmReady,
  dashFromKey,
  dashFromSteer,
  moveFromKey,
  moveFromSwipe,
  steerFromKey,
  steerFromPoint,
  SWIPE_MIN,
} from './input'
import { createRig, type Rig } from './render/scene'
import { createGame, step } from './sim/game'
import type { GameEvent, Steer, UpgradeKind } from './sim/types'
import styles from './appliance.module.css'

type Screen = 'title' | 'playing' | 'paused' | 'over'

const CONFIRM_KEYS = ['Enter', ' ']
const PAUSE_KEYS = ['p', 'P', 'Escape']
const STEER_KEYS = ['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D']
const MOVE_KEYS = ['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S', ' ']

/** A finger on the screen: where it went down, and whether it has already made a move. */
interface Touch {
  id: number
  x: number
  y: number
  used: boolean
}

/** A lane move waiting for the game: which way, whether it asks to dash, and whether that dash is a double tap's second press. */
interface SteerPress {
  steer: Steer
  dash: Steer
  double: boolean
}

/** Seconds on a steady clock, for spotting double taps. */
const clock = () => performance.now() / 1000

/** What the HUD shows. It changes a few times a minute, not every frame. */
interface HudState {
  health: number
  score: number
  upgrades: UpgradeKind[]
  /** Whole seconds the buddy has left; 0 for no buddy. */
  buddy: number
  stage: number
  /** Whether the stage word is showing: the first moments of each stage. */
  burst: boolean
  /** The dash's recharge, 0 to 1 in tenths. */
  dash: number
}

/** Seconds the "STAGE n!" burst shows as a stage begins. */
const BURST_TIME = 1.5

const FRESH_HUD: HudState = { health: CONFIG.health.max, score: 0, upgrades: [], buddy: 0, stage: 1, burst: true, dash: 1 }

function sameList(a: UpgradeKind[], b: UpgradeKind[]): boolean {
  return a.length === b.length && a.every((u, i) => u === b[i])
}

/** Appliance Defiance: hold the road against the appliances, stage after stage. */
export function ApplianceDefiance(_props: PrototypeProps) {
  const frame = useWindowFrame()
  const reduced = useReducedMotion()

  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const rig = useRef<Rig | null>(null)

  // The game itself lives in refs: the loop changes it 60 times a second and React need not know.
  const game = useRef(createGame(1))
  const stepper = useRef(createStepper(CONFIG.step, CONFIG.maxStepsPerFrame))
  /** Lane moves asked for but not yet given to the game, oldest first. */
  const steers = useRef<SteerPress[]>([])
  /** The last steering key and when it went down, for a keyboard double tap. */
  const lastKey = useRef<{ key: string; at: number } | null>(null)
  /** The last tap, click or sideways swipe and when, for a touch or mouse double tap. */
  const lastTap = useRef<{ steer: Steer; at: number } | null>(null)
  /** A jump or duck asked for but not yet given to the game. */
  const moves = useRef<('jump' | 'duck')[]>([])
  /** The finger being followed for a swipe, if any. */
  const touch = useRef<Touch | null>(null)
  const events = useRef<GameEvent[]>([])
  const alpha = useRef(0)

  const [screen, setScreen] = useState<Screen>('title')
  const [failed, setFailed] = useState(false)
  const [hud, setHud] = useState<HudState>(FRESH_HUD)
  const [best, setBest] = useState(() => loadBest())
  const [newBest, setNewBest] = useState(false)
  /** Whether this run's score has been saved. The loop can run once more before the over screen shows. */
  const saved = useRef(false)
  /** When the run ended (clock seconds), so the over screen ignores a jump pressed as Sarge fell; null before then. */
  const overAt = useRef<number | null>(null)

  const draw = () => {
    rig.current?.render(game.current, events.current, alpha.current, reduced)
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

  // One frame whenever the size, the screen or reduced motion changes, so there is
  // always a picture behind the title, paused and game-over screens.
  useEffect(() => {
    rig.current?.resize(frame.width, frame.height)
    draw()
    // `draw` reads only refs and `reduced`.
  }, [frame.width, frame.height, screen, reduced, failed])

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

  useFrameLoop((dt) => {
    const g = game.current
    alpha.current = stepper.current.advance(dt, () => {
      const move = moves.current.shift()
      const press = steers.current.shift()
      step(
        g,
        { steer: press?.steer ?? 0, dash: press?.dash ?? 0, double: press?.double, jump: move === 'jump', duck: move === 'duck' },
        events.current
      )
    })
    draw()
    const p = g.player
    const buddy = Math.ceil(p.buddyTime)
    const burst = g.stageTime < BURST_TIME && !g.over
    const dash = Math.floor((1 - p.dashCooldown / CONFIG.dash.cooldown) * 10) / 10
    if (
      dash !== hud.dash ||
      p.health !== hud.health ||
      g.score !== hud.score ||
      buddy !== hud.buddy ||
      g.stage !== hud.stage ||
      burst !== hud.burst ||
      !sameList(p.upgrades, hud.upgrades)
    ) {
      setHud({ health: p.health, score: g.score, upgrades: [...p.upgrades], buddy, stage: g.stage, burst, dash })
    }
    if (g.over) {
      // Saved once, as the run ends. Blocked storage just means it is not kept.
      if (!saved.current) {
        saved.current = true
        overAt.current = clock()
        setBest(saveBest(g.score))
        setNewBest(g.score > best)
      }
      setScreen('over')
    }
  }, frame.visible && frame.focused && screen === 'playing' && !failed)

  const start = () => {
    game.current = createGame(Date.now())
    stepper.current.reset()
    steers.current.length = 0
    moves.current.length = 0
    lastKey.current = lastTap.current = null
    events.current.length = 0
    alpha.current = 0
    setHud(FRESH_HUD)
    setNewBest(false)
    saved.current = false
    overAt.current = null
    setScreen('playing')
    root.current?.focus()
  }

  const resume = () => {
    stepper.current.reset()
    alpha.current = 0
    setScreen('playing')
    root.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys count only while this window is the focused one, and never with a modifier held.
    if (failed || !frame.focused) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const confirm = CONFIRM_KEYS.includes(event.key)
    const pause = PAUSE_KEYS.includes(event.key)
    const steerKey = STEER_KEYS.includes(event.key)
    // Game keys must not scroll the window or press a focused button a second time.
    if (confirm || pause || steerKey || MOVE_KEYS.includes(event.key)) event.preventDefault()
    if (event.repeat && !steerKey) return

    if (screen === 'playing') {
      if (pause) setScreen('paused')
      else {
        const steer = steerFromKey(event)
        if (steer !== 0) {
          // Shift, or the same way twice quickly, asks to dash; without the dash it is a plain steer.
          const now = clock()
          const dash = dashFromKey(event, lastKey.current, now)
          lastKey.current = dash ? null : { key: event.key, at: now }
          // Two moves are the most the game can use: one now, one remembered.
          // Shift dashes on from the lane he is heading for; a double tap turns its first press into the dash.
          if (steers.current.length < 2) steers.current.push({ steer, dash, double: dash !== 0 && !event.shiftKey })
        }
        // Space jumps while playing; on the other screens it still presses Play or Resume.
        const move = moveFromKey(event)
        if (move && moves.current.length === 0) moves.current.push(move)
      }
    } else if (screen === 'paused') {
      if (confirm || pause) resume()
    } else if (confirm && confirmReady(overAt.current, clock())) {
      // Not in the first moments of the over screen: Space also jumps, and a late jump must not skip the score.
      start()
    }
  }

  /** A tap, click or sideways swipe. The same way twice in quick succession asks to dash. */
  const steerTowards = (steer: Steer) => {
    const now = clock()
    const dash = dashFromSteer(steer, lastTap.current, now)
    lastTap.current = dash ? null : { steer, at: now }
    // A double tap's dash turns the first tap's move into the roll, so it crosses one lane.
    if (steers.current.length < 2) steers.current.push({ steer, dash, double: dash !== 0 })
  }

  /** A click steers at once. A finger waits to see whether it is a tap (steer) or a swipe (jump, duck, steer). */
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    root.current?.focus()
    if (screen !== 'playing' || event.button !== 0) return
    const box = event.currentTarget.getBoundingClientRect()
    if (event.pointerType === 'mouse') {
      steerTowards(steerFromPoint(event.clientX - box.left, box.width))
      return
    }
    // Only the first finger counts, and it is followed even if it strays off the game.
    if (touch.current) return
    touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY, used: false }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  /** A swipe up or down jumps or ducks as soon as it is long enough, not when the finger lifts. */
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const t = touch.current
    if (!t || t.id !== event.pointerId || t.used || screen !== 'playing') return
    const move = moveFromSwipe(event.clientX - t.x, event.clientY - t.y)
    if (!move) return
    t.used = true
    if (moves.current.length === 0) moves.current.push(move)
  }

  /** A finger lifted without swiping up or down: a sideways swipe steers that way, a tap steers to its side. */
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const t = touch.current
    if (!t || t.id !== event.pointerId) return
    touch.current = null
    if (t.used || screen !== 'playing') return
    const dx = event.clientX - t.x
    const dy = event.clientY - t.y
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy)) steerTowards(dx < 0 ? -1 : 1)
    else if (Math.abs(dx) < SWIPE_MIN && Math.abs(dy) < SWIPE_MIN) {
      const box = event.currentTarget.getBoundingClientRect()
      steerTowards(steerFromPoint(t.x - box.left, box.width))
    }
  }

  const onPointerCancel = () => {
    touch.current = null
  }

  return (
    <div
      ref={root}
      className={styles.root}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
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
              health={hud.health}
              max={CONFIG.health.max}
              upgrades={hud.upgrades}
              buddyTime={hud.buddy}
              score={hud.score}
              stage={hud.stage}
              dashCharge={hud.dash}
            />
          )}
          {/* Keyed by stage so each stage's burst plays from the start. */}
          {screen !== 'title' && hud.burst && <StageBurst key={hud.stage} stage={hud.stage} />}

          {screen === 'title' && (
            <div className={styles.screen}>
              <div className={styles.panel}>
                <h1 className={styles.title}>
                  Appliance
                  <br />
                  Defiance
                </h1>
                <p className={styles.lede}>The appliances have had enough.</p>
                {best > 0 && <p className={styles.best}>Best {best}</p>}
                <button className={styles.button} onClick={start}>
                  Play
                </button>
                <p className={styles.keys}>
                  <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> to move
                  <br />
                  <kbd>↑</kbd> <kbd>W</kbd> <kbd>Space</kbd> to jump · <kbd>↓</kbd> <kbd>S</kbd> to duck
                  <br />
                  <kbd>Shift</kbd> + direction, or the same way twice, to dash (once you have it)
                  <br />
                  <kbd>P</kbd> to pause · on a touch screen, tap a side to move, tap it twice to dash, swipe up or
                  down
                </p>
              </div>
            </div>
          )}

          {screen === 'paused' && (
            <div className={styles.screen}>
              <div className={styles.panel}>
                <h2 className={styles.heading}>Paused</h2>
                <button className={styles.button} onClick={resume}>
                  Resume
                </button>
              </div>
            </div>
          )}

          {screen === 'over' && (
            <div className={styles.screen}>
              <div className={styles.panel}>
                <h2 className={styles.heading}>Toasted.</h2>
                <p className={styles.lede}>Score {hud.score}</p>
                <p className={styles.best} data-new={newBest ? 'true' : 'false'}>
                  {newBest ? 'New best!' : `Best ${best}`}
                </p>
                <button className={styles.button} onClick={() => confirmReady(overAt.current, clock()) && start()}>
                  Play again
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
