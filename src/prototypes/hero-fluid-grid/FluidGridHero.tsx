import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { LumenPage, useHeroStage } from '../../hero'
import { useFrameLoop } from '../../hero/useFrameLoop'
import type { PrototypeProps } from '../manifest'
import { FluidGrid, type FluidSettings, type GridLook } from './fluid'
import styles from './fluid.module.css'

/** The solver. Changing these restarts the simulation. */
const SOLVER: FluidSettings = {
  simCell: 7,
  velocityDissipation: 0.35,
  dyeDissipation: 0.6,
  pressureDecay: 0.8,
  pressureIterations: 20,
  curl: 24,
}

const CONFIG = {
  /** Grid cell size, in CSS px, is the hero width divided by this… */
  cellsAcross: 120,
  /** …kept within these limits. */
  minCell: 10,
  maxCell: 18,
  /** Outline thickness, CSS px. */
  line: 1.25,
  /** Dye → size and brightness. Higher fills the grid sooner. */
  gain: 3.2,
  /** Dye level (after gain) below which a cell stays at rest. Higher gives darker gaps. */
  floor: 0.22,
  /** Curve on the level: below 1 brightens the middle of the range. */
  lift: 0.6,
  /** Colour strength; above 1 keeps mixed colours from going grey. */
  saturation: 1.45,
  /** Number of size steps a cell can take (0 = smooth). */
  steps: 6,
  /** Above this level a cell draws an outline instead of a solid dot. */
  outlineFrom: 0.42,
  /** Share of cells that draw circles instead of squares. */
  circleShare: 0.12,
  /** Brightness of the faint dot every empty cell shows. */
  base: 0.11,
  /** Smallest and largest shape, as a fraction of the cell. */
  minSize: 0.16,
  maxSize: 0.84,

  /** Push from the cursor: pointer travel (in texels) × this = texels per second. */
  force: 20,
  /** Colour dropped per pointer move. */
  dye: 1.1,
  /** Size of the cursor's splat, as a squared fraction of the hero height. */
  radius: 0.0011,
  /** A click drops this much more colour, over this much more area. */
  burstDye: 3,
  burstRadius: 3.5,
  /** Seconds the cursor colour takes to move to the next palette colour. */
  colourCycle: 2.4,

  /** Drifting sources that keep the fluid alive with nobody hovering. */
  emitters: 3,
  /** How fast they drift along their paths. */
  emitterSpeed: 0.11,
  /** Colour and push each one adds per second. */
  emitterDye: 1.4,
  emitterPush: 70,
  emitterRadius: 0.0015,
  /** While the cursor is over the hero, the sources fall to this share. */
  emitterWhileHovered: 0.8,

  /** Frames simulated to make the still frame shown under reduced motion. */
  stillFrames: 90,
  /** Colour and size of the plumes seeded for that still frame. */
  stillDye: 0.9,
  stillRadius: 0.003,
  maxDpr: 2,
}

/** Magenta, violet, blue, cyan, lime, amber: the video's colours, roughly. */
const PALETTE: [number, number, number][] = [
  [1.0, 0.16, 0.78],
  [0.56, 0.24, 1.0],
  [0.2, 0.36, 1.0],
  [0.12, 0.86, 0.95],
  [0.62, 0.95, 0.2],
  [1.0, 0.62, 0.16],
]

/** Plumes seeded for the reduced-motion still, right of the headline: x, y (0–1, y up), palette position. */
const STILL_PLUMES: [number, number, number][] = [
  [0.6, 0.62, 0],
  [0.76, 0.38, 1.3],
  [0.7, 0.8, 3],
  [0.9, 0.6, 4.2],
  [0.84, 0.18, 2.2],
]

const LOOK_BASE = [0.62, 0.66, 0.82] as [number, number, number]

/** A colour from the palette, blended smoothly for a fractional index. */
function paletteAt(f: number): [number, number, number] {
  const n = PALETTE.length
  const i = ((Math.floor(f) % n) + n) % n
  const j = (i + 1) % n
  const t = f - Math.floor(f)
  const s = t * t * (3 - 2 * t)
  const a = PALETTE[i]
  const b = PALETTE[j]
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]
}

function scale(c: [number, number, number], k: number): [number, number, number] {
  return [c[0] * k, c[1] * k, c[2] * k]
}

/** Where emitter `k` is at time `t`, as 0–1 coordinates with y up. */
function emitterAt(k: number, t: number): [number, number] {
  const p = k * 2.1
  const s = t * CONFIG.emitterSpeed * (1 + k * 0.23)
  return [0.5 + 0.42 * Math.sin(s * 2.0 * Math.PI + p), 0.5 + 0.38 * Math.sin(s * 2.0 * Math.PI * 1.37 + p * 1.7)]
}

interface Pending {
  x: number
  y: number
  vx: number
  vy: number
  burst: boolean
}

function FluidField() {
  const stage = useHeroStage()
  const host = useRef<HTMLDivElement>(null)
  const sim = useRef<FluidGrid | null>(null)
  const [failed, setFailed] = useState(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const pending = useRef<Pending[]>([])
  const clock = useRef(0)
  const hovered = useRef(false)

  const look = useCallback(
    (): GridLook => ({
      cell: Math.min(CONFIG.maxCell, Math.max(CONFIG.minCell, stage.width / CONFIG.cellsAcross)),
      line: CONFIG.line,
      gain: CONFIG.gain,
      floor: CONFIG.floor,
      lift: CONFIG.lift,
      saturation: CONFIG.saturation,
      steps: CONFIG.steps,
      outlineFrom: CONFIG.outlineFrom,
      circleShare: CONFIG.circleShare,
      base: CONFIG.base,
      minSize: CONFIG.minSize,
      maxSize: CONFIG.maxSize,
      baseColor: LOOK_BASE,
    }),
    [stage.width]
  )

  /** Let the drifting sources stir and colour the fluid for `dt` seconds. */
  const drift = useCallback((g: FluidGrid, t: number, dt: number) => {
    const share = hovered.current ? CONFIG.emitterWhileHovered : 1
    for (let k = 0; k < CONFIG.emitters; k++) {
      const [x, y] = emitterAt(k, t)
      const [nx, ny] = emitterAt(k, t + 0.05)
      const dx = nx - x
      const dy = ny - y
      const len = Math.hypot(dx, dy) || 1
      const push = CONFIG.emitterPush * share * dt * 60
      const colour = scale(paletteAt(k * 2 + t / (CONFIG.colourCycle * 3)), CONFIG.emitterDye * share * dt)
      g.splat(x, y, (dx / len) * push, (dy / len) * push, colour, CONFIG.emitterRadius)
    }
  }, [])

  // Each mount makes its own canvas and context, so StrictMode's second mount
  // never reuses a context the first one has already thrown away.
  useEffect(() => {
    const el = host.current
    if (!el) return
    const canvas = document.createElement('canvas')
    canvas.className = styles.canvas
    canvas.setAttribute('aria-hidden', 'true')
    el.prepend(canvas)
    let g: FluidGrid | null = null
    try {
      g = new FluidGrid(canvas, SOLVER)
    } catch (err) {
      console.warn('[hero-fluid-grid]', err)
      setFailed(true)
    }
    sim.current = g
    return () => {
      sim.current = null
      g?.dispose()
      canvas.remove()
    }
  }, [])

  // Size, and the still frame when motion is reduced.
  useEffect(() => {
    const g = sim.current
    if (!g || stage.width <= 0 || stage.height <= 0) return
    g.resize(stage.width, stage.height, Math.min(CONFIG.maxDpr, window.devicePixelRatio || 1))
    if (stage.reduced) {
      g.clear()
      for (const [x, y, c] of STILL_PLUMES) g.splat(x, y, 0, 0, scale(paletteAt(c), CONFIG.stillDye), CONFIG.stillRadius)
      const dt = 1 / 60
      for (let i = 0; i < CONFIG.stillFrames; i++) {
        drift(g, 4 + i * dt, dt)
        g.step(dt)
      }
    }
    g.render(look())
  }, [stage.width, stage.height, stage.reduced, look, drift])

  useFrameLoop(
    (dt) => {
      const g = sim.current
      if (!g) return
      clock.current += dt
      const t = clock.current
      drift(g, t, dt)
      const colour = paletteAt(t / CONFIG.colourCycle)
      for (const s of pending.current) {
        const amount = CONFIG.dye * (s.burst ? CONFIG.burstDye : 1)
        g.splat(s.x, s.y, s.vx, s.vy, scale(colour, amount), CONFIG.radius * (s.burst ? CONFIG.burstRadius : 1))
      }
      pending.current.length = 0
      g.step(dt)
      g.render(look())
    },
    stage.active && !stage.reduced && !failed
  )

  const toUv = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    return { x: (e.clientX - rect.left) / rect.width, y: 1 - (e.clientY - rect.top) / rect.height }
  }

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (stage.reduced) return
    hovered.current = true
    const p = toUv(e)
    const g = sim.current
    if (!p || !g) return
    const prev = last.current
    last.current = p
    if (!prev) return
    const vx = (p.x - prev.x) * g.simW * CONFIG.force
    const vy = (p.y - prev.y) * g.simH * CONFIG.force
    if (vx === 0 && vy === 0) return
    pending.current.push({ x: p.x, y: p.y, vx, vy, burst: false })
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (stage.reduced) return
    const p = toUv(e)
    if (p) pending.current.push({ x: p.x, y: p.y, vx: 0, vy: 0, burst: true })
  }

  const onLeave = () => {
    hovered.current = false
    last.current = null
  }

  return (
    <div
      ref={host}
      className={styles.field}
      onPointerMove={onMove}
      onPointerDown={onDown}
      onPointerLeave={onLeave}
      onPointerCancel={onLeave}
    >
      {failed && <p className={styles.fallback}>This effect needs WebGL2, which this browser did not provide.</p>}
      <div className={styles.copy}>
        <p className={styles.kicker}>Lumen · motion systems</p>
        <h1 className={styles.headline}>
          Make it <em>flow.</em>
        </h1>
        <p className={styles.sub}>Move across the page. Every idea starts as a ripple; we follow where it goes.</p>
      </div>
    </div>
  )
}

export function FluidGridHero(_props: PrototypeProps) {
  return (
    <LumenPage effect="Fluid grid" trigger="cursor" tone="dark" scrollLength={0} background="#050507">
      <FluidField />
    </LumenPage>
  )
}
