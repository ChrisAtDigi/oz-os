import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { LumenPage, useHeroStage } from '../../hero/LumenPage'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { LAYERS } from './layers'
import { createRig, type Rig } from './scene'
import styles from './exploded.module.css'

const CONFIG = {
  /** Extra window-heights of scrolling the hero stays pinned for. */
  scrollLength: 2.5,
  /** Distance between neighbouring layers when fully apart, in scene units (the phone is 1.5 tall). */
  layerGap: 0.46,
  /** Forward tilt of the phone, radians. */
  tiltX: 0.2,
  /** Sideways turn of the phone at mid-scroll, radians. This is the three-quarter view. */
  tiltY: -0.6,
  /** Extra turn added across the whole scroll, radians. */
  spin: -0.3,
  /** Camera field of view, degrees. */
  fov: 30,
  /** Scroll progress (0–1) at which the layers start to separate. */
  explodeStart: 0.05,
  /** Scroll progress (0–1) at which the layers are fully apart. */
  explodeEnd: 0.8,
  /** How far apart (0–1) the layers must be before the first label appears. */
  labelAt: 0.5,
  /** Extra separation (0–1) each later label waits for, front to back. */
  labelStagger: 0.06,
  /** How quickly the drawn position catches up with the scroll position, per second. */
  smoothing: 10,
  /** The catch-up loop stops once the two are this close. */
  settleEpsilon: 0.0005,
  /** Leader line lengths in pixels; neighbours on the same side alternate so text does not collide. */
  leaderShort: 28,
  leaderLong: 58,
  /** On wide heroes the phone sits this fraction of the width right of centre. */
  wideShift: 0.17,
  /** On narrow heroes the phone sits this fraction of the height below centre. */
  narrowDrop: 0.1,
  /** Upper limit on device pixel ratio. */
  maxPixelRatio: 2,
}

const BACKGROUND =
  'radial-gradient(110% 90% at 68% 46%, #1d2233 0%, #10121a 46%, #08090c 100%)'

/** Scroll progress to separation, eased at both ends. */
function explodeAmount(progress: number): number {
  const t = Math.min(1, Math.max(0, (progress - CONFIG.explodeStart) / (CONFIG.explodeEnd - CONFIG.explodeStart)))
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function leaderLength(index: number): number {
  return Math.floor(index / 2) % 2 === 1 ? CONFIG.leaderLong : CONFIG.leaderShort
}

function ExplodedHero() {
  const stage = useHeroStage()
  const host = useRef<HTMLDivElement>(null)
  const rig = useRef<Rig | null>(null)
  const labels = useRef<(HTMLDivElement | null)[]>([])
  /** The progress value currently drawn; trails the scroll position slightly. */
  const shown = useRef(0)
  const [failed, setFailed] = useState(false)
  const [settling, setSettling] = useState(false)

  const narrow = stage.width < 720 || stage.width / stage.height < 1.15

  /** Draw one frame at the current `shown` progress and move the labels onto it. */
  const draw = () => {
    const r = rig.current
    if (!r) return
    const amount = explodeAmount(shown.current)
    r.render(amount, shown.current)
    for (let i = 0; i < LAYERS.length; i++) {
      const el = labels.current[i]
      if (!el) continue
      const anchor = r.anchors[i]
      el.style.transform = `translate3d(${anchor.x.toFixed(1)}px, ${anchor.y.toFixed(1)}px, 0)`
      const on = amount >= CONFIG.labelAt + i * CONFIG.labelStagger ? 'true' : 'false'
      if (el.dataset.on !== on) el.dataset.on = on
    }
  }

  // Build the scene once; tear everything down on unmount.
  useEffect(() => {
    const el = host.current
    if (!el) return
    let made: Rig
    try {
      made = createRig(el, CONFIG)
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

  // One frame whenever the size changes, the window comes back, or reduced motion flips.
  useEffect(() => {
    const r = rig.current
    if (!r) return
    r.resize(stage.width, stage.height, narrow)
    shown.current = stage.reduced ? 1 : stage.progress.get()
    draw()
    // `draw` reads only refs, so it is safe to leave out of the dependencies.
  }, [stage.width, stage.height, narrow, stage.reduced, stage.active, stage.progress, failed])

  // Scrolling wakes the catch-up loop; it goes back to sleep once it has caught up.
  useEffect(() => {
    if (stage.reduced) {
      setSettling(false)
      return
    }
    return stage.progress.on('change', () => setSettling(true))
  }, [stage.progress, stage.reduced])

  useFrameLoop((dt) => {
    const target = stage.progress.get()
    let next = shown.current + (target - shown.current) * (1 - Math.exp(-dt * CONFIG.smoothing))
    if (Math.abs(target - next) < CONFIG.settleEpsilon) {
      next = target
      setSettling(false)
    }
    shown.current = next
    draw()
  }, stage.active && !stage.reduced && settling && !failed)

  const headlineSize = Math.max(30, Math.min(84, stage.width * (narrow ? 0.09 : 0.056)))

  return (
    <div className={styles.root} data-narrow={narrow ? 'true' : 'false'}>
      <div ref={host} className={styles.canvas} aria-hidden="true" />

      <div className={styles.copy}>
        <p className={styles.eyebrow}>Lumen One · concept handset</p>
        <h1 className={styles.headline} style={{ fontSize: headlineSize }}>
          Built in <em>layers</em>
        </h1>
        <p className={styles.lede}>
          Six parts, each with one job.{stage.reduced || failed ? '' : ' Scroll to take it apart.'}
        </p>
      </div>

      {failed ? (
        <div className={styles.fallback} role="status">
          <p>This effect needs WebGL, which is not available here.</p>
          <ol>
            {LAYERS.map((layer) => (
              <li key={layer.id}>{layer.name}</li>
            ))}
          </ol>
        </div>
      ) : (
        <div className={styles.labels}>
          {LAYERS.map((layer, i) => (
            <div
              key={layer.id}
              ref={(el) => {
                labels.current[i] = el
              }}
              className={styles.label}
              data-side={i % 2 === 0 ? 'top' : 'bottom'}
              data-on="false"
              style={{ '--len': `${leaderLength(i)}px` } as CSSProperties}
            >
              <span className={styles.dot} />
              <span className={styles.line} />
              <span className={styles.text}>
                <span className={styles.name}>
                  <i>{String(i + 1).padStart(2, '0')}</i>
                  {layer.name}
                </span>
                <span className={styles.detail}>{layer.detail}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** 5.1 Exploded view: a phone that separates into six labelled layers as you scroll. */
export function ExplodedView() {
  return (
    <LumenPage
      effect="Exploded view"
      trigger="on scroll"
      tone="dark"
      scrollLength={CONFIG.scrollLength}
      background={BACKGROUND}
    >
      <ExplodedHero />
    </LumenPage>
  )
}
