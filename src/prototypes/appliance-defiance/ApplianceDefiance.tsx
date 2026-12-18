import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createStepper } from '../../game/fixedStep'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useReducedMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import type { PrototypeProps } from '../manifest'
import { CONFIG } from './config'
import { steerFromKey, steerFromPoint } from './input'
import { createRig, type Rig } from './render/scene'
import { createGame, step } from './sim/game'
import type { GameEvent, Steer } from './sim/types'
import styles from './appliance.module.css'

type Screen = 'title' | 'playing' | 'paused' | 'over'

const CONFIRM_KEYS = ['Enter', ' ']
const PAUSE_KEYS = ['p', 'P', 'Escape']

/** What the HUD shows. It changes a few times a minute, not every frame. */
interface Hud {
  hearts: number
  score: number
  /** Rapid-fire steps held. */
  fire: number
  /** Darts per volley. */
  darts: number
  /** Whole seconds the buddy has left; 0 for no buddy. */
  buddy: number
}

const FRESH_HUD: Hud = { hearts: CONFIG.hearts, score: 0, fire: 0, darts: 1, buddy: 0 }

/** Appliance Defiance: hold the garden path against the toasters. */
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
  const steers = useRef<Steer[]>([])
  const events = useRef<GameEvent[]>([])
  const alpha = useRef(0)

  const [screen, setScreen] = useState<Screen>('title')
  const [failed, setFailed] = useState(false)
  const [hud, setHud] = useState<Hud>(FRESH_HUD)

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

  // Take the keyboard when the window opens or comes back into focus.
  useEffect(() => {
    if (frame.focused) root.current?.focus()
  }, [frame.focused])

  useFrameLoop((dt) => {
    const g = game.current
    alpha.current = stepper.current.advance(dt, () => {
      step(g, { steer: steers.current.shift() ?? 0 }, events.current)
    })
    draw()
    const p = g.player
    const buddy = Math.ceil(p.buddyTime)
    if (
      p.hearts !== hud.hearts ||
      g.score !== hud.score ||
      p.fireLevel !== hud.fire ||
      p.dartCount !== hud.darts ||
      buddy !== hud.buddy
    ) {
      setHud({ hearts: p.hearts, score: g.score, fire: p.fireLevel, darts: p.dartCount, buddy })
    }
    if (g.over) setScreen('over')
  }, frame.visible && frame.focused && screen === 'playing' && !failed)

  const start = () => {
    game.current = createGame(Date.now())
    stepper.current.reset()
    steers.current.length = 0
    events.current.length = 0
    alpha.current = 0
    setHud(FRESH_HUD)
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
    const steerKey = ['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(event.key)
    // Game keys must not scroll the window or press a focused button a second time.
    if (confirm || pause || steerKey) event.preventDefault()
    if (event.repeat && !steerKey) return

    if (screen === 'playing') {
      if (pause) setScreen('paused')
      else {
        const steer = steerFromKey(event)
        // Two moves are the most the game can use: one now, one remembered.
        if (steer !== 0 && steers.current.length < 2) steers.current.push(steer)
      }
    } else if (screen === 'paused') {
      if (confirm || pause) resume()
    } else if (confirm) {
      start()
    }
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    root.current?.focus()
    if (screen !== 'playing' || event.button !== 0) return
    const box = event.currentTarget.getBoundingClientRect()
    if (steers.current.length < 2) steers.current.push(steerFromPoint(event.clientX - box.left, box.width))
  }

  return (
    <div ref={root} className={styles.root} tabIndex={0} onKeyDown={onKeyDown} onPointerDown={onPointerDown}>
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
            <div className={styles.hud}>
              <span className={styles.hearts} aria-label={`${hud.hearts} of ${CONFIG.hearts} hearts`}>
                {Array.from({ length: CONFIG.hearts }, (_, i) => (
                  <span key={i} data-full={i < hud.hearts ? 'true' : 'false'}>
                    ♥
                  </span>
                ))}
              </span>
              <span className={styles.score}>{hud.score}</span>
              <span className={styles.upgrades}>
                {hud.fire > 0 && (
                  <span className={styles.chip} data-kind="rapid">
                    Rapid fire {hud.fire}/{CONFIG.rapidFireMax}
                  </span>
                )}
                {hud.darts > 1 && (
                  <span className={styles.chip} data-kind="double">
                    Darts ×{hud.darts}
                  </span>
                )}
                {hud.buddy > 0 && (
                  <span className={styles.chip} data-kind="buddy">
                    Buddy {hud.buddy}s
                  </span>
                )}
              </span>
            </div>
          )}

          {screen === 'title' && (
            <div className={styles.screen}>
              <div className={styles.panel}>
                <h1 className={styles.title}>
                  Appliance
                  <br />
                  Defiance
                </h1>
                <p className={styles.lede}>The appliances have had enough.</p>
                <button className={styles.button} onClick={start}>
                  Play
                </button>
                <p className={styles.keys}>
                  <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> to move · <kbd>P</kbd> to pause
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
                <button className={styles.button} onClick={start}>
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
