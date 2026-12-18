import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createStepper } from '../../game/fixedStep'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useReducedMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import type { PrototypeProps } from '../manifest'
import { loadBest, saveBest } from './best'
import { CONFIG } from './config'
import { Hud, StageBurst } from './Hud'
import { steerFromKey, steerFromPoint } from './input'
import { createRig, type Rig } from './render/scene'
import { createGame, step } from './sim/game'
import type { GameEvent, Steer, UpgradeKind } from './sim/types'
import styles from './appliance.module.css'

type Screen = 'title' | 'playing' | 'paused' | 'over'

const CONFIRM_KEYS = ['Enter', ' ']
const PAUSE_KEYS = ['p', 'P', 'Escape']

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
}

/** Seconds the "STAGE n!" burst shows as a stage begins. */
const BURST_TIME = 1.5

const FRESH_HUD: HudState = { health: CONFIG.health.max, score: 0, upgrades: [], buddy: 0, stage: 1, burst: true }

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
  const steers = useRef<Steer[]>([])
  const events = useRef<GameEvent[]>([])
  const alpha = useRef(0)

  const [screen, setScreen] = useState<Screen>('title')
  const [failed, setFailed] = useState(false)
  const [hud, setHud] = useState<HudState>(FRESH_HUD)
  const [best, setBest] = useState(() => loadBest())
  const [newBest, setNewBest] = useState(false)
  /** Whether this run's score has been saved. The loop can run once more before the over screen shows. */
  const saved = useRef(false)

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
    const burst = g.stageTime < BURST_TIME && !g.over
    if (
      p.health !== hud.health ||
      g.score !== hud.score ||
      buddy !== hud.buddy ||
      g.stage !== hud.stage ||
      burst !== hud.burst ||
      !sameList(p.upgrades, hud.upgrades)
    ) {
      setHud({ health: p.health, score: g.score, upgrades: [...p.upgrades], buddy, stage: g.stage, burst })
    }
    if (g.over) {
      // Saved once, as the run ends. Blocked storage just means it is not kept.
      if (!saved.current) {
        saved.current = true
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
    events.current.length = 0
    alpha.current = 0
    setHud(FRESH_HUD)
    setNewBest(false)
    saved.current = false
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
            <Hud
              health={hud.health}
              max={CONFIG.health.max}
              upgrades={hud.upgrades}
              buddyTime={hud.buddy}
              score={hud.score}
              stage={hud.stage}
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
                <p className={styles.best} data-new={newBest ? 'true' : 'false'}>
                  {newBest ? 'New best!' : `Best ${best}`}
                </p>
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
