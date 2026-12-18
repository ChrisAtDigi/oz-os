import {
  memo,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { LumenPage, useHeroStage } from '../../hero/LumenPage'
import { useFrameLoop } from '../../hero/useFrameLoop'
import styles from './spotlight.module.css'

const CONFIG = {
  /** Torch radius in its narrow state, as a fraction of the hero's shorter side. */
  radiusSmall: 0.17,
  /** Torch radius while it is locked in place, same unit. */
  radiusLarge: 0.42,
  /** Fraction of the radius that is fully revealed; the rest fades out to the edge. */
  solid: 0.76,
  /** How tightly the torch trails the cursor (per second). Higher = less lag. */
  follow: 16,
  /** How quickly the beam grows or shrinks when it locks or releases (per second). */
  radiusEase: 9,
  /** Where the torch waits before the cursor arrives, as fractions of the hero. */
  parkX: 0.7,
  parkY: 0.52,
  /** How far one arrow-key press moves the torch, as a fraction of the hero. */
  keyStep: 0.04,
  /** Headline size as a fraction of the hero width… */
  headlineByWidth: 0.082,
  /** …capped by this fraction of the hero height. */
  headlineByHeight: 0.19,
  /** Below this hero width the product moves under the copy. */
  compactBelow: 640,
  /** Diameter (px) the glow ring is drawn at before it is scaled to the beam. */
  ringBase: 200,
}

type Variant = 'surface' | 'blueprint'

/** "Lumen One", a made-up desk radio. One drawing, two treatments. */
function Radio({ variant }: { variant: Variant }) {
  const id = useId()
  if (variant === 'surface') {
    return (
      <svg className={styles.product} viewBox="0 0 400 320" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f07a4d" />
            <stop offset="1" stopColor="#b8442a" />
          </linearGradient>
          <pattern id={`${id}-dots`} width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="2.2" fill="#3a2a20" />
          </pattern>
          <radialGradient id={`${id}-dial`} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#4a4440" />
            <stop offset="1" stopColor="#161413" />
          </radialGradient>
        </defs>
        <ellipse cx="200" cy="292" rx="170" ry="12" fill="rgba(0,0,0,0.45)" />
        <path d="M110 62C110 6 290 6 290 62" fill="none" stroke="#e9dcc6" strokeWidth="10" strokeLinecap="round" />
        <rect x="70" y="268" width="36" height="14" rx="5" fill="#1a1716" />
        <rect x="294" y="268" width="36" height="14" rx="5" fill="#1a1716" />
        <rect x="30" y="60" width="340" height="212" rx="36" fill={`url(#${id}-body)`} />
        <rect x="30" y="60" width="340" height="212" rx="36" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
        <circle cx="140" cy="166" r="80" fill="#efe3cd" />
        <circle cx="140" cy="166" r="72" fill={`url(#${id}-dots)`} />
        <circle cx="290" cy="130" r="40" fill={`url(#${id}-dial)`} />
        <path d="M290 130 308 104" stroke="#efe3cd" strokeWidth="5" strokeLinecap="round" />
        <rect x="240" y="198" width="100" height="32" rx="8" fill="#201b18" />
        <path d="M252 214h76" stroke="#efe3cd" strokeWidth="1.5" strokeDasharray="2 6" />
        <rect x="292" y="202" width="3" height="24" fill="#ffb84a" />
      </svg>
    )
  }
  return (
    <svg className={styles.product} viewBox="0 0 400 320" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="1.5">
      <path d="M110 62C110 6 290 6 290 62" strokeLinecap="round" />
      <rect x="70" y="272" width="36" height="10" rx="4" />
      <rect x="294" y="272" width="36" height="10" rx="4" />
      <rect x="30" y="60" width="340" height="212" rx="36" />
      <rect x="42" y="72" width="316" height="188" rx="26" strokeDasharray="4 5" opacity="0.55" />
      {/* driver */}
      <circle cx="140" cy="166" r="80" />
      <circle cx="140" cy="166" r="58" />
      <circle cx="140" cy="166" r="30" />
      <circle cx="140" cy="166" r="9" fill="#fff" />
      <path d="M60 166h160M140 86v160" strokeDasharray="2 6" opacity="0.6" />
      {/* tuner board */}
      <rect x="244" y="90" width="92" height="80" rx="4" />
      <circle cx="290" cy="130" r="22" />
      <path d="M254 100h14v14M326 160h-14v-14M254 160h10M316 100h10" opacity="0.7" />
      {/* cells */}
      <rect x="238" y="196" width="50" height="38" rx="5" />
      <rect x="294" y="196" width="50" height="38" rx="5" />
      <path d="M256 215h14M263 208v14M312 215h14" />
      {/* wiring */}
      <path d="M220 166c14 0 10-34 24-36M263 196v-26M319 196v-26" opacity="0.7" />
      {/* dimension */}
      <path d="M30 300h340M30 294v12M370 294v12" opacity="0.7" />
      <g stroke="none" fill="#fff" fontSize="11" fontFamily="ui-monospace, Menlo, Consolas, monospace">
        <text x="200" y="316" textAnchor="middle">340</text>
        <text x="140" y="262" textAnchor="middle" opacity="0.85">DRIVER 76</text>
        <text x="290" y="84" textAnchor="middle" opacity="0.85">TUNER</text>
        <text x="291" y="250" textAnchor="middle" opacity="0.85">CELL ×2</text>
      </g>
    </svg>
  )
}

/** The whole hero, drawn once per treatment so the two line up exactly. */
const Scene = memo(function Scene({ variant }: { variant: Variant }) {
  const surface = variant === 'surface'
  return (
    <div className={`${styles.scene} ${surface ? styles.surface : styles.blueprint}`}>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>{surface ? 'Lumen One · desk radio' : 'Lumen One · sheet 04 · internals'}</p>
        <p className={styles.headline}>
          What you <span>{surface ? 'see' : 'get'}.</span>
        </p>
        <p className={styles.body}>
          {surface
            ? 'One dial, one speaker, one colour. The rest is nobody’s business.'
            : 'A 76 mm driver, a hand-wired tuner and two cells you can swap yourself.'}
        </p>
      </div>
      <div className={styles.stand}>
        <Radio variant={variant} />
      </div>
    </div>
  )
})

function Torch() {
  const stage = useHeroStage()
  const root = useRef<HTMLDivElement>(null)
  const reveal = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  /** Locked: the beam is pinned where it was clicked, opens wide and ignores the cursor. */
  const [locked, setLocked] = useState(false)
  const lockedRef = useRef(false)

  /** Where the torch should be, as fractions of the hero. */
  const target = useRef({ x: CONFIG.parkX, y: CONFIG.parkY })
  /** Where it is drawn now, in px; null until first drawn. */
  const drawn = useRef<{ x: number; y: number; r: number } | null>(null)

  const short = Math.min(stage.width, stage.height)
  const radius = short * (locked ? CONFIG.radiusLarge : CONFIG.radiusSmall)
  const { width, height } = stage

  const write = useCallback((x: number, y: number, r: number) => {
    const el = reveal.current
    if (el) {
      el.style.setProperty('--x', `${x.toFixed(1)}px`)
      el.style.setProperty('--y', `${y.toFixed(1)}px`)
      el.style.setProperty('--r', `${r.toFixed(1)}px`)
    }
    const g = ring.current
    if (g) {
      const half = CONFIG.ringBase / 2
      g.style.transform = `translate3d(${(x - half).toFixed(1)}px, ${(y - half).toFixed(1)}px, 0) scale(${(r / half).toFixed(3)})`
    }
  }, [])

  /** Put the torch exactly on its target, with no easing. */
  const snap = useCallback(() => {
    const next = { x: target.current.x * width, y: target.current.y * height, r: radius }
    drawn.current = next
    write(next.x, next.y, next.r)
  }, [width, height, radius, write])

  // First paint, and every change while reduced motion is on, is immediate.
  useLayoutEffect(() => {
    if (stage.reduced || !drawn.current) snap()
  }, [stage.reduced, snap])

  useFrameLoop((dt) => {
    const d = drawn.current
    if (!d) return
    const tx = target.current.x * width
    const ty = target.current.y * height
    const dx = tx - d.x
    const dy = ty - d.y
    const dr = radius - d.r
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05 && Math.abs(dr) < 0.05) return
    const move = 1 - Math.exp(-CONFIG.follow * dt)
    const grow = 1 - Math.exp(-CONFIG.radiusEase * dt)
    d.x += dx * move
    d.y += dy * move
    d.r += dr * grow
    write(d.x, d.y, d.r)
  }, stage.active && !stage.reduced)

  const aim = (fx: number, fy: number) => {
    target.current = { x: Math.min(1, Math.max(0, fx)), y: Math.min(1, Math.max(0, fy)) }
    if (stage.reduced) snap()
  }

  const pointAt = (e: { clientX: number; clientY: number }) => {
    const el = root.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    aim((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height)
  }

  const track = (e: PointerEvent<HTMLDivElement>) => {
    if (!lockedRef.current) pointAt(e)
  }

  const setLock = (next: boolean) => {
    lockedRef.current = next
    setLocked(next)
  }

  /** Click pins the beam where it is; the next click releases it to that click's position. */
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    // detail 0 means the click came from the keyboard, which onKeyDown already handles.
    if (e.detail === 0) return
    if (lockedRef.current) {
      setLock(false)
      pointAt(e)
    } else {
      setLock(true)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const { x, y } = target.current
    const s = CONFIG.keyStep
    if (e.key === 'Enter' || e.key === ' ') setLock(!lockedRef.current)
    else if (e.key === 'Escape' && lockedRef.current) setLock(false)
    else if (e.key === 'ArrowLeft') aim(x - s, y)
    else if (e.key === 'ArrowRight') aim(x + s, y)
    else if (e.key === 'ArrowUp') aim(x, y - s)
    else if (e.key === 'ArrowDown') aim(x, y + s)
    else return
    e.preventDefault()
  }

  const headline = Math.max(
    30,
    Math.min(stage.width * CONFIG.headlineByWidth, stage.height * CONFIG.headlineByHeight, 132)
  )
  const compact = stage.width < CONFIG.compactBelow
  const vars = {
    '--fs': `${headline}px`,
    '--pad': `${Math.max(22, stage.width * 0.06)}px`,
    '--prod': `${compact ? Math.min(stage.width * 0.7, stage.height * 0.42) : Math.min(stage.width * 0.4, stage.height * 0.78)}px`,
    '--solid': `${CONFIG.solid * 100}%`,
    '--ring': `${CONFIG.ringBase}px`,
  } as CSSProperties

  return (
    <div
      ref={root}
      className={`${styles.root} ${compact ? styles.compact : ''}`}
      style={vars}
      role="button"
      tabIndex={0}
      aria-pressed={locked}
      aria-label="Torch over the product. Press Enter to lock the beam in place and open it wide, Enter or Escape to release it; arrow keys move it."
      onPointerMove={track}
      onPointerDown={track}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <Scene variant="surface" />
      <div ref={reveal} className={styles.reveal} aria-hidden="true">
        <Scene variant="blueprint" />
      </div>
      <div ref={ring} className={`${styles.ring} ${locked ? styles.locked : ''}`} aria-hidden="true" />
      <span className={styles.hint}>{locked ? 'Locked · click to release' : 'Click · lock the beam'}</span>
    </div>
  )
}

export function SpotlightHero() {
  return (
    <LumenPage effect="Spotlight reveal" trigger="cursor + click" tone="dark" scrollLength={0}>
      <Torch />
    </LumenPage>
  )
}
