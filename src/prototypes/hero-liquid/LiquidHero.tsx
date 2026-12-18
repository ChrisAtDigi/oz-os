import { useCallback, useEffect, useRef, useState } from 'react'
import { LumenPage, useFrameLoop, useHeroStage } from '../../hero'
import type { PrototypeProps } from '../manifest'
import { createRipple, type Ripple } from './ripple'
import { HEADLINE, PALETTE, SUBLINE, paintScene } from './scene'
import styles from './liquid.module.css'

const CONFIG = {
  /** Largest displacement, as a fraction of hero height, at full scroll speed. */
  maxAmplitude: 0.022,
  /** Scroll speed (share of the scroll track per second) that counts as full strength is 1 / this. */
  velocityGain: 1.5,
  /** Extra strength by the end of the scroll, on top of 1 at the start. */
  progressBoost: 0.45,
  /** Seconds for the ripple to build once scrolling starts. */
  attack: 0.1,
  /** Seconds for the ripple to die away once scrolling stops (time to fall to about a third). */
  release: 0.75,
  /** Milliseconds without a scroll event before scrolling counts as stopped. */
  scrollIdleMs: 90,
  /** Full waves down the height of the hero. */
  waves: 3.2,
  /** Full waves across one hero-height of width. */
  crossWaves: 2.1,
  /** How fast the waves travel by themselves, in radians per second. */
  speed: 2.4,
  /** How far scrolling pushes the waves along, in radians over the whole scroll. */
  phaseTravel: 16,
  /** Seconds for that push to catch up with the scroll position. */
  phaseSmoothing: 0.18,
  /** Extra bend of red and blue against green, as a fraction of the displacement. */
  chroma: 0.22,
  /** Brightness of glints on the crests, per unit of displacement. */
  shine: 5,
  /** Strength (0 to 1) below which the surface counts as calm and the loop stops. */
  restThreshold: 0.004,
  /** Highest device pixel ratio rendered; above this the gain is not worth the cost. */
  maxDpr: 2,
}

type Status = 'pending' | 'ready' | 'failed'

function LiquidField() {
  const { width, height, active, reduced, progress } = useHeroStage()
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<HTMLCanvasElement | null>(null)
  const ripple = useRef<Ripple | null>(null)
  const state = useRef({ energy: 0, target: 0, time: 0, phase: 0, lastScroll: 0, lastProgress: 0 })
  const [status, setStatus] = useState<Status>('pending')
  /** Bumped when a lost WebGL context comes back, to build everything again. */
  const [generation, setGeneration] = useState(0)
  const [running, setRunning] = useState(false)

  const render = useCallback(() => {
    const s = state.current
    const strength = s.energy * (1 + CONFIG.progressBoost * progress.get())
    ripple.current?.draw(CONFIG.maxAmplitude * strength, s.time, s.phase)
  }, [progress])

  // WebGL context and shader. Falls back to plain HTML if either is missing,
  // and while the context is lost.
  useEffect(() => {
    const el = canvas.current
    if (!el) return

    const onLost = (e: Event) => {
      e.preventDefault()
      ripple.current = null
      setRunning(false)
      setStatus('failed')
    }
    const onRestored = () => setGeneration((g) => g + 1)
    el.addEventListener('webglcontextlost', onLost)
    el.addEventListener('webglcontextrestored', onRestored)

    const made = createRipple(el, CONFIG)
    ripple.current = made
    setStatus(made ? 'ready' : 'failed')

    return () => {
      el.removeEventListener('webglcontextlost', onLost)
      el.removeEventListener('webglcontextrestored', onRestored)
      made?.destroy()
      ripple.current = null
    }
  }, [generation])

  // Size the canvas, repaint the picture, hand it to the shader, draw a frame.
  useEffect(() => {
    const el = canvas.current
    const gl = ripple.current
    if (!el || !gl || status !== 'ready') return

    const longest = Math.max(1, width, height)
    const dpr = Math.min(CONFIG.maxDpr, window.devicePixelRatio || 1, Math.min(4096, gl.maxTextureSize) / longest)
    const w = Math.max(1, Math.round(width * dpr))
    const h = Math.max(1, Math.round(height * dpr))
    el.width = w
    el.height = h

    const source = scene.current ?? document.createElement('canvas')
    scene.current = source
    source.width = w
    source.height = h
    const ctx = source.getContext('2d')
    if (!ctx) {
      setStatus('failed')
      return
    }
    paintScene(ctx, w, h, dpr)
    gl.upload(source)

    if (reduced) {
      // One still frame: the picture exactly as painted.
      const s = state.current
      s.energy = 0
      s.target = 0
      setRunning(false)
    }
    render()
  }, [status, generation, width, height, reduced, render])

  // Scrolling stirs the surface: the faster the scroll, the stronger the ripple.
  useEffect(() => {
    if (reduced || status !== 'ready') return
    state.current.lastProgress = progress.get()
    return progress.on('change', (p) => {
      const s = state.current
      const now = performance.now()
      const seconds = Math.min(100, Math.max(8, now - s.lastScroll)) / 1000
      const velocity = Math.abs(p - s.lastProgress) / seconds
      s.target = Math.min(1, velocity * CONFIG.velocityGain)
      s.lastProgress = p
      s.lastScroll = now
      setRunning(true)
    })
  }, [progress, reduced, status])

  // Runs only while the surface is moving; stops itself once it is calm.
  useFrameLoop((dt) => {
    const s = state.current
    if (performance.now() - s.lastScroll > CONFIG.scrollIdleMs) s.target = 0

    const tau = s.target > s.energy ? CONFIG.attack : CONFIG.release
    s.energy += (s.target - s.energy) * (1 - Math.exp(-dt / tau))
    s.time += dt
    s.phase += (progress.get() * CONFIG.phaseTravel - s.phase) * (1 - Math.exp(-dt / CONFIG.phaseSmoothing))

    if (s.target === 0 && s.energy < CONFIG.restThreshold) {
      s.energy = 0
      render()
      setRunning(false)
      return
    }
    render()
  }, active && !reduced && running && status === 'ready')

  const fallback = status === 'failed'

  return (
    <div className={styles.field}>
      <canvas
        ref={canvas}
        className={styles.canvas}
        style={{ visibility: status === 'ready' ? 'visible' : 'hidden' }}
        aria-hidden="true"
      />
      {/* Always in the page for screen readers; shown only when WebGL is not. */}
      <div className={fallback ? styles.fallback : styles.srOnly}>
        <h1 style={{ color: PALETTE.text }}>{HEADLINE}</h1>
        <p>{SUBLINE}</p>
      </div>
    </div>
  )
}

export function LiquidHero(_props: PrototypeProps) {
  return (
    <LumenPage effect="Liquid distortion" trigger="on scroll" tone="dark" scrollLength={2} background={PALETTE.deep}>
      <LiquidField />
    </LumenPage>
  )
}
