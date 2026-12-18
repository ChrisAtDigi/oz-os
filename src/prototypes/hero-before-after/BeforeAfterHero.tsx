import {
  memo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { LumenPage, useHeroStage } from '../../hero/LumenPage'
import styles from './beforeAfter.module.css'

const CONFIG = {
  /** Where the divider starts, as a fraction of the hero width. */
  start: 0.5,
  /** Closest the divider may get to either edge, so the handle stays reachable. */
  edge: 0.04,
  /** How far one arrow-key press moves the divider. */
  keyStep: 0.02,
  /** How far Shift+arrow or Page Up/Down moves it. */
  keyStepLarge: 0.1,
  /** Headline size as a fraction of the hero width… */
  headlineByWidth: 0.074,
  /** …capped by this fraction of the hero height. */
  headlineByHeight: 0.17,
  /** Below this hero width the artwork moves behind the copy. */
  compactBelow: 640,
}

function clampPos(value: number): number {
  return Math.min(1 - CONFIG.edge, Math.max(CONFIG.edge, value))
}

function Copy({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <div className={styles.copy}>
      <p className={styles.eyebrow}>Lumen — web &amp; identity studio</p>
      <p className={styles.headline}>
        Websites worth <em>slowing down</em> for.
      </p>
      <p className={styles.body}>
        Four people at one long table, designing sites and identities for people who make things
        carefully.
      </p>
      <p className={styles.actions}>
        <span className={styles.primary}>{primary}</span>
        <span className={styles.secondary}>{secondary}</span>
      </p>
    </div>
  )
}

/** Design A: warm paper, Georgia, an arch and a sun. */
const LightHero = memo(function LightHero() {
  return (
    <div className={`${styles.layer} ${styles.light}`}>
      <span className={`${styles.tag} ${styles.tagLeft}`}>A · Light serif</span>
      <Copy primary="See the work" secondary="Start a project" />
      <div className={styles.art}>
        <div className={styles.arch}>
          <span className={styles.sun} />
          <span className={styles.horizon} />
        </div>
      </div>
      <span className={styles.meta}>Est. 2019 · Six projects a year</span>
    </div>
  )
})

/** Design B: near-black, heavy sans, a glowing gradient orb. */
const DarkHero = memo(function DarkHero() {
  return (
    <div className={`${styles.layer} ${styles.dark}`} aria-hidden="true">
      <span className={`${styles.tag} ${styles.tagRight}`}>B · Dark orb</span>
      <Copy primary="See the work" secondary="Start a project" />
      <div className={styles.art}>
        <div className={styles.orbWrap}>
          <span className={styles.orbGlow} />
          <span className={styles.orb} />
          <span className={styles.orbRing} />
        </div>
      </div>
      <span className={styles.meta}>Est. 2019 · Six projects a year</span>
    </div>
  )
})

function Stage() {
  const stage = useHeroStage()
  const root = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState(CONFIG.start)
  const [dragging, setDragging] = useState(false)

  const moveTo = (clientX: number) => {
    const el = root.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    setPos(clampPos((clientX - rect.left) / rect.width))
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    moveTo(e.clientX)
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging) moveTo(e.clientX)
  }

  const endDrag = () => setDragging(false)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? CONFIG.keyStepLarge : CONFIG.keyStep
    let next: number | null = null
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = pos - step
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = pos + step
    else if (e.key === 'PageDown') next = pos - CONFIG.keyStepLarge
    else if (e.key === 'PageUp') next = pos + CONFIG.keyStepLarge
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = 1
    if (next === null) return
    e.preventDefault()
    setPos(clampPos(next))
  }

  const headline = Math.max(
    30,
    Math.min(stage.width * CONFIG.headlineByWidth, stage.height * CONFIG.headlineByHeight, 124)
  )
  const percent = Math.round(pos * 100)
  const vars = {
    '--pos': pos,
    '--w': `${stage.width}px`,
    '--fs': `${headline}px`,
    '--pad': `${Math.max(22, stage.width * 0.06)}px`,
    '--art': `${Math.min(stage.width * 0.32, stage.height * 0.6)}px`,
  } as CSSProperties

  const classes = [
    styles.root,
    dragging ? styles.dragging : '',
    stage.reduced ? styles.reduced : '',
    stage.width < CONFIG.compactBelow ? styles.compact : '',
  ].join(' ')

  return (
    <div
      ref={root}
      className={classes}
      style={vars}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <LightHero />
      <DarkHero />
      <div className={styles.divider}>
        <span className={styles.line} />
        <div
          className={styles.handle}
          role="slider"
          tabIndex={0}
          aria-label="Divider between the light and the dark hero design"
          aria-orientation="horizontal"
          aria-valuemin={Math.round(CONFIG.edge * 100)}
          aria-valuemax={Math.round((1 - CONFIG.edge) * 100)}
          aria-valuenow={percent}
          aria-valuetext={`${percent}% light design, ${100 - percent}% dark design`}
          onKeyDown={onKeyDown}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9 6 4 12l5 6M15 6l5 6-5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  )
}

export function BeforeAfterHero() {
  return (
    <LumenPage effect="Before / after" trigger="drag" tone="light" scrollLength={0}>
      <Stage />
    </LumenPage>
  )
}
