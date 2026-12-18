import { useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { LumenPage, useHeroStage } from '../../hero/LumenPage'
import { useFrameLoop } from '../../hero/useFrameLoop'
import styles from './magneticType.module.css'

const CONFIG = {
  /** The headline, one entry per line. */
  lines: ['Type that', 'reacts.'],
  /** Letters closer to the cursor than this are pushed. In em of the headline size. */
  radius: 1.15,
  /** How far a letter directly under the cursor is pushed. In em of the headline size. */
  maxPush: 0.5,
  /** Spring stiffness pulling each letter to where it should be. Higher = snappier. */
  stiffness: 190,
  /** Spring damping. Lower = more wobble on the way back. */
  damping: 13,
  /** Degrees a letter leans when pushed sideways by the full maxPush. */
  maxTilt: 16,
  /** Below this offset (px) and speed, a letter is treated as back at rest. */
  restEpsilon: 0.05,
  /** Headline size as a fraction of the hero width… */
  sizeByWidth: 0.15,
  /** …capped by this fraction of the hero height. */
  sizeByHeight: 0.28,
}

interface Letter {
  el: HTMLElement
  /** Resting centre, in px from the hero's top-left corner. */
  rx: number
  ry: number
  /** Current offset from rest and its velocity. */
  x: number
  y: number
  vx: number
  vy: number
  atRest: boolean
}

function Headline() {
  const stage = useHeroStage()
  const root = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const letters = useRef<Letter[]>([])
  /** Cursor in px from the hero's top-left corner, or null when it is outside. */
  const pointer = useRef<{ x: number; y: number } | null>(null)

  const fontSize = Math.max(
    34,
    Math.min(stage.width * CONFIG.sizeByWidth, stage.height * CONFIG.sizeByHeight, 240)
  )
  const radius = CONFIG.radius * fontSize
  const maxPush = CONFIG.maxPush * fontSize

  // Record where every letter rests. Run again whenever the layout can change.
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const origin = el.getBoundingClientRect()
    const previous = new Map(letters.current.map((l) => [l.el, l]))
    const next: Letter[] = []
    el.querySelectorAll<HTMLElement>('[data-letter]').forEach((node) => {
      const old = previous.get(node)
      const x = old ? old.x : 0
      const y = old ? old.y : 0
      const rect = node.getBoundingClientRect()
      next.push({
        el: node,
        // The transform turns about the letter's centre, so the centre of its
        // box minus the offset we applied is where it rests.
        rx: rect.left + rect.width / 2 - origin.left - x,
        ry: rect.top + rect.height / 2 - origin.top - y,
        x,
        y,
        vx: old ? old.vx : 0,
        vy: old ? old.vy : 0,
        atRest: old ? old.atRest : true,
      })
    })
    letters.current = next
  }, [stage.width, stage.height, fontSize])

  // Reduced motion: the loop is off, so put everything back and leave it there.
  useEffect(() => {
    if (!stage.reduced) return
    for (const l of letters.current) {
      l.x = l.y = l.vx = l.vy = 0
      l.atRest = true
      l.el.style.transform = ''
    }
  }, [stage.reduced])

  useFrameLoop((dt) => {
    const p = pointer.current
    const eps = CONFIG.restEpsilon
    for (const l of letters.current) {
      let tx = 0
      let ty = 0
      if (p) {
        const dx = l.rx - p.x
        const dy = l.ry - p.y
        const dist = Math.hypot(dx, dy)
        if (dist < radius) {
          const closeness = 1 - dist / radius
          const push = closeness * closeness * maxPush
          if (dist > 0.001) {
            tx = (dx / dist) * push
            ty = (dy / dist) * push
          } else {
            ty = -push
          }
        }
      }
      if (tx === 0 && ty === 0 && l.atRest) continue

      l.vx += (CONFIG.stiffness * (tx - l.x) - CONFIG.damping * l.vx) * dt
      l.vy += (CONFIG.stiffness * (ty - l.y) - CONFIG.damping * l.vy) * dt
      l.x += l.vx * dt
      l.y += l.vy * dt

      const settled =
        tx === 0 &&
        ty === 0 &&
        Math.abs(l.x) < eps &&
        Math.abs(l.y) < eps &&
        Math.abs(l.vx) < eps * 20 &&
        Math.abs(l.vy) < eps * 20
      if (settled) {
        l.x = l.y = l.vx = l.vy = 0
        l.atRest = true
        l.el.style.transform = ''
      } else {
        l.atRest = false
        const tilt = (l.x / maxPush) * CONFIG.maxTilt
        l.el.style.transform = `translate3d(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`
      }
    }
  }, stage.active && !stage.reduced)

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const el = root.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    pointer.current = { x, y }
    const r = ring.current
    if (r) {
      r.style.transform = `translate3d(${x - radius}px, ${y - radius}px, 0)`
      r.style.opacity = '1'
    }
  }

  const release = () => {
    pointer.current = null
    if (ring.current) ring.current.style.opacity = '0'
  }

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    // A lifted finger has no hover position; a mouse stays where it is.
    if (e.pointerType !== 'mouse') release()
  }

  const vars = { '--fs': `${fontSize}px` } as CSSProperties
  const text = CONFIG.lines.join(' ')

  return (
    <div
      ref={root}
      className={`${styles.root} ${stage.reduced ? styles.reduced : ''}`}
      style={vars}
      onPointerMove={track}
      onPointerDown={track}
      onPointerUp={onPointerUp}
      onPointerLeave={release}
      onPointerCancel={release}
    >
      <p className={styles.eyebrow}>Lumen Type Lab · No. 06</p>
      <h1 className={styles.headline} aria-label={text}>
        {CONFIG.lines.map((line, li) => (
          <span key={li} className={styles.line} aria-hidden="true">
            {line.split(' ').map((word, wi) => (
              <span key={wi} className={styles.word}>
                {word.split('').map((ch, ci) => (
                  <span
                    key={ci}
                    data-letter=""
                    className={`${styles.letter} ${ch === '.' ? styles.stop : ''}`}
                  >
                    {ch}
                  </span>
                ))}
              </span>
            ))}
          </span>
        ))}
      </h1>
      <p className={styles.note}>
        {stage.reduced
          ? 'Reduced motion is on, so the letters stay put.'
          : 'Run the cursor through the headline.'}
      </p>
      <div
        ref={ring}
        className={styles.ring}
        style={{ width: radius * 2, height: radius * 2 }}
        aria-hidden="true"
      />
    </div>
  )
}

export function MagneticTypeHero() {
  return (
    <LumenPage effect="Magnetic type" trigger="cursor" tone="light" scrollLength={0}>
      <Headline />
    </LumenPage>
  )
}
