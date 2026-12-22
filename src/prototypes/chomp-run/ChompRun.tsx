import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { useReducedMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import { usePauseRequest } from '../../os/WindowManager/usePauseRequest'
import type { PrototypeProps } from '../manifest'
import { Cards } from './Cards'
import { ABIL, ABIL_KINDS, PU, TIMED, type AbilityKind, type TimedKind } from './config'
import { createChompRun, type Card, type ChompRun as Game, type HudEls, type InputKind } from './engine'
import { Glyph } from './hudParts'
import { BOX_COLOR } from './render/powerbox'
import { loadSkin, saveSkin, type SkinId } from './render/skins'
import styles from './chomp.module.css'

const MOVE_KEYS: Record<string, InputKind> = {
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
  arrowdown: 'back',
  s: 'back',
  arrowup: 'fwd',
  w: 'fwd',
}
const CAST_KEYS: Record<string, AbilityKind> = { '1': 'fireball', f: 'fireball', '2': 'seek', e: 'seek', '3': 'shell', q: 'shell' }

/** How far a finger must travel, in CSS pixels, before it is a swipe rather than a tap. */
const SWIPE = 26

interface Swipe {
  id: number
  x: number
  y: number
  done: boolean
}

/** Chomp Run: roll the orb through the maze, grab coins, find the portal door before it caves in. */
export function ChompRun(_props: PrototypeProps) {
  const frame = useWindowFrame()
  const reduced = useReducedMotion()

  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const game = useRef<Game | null>(null)
  const els = useRef({ chips: {}, chipBars: {}, abilities: {} } as HudEls)
  const swipe = useRef<Swipe | null>(null)

  const [card, setCard] = useState<Card | null>(null)
  const [failed, setFailed] = useState(false)
  const [skin, setSkin] = useState<SkinId>(loadSkin)

  // Build the game once; tear it down when the window closes.
  useEffect(() => {
    const el = host.current
    if (!el) return
    let made: Game
    try {
      made = createChompRun(el, els.current, setCard)
    } catch {
      setFailed(true)
      return
    }
    game.current = made
    return () => {
      made.dispose()
      if (game.current === made) game.current = null
    }
  }, [])

  useEffect(() => {
    game.current?.setReduced(reduced)
  }, [reduced])

  // Dress the ball, now and whenever the player picks another skin; the choice is kept on this device.
  useEffect(() => {
    game.current?.setSkin(skin)
  }, [skin, failed])
  const pickSkin = (id: SkinId) => {
    setSkin(id)
    saveSkin(id)
  }

  useEffect(() => {
    game.current?.resize(frame.width, frame.height)
  }, [frame.width, frame.height, failed])

  // Pause when the window is minimised or another window takes focus.
  useEffect(() => {
    if (!frame.visible || !frame.focused) game.current?.pause()
  }, [frame.visible, frame.focused])

  // The tablet nav bar's Pause button.
  usePauseRequest(() => game.current?.pause())

  // Take the keyboard when the window comes back into focus with no card up.
  useEffect(() => {
    if (frame.focused && !card) root.current?.focus()
  }, [frame.focused, card])

  useFrameLoop((dt) => game.current?.frame(dt), frame.visible && !failed)

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys count only while this window is the focused one, and never with a modifier held.
    const g = game.current
    if (!g || !frame.focused) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const k = event.key.toLowerCase()
    const move = MOVE_KEYS[k]
    if (move) {
      event.preventDefault()
      g.input(move)
    }
    const ability = CAST_KEYS[k]
    if (ability) g.cast(ability)
    if (k === 'p' || k === 'escape') g.pause()
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const g = game.current
    if (!g || (event.target as HTMLElement).closest('button') || g.cardOpen()) return
    if (swipe.current) return
    root.current?.focus()
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY, done: false }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const sw = swipe.current
    if (!sw || sw.done || sw.id !== event.pointerId) return
    const dx = event.clientX - sw.x
    const dy = event.clientY - sw.y
    if (Math.hypot(dx, dy) > SWIPE) {
      sw.done = true
      if (Math.abs(dx) > Math.abs(dy)) game.current?.input(dx < 0 ? 'left' : 'right')
      else game.current?.input(dy > 0 ? 'back' : 'fwd')
    }
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const sw = swipe.current
    if (!sw || sw.id !== event.pointerId) return
    swipe.current = null
    if (!sw.done) game.current?.input('fwd')
  }

  const onPointerCancel = () => {
    swipe.current = null
  }

  /** Run a card's action, then give the keyboard back to the game. */
  const act = (fn: (g: Game) => void) => () => {
    const g = game.current
    if (!g) return
    fn(g)
    root.current?.focus()
  }

  const chipRef = (k: TimedKind) => (el: HTMLDivElement | null) => {
    if (el) els.current.chips[k] = el
  }
  const barRef = (k: TimedKind) => (el: HTMLElement | null) => {
    if (el) els.current.chipBars[k] = el
  }
  const abilRef = (k: AbilityKind) => (el: HTMLButtonElement | null) => {
    if (el) els.current.abilities[k] = el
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
        <div className={styles.failed} role="status">
          <p>This game needs WebGL, which is not available here.</p>
        </div>
      ) : (
        <>
          <div ref={(el) => void (el && (els.current.vig = el))} className={styles.vig} />
          <div ref={(el) => void (el && (els.current.fade = el))} className={styles.fade} />
          <div className={styles.scan} aria-hidden="true" />
          <div className={styles.hud}>
            <div className={styles.stat}>
              <span ref={(el) => void (el && (els.current.lvl = el))} className={styles.tag}>
                Level 1
              </span>
              <div className={styles.coins}>
                <span className={styles.coinIco} />
                <span ref={(el) => void (el && (els.current.coins = el))}>0</span>
              </div>
              <div className={styles.meta}>
                <span ref={(el) => void (el && (els.current.lives = el))} className={styles.lives} />
                <span ref={(el) => void (el && (els.current.shield = el))} className={styles.gear} hidden>
                  Shield
                </span>
                <span ref={(el) => void (el && (els.current.weapon = el))} className={`${styles.gear} ${styles.weapon}`} hidden />
              </div>
            </div>
            <div className={styles.mid}>
              <div ref={(el) => void (el && (els.current.timer = el))} className={styles.timer} />
              <button className={styles.pause} type="button" onClick={() => game.current?.pause()}>
                Pause
              </button>
              <div className={styles.warn} aria-hidden="true">
                <Glyph tone="warn" />
                <div>
                  <strong>Warning</strong>
                  <small>Collapse imminent</small>
                </div>
              </div>
            </div>
            <div className={styles.miniWrap}>
              <canvas ref={(el) => void (el && (els.current.mini = el))} className={styles.mini} />
            </div>
          </div>
          <div className={styles.bottom}>
            <div className={styles.effects}>
              {TIMED.map((k) => (
                <div key={k} ref={chipRef(k)} className={styles.chip} style={{ '--c': BOX_COLOR[k] } as CSSProperties} hidden>
                  <span>{PU[k].name}</span>
                  <i>
                    <b ref={barRef(k)} />
                  </i>
                </div>
              ))}
            </div>
            <div className={styles.abilities}>
              {ABIL_KINDS.map((k, i) => (
                <button
                  key={k}
                  ref={abilRef(k)}
                  type="button"
                  className={styles.abil}
                  style={{ '--c': ABIL[k].color } as CSSProperties}
                  hidden
                  onClick={() => game.current?.cast(k)}
                >
                  <small aria-hidden="true">{i + 1}</small>
                  <span>{ABIL[k].name}</span>
                </button>
              ))}
            </div>
          </div>
          <div ref={(el) => void (el && (els.current.hint = el))} className={styles.hint} hidden>
            Swipe left or right to turn at the next junction. Swipe down to turn around.
          </div>
          <div ref={(el) => void (el && (els.current.toast = el))} className={styles.toast} />
          {card && (
            <Cards
              card={card}
              focused={frame.focused}
              onStart={act((g) => g.start())}
              onProceed={act((g) => g.proceed())}
              onResume={act((g) => g.resume())}
              onBuy={(i) => game.current?.buy(i)}
              skin={skin}
              onSkin={pickSkin}
            />
          )}
        </>
      )}
    </div>
  )
}
