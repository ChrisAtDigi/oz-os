import { useEffect, useMemo, useRef } from 'react'
import { motion, useTransform } from 'framer-motion'
import { LumenPage, useHeroStage } from '../../hero'
import type { PrototypeProps } from '../manifest'
import { bayerThreshold, brightness, hash } from './image'
import styles from './dither.module.css'

const CONFIG = {
  /** How many dither cells span the picture. More is finer and slower. */
  cellsAcross: 96,
  /** Smallest and largest a cell may be, in px, whatever the hero size. */
  minCell: 3.5,
  maxCell: 8,
  /** Fraction of a cell that is inked; below 1 leaves a hairline between cells. */
  dotFill: 0.86,
  /** Picture size as a fraction of hero width / height (wide layout, picture beside the headline). */
  wideSize: { width: 0.5, height: 0.82 },
  /** The same for the narrow layout, picture above the headline. */
  narrowSize: { width: 0.86, height: 0.52 },
  /** Hero width, in px, below which the narrow layout is used. */
  narrowBelow: 760,
  /** Share of the scroll over which cells set off one after another (0 = all at once). */
  stagger: 0.55,
  /** How much the outer cells lead the inner ones, against pure chance (0 to 1). */
  edgeFirst: 0.4,
  /** Curve of a cell's flight; above 1 it crumbles slowly, then flies. */
  burstPower: 1.7,
  /** Farthest a cell travels, as a fraction of the hero diagonal. */
  reach: 0.8,
  /** Slowest cells go this fraction of the farthest distance. */
  nearShare: 0.1,
  /** Longest streak, as a fraction of the picture size. */
  streakLength: 0.42,
  /** Largest sideways swerve from a straight line out of the centre, in radians. */
  angleJitter: 0.16,
  /** How much random noise eats into the dither pattern by the end of the scroll. */
  noiseGain: 0.7,
  /** Share of cells that fly off in the accent colour. */
  accentShare: 0.14,
}

const INK = '#f4f2ee'
const ACCENT = '#ff5a2b'
const BACKGROUND = 'radial-gradient(110% 90% at 68% 45%, #1b1a20 0%, #0b0b0d 62%)'

interface Cells {
  count: number
  /** Drawn size of a cell at rest, in px. */
  size: number
  /** Picture size in px, and how far the farthest cell flies. */
  picture: number
  maxDistance: number
  x: Float32Array
  y: Float32Array
  lum: Float32Array
  threshold: Float32Array
  dirX: Float32Array
  dirY: Float32Array
  /** 0 to 1: how far this cell goes compared with the farthest. */
  far: Float32Array
  /** 0 to 1: how late in the scroll this cell sets off. */
  delay: Float32Array
  /** Two independent random numbers per cell. */
  noiseA: Float32Array
  noiseB: Float32Array
  accent: Uint8Array
}

/** Sample the picture into a grid of cells and give each one its flight plan. */
function buildCells(width: number, height: number): Cells {
  const narrow = width < CONFIG.narrowBelow
  const fit = narrow ? CONFIG.narrowSize : CONFIG.wideSize
  const picture = Math.max(120, Math.min(width * fit.width, height * fit.height))
  const cx = narrow ? width / 2 : width * 0.68
  const cy = narrow ? height * 0.36 : height * 0.5

  const cell = Math.min(CONFIG.maxCell, Math.max(CONFIG.minCell, picture / CONFIG.cellsAcross))
  const n = Math.max(8, Math.floor(picture / cell))
  const half = (n * cell) / 2
  const total = n * n

  const cells: Cells = {
    count: 0,
    size: cell * CONFIG.dotFill,
    picture,
    maxDistance: Math.hypot(width, height) * CONFIG.reach,
    x: new Float32Array(total),
    y: new Float32Array(total),
    lum: new Float32Array(total),
    threshold: new Float32Array(total),
    dirX: new Float32Array(total),
    dirY: new Float32Array(total),
    far: new Float32Array(total),
    delay: new Float32Array(total),
    noiseA: new Float32Array(total),
    noiseB: new Float32Array(total),
    accent: new Uint8Array(total),
  }

  let k = 0
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1
      const v = ((j + 0.5) / n) * 2 - 1
      const lum = brightness(u, v)
      // Too dark ever to be inked, even with noise added: leave it out.
      if (lum < 0.012) continue

      const a = hash(i, j, 1)
      const b = hash(i, j, 2)
      const r = Math.min(1, Math.hypot(u, v))
      const angle = (r < 0.001 ? a * Math.PI * 2 : Math.atan2(v, u)) + (b * 2 - 1) * CONFIG.angleJitter

      cells.x[k] = cx - half + (i + 0.5) * cell
      cells.y[k] = cy - half + (j + 0.5) * cell
      cells.lum[k] = lum
      cells.threshold[k] = bayerThreshold(i, j)
      cells.dirX[k] = Math.cos(angle)
      cells.dirY[k] = Math.sin(angle)
      cells.far[k] = CONFIG.nearShare + (1 - CONFIG.nearShare) * Math.pow(a, 1.4)
      cells.delay[k] = (1 - CONFIG.edgeFirst) * b + CONFIG.edgeFirst * (1 - r)
      cells.noiseA[k] = a
      cells.noiseB[k] = hash(i, j, 3)
      cells.accent[k] = hash(i, j, 4) < CONFIG.accentShare ? 1 : 0
      k++
    }
  }
  cells.count = k
  return cells
}

/** Draw the picture at scroll position `p` (0 = intact, 1 = fully burst). */
function drawCells(ctx: CanvasRenderingContext2D, cells: Cells, p: number, width: number, height: number, dpr: number) {
  const size = cells.size
  const halfSize = size / 2
  const flightSpan = 1 - CONFIG.stagger
  const streakMax = CONFIG.streakLength * cells.picture

  const stillInk = new Path2D()
  const flyingInk = new Path2D()
  const flyingAccent = new Path2D()

  for (let k = 0; k < cells.count; k++) {
    // Ordered dithering: ink the cell if it is brighter than its threshold.
    // Scrolling mixes in noise, so the picture breaks up as it bursts.
    const level = cells.lum[k] + (cells.noiseB[k] - 0.5) * CONFIG.noiseGain * p
    if (level <= cells.threshold[k]) continue

    const x = cells.x[k]
    const y = cells.y[k]
    const t = Math.min(1, Math.max(0, (p - cells.delay[k] * CONFIG.stagger) / flightSpan))

    if (t <= 0) {
      stillInk.rect(x - halfSize, y - halfSize, size, size)
      continue
    }

    const dx = cells.dirX[k]
    const dy = cells.dirY[k]
    const distance = Math.pow(t, CONFIG.burstPower) * cells.far[k] * cells.maxDistance
    const streak = Math.min(distance, Math.sqrt(t) * (0.2 + 0.8 * cells.noiseA[k]) * streakMax)
    const headX = x + dx * distance
    const headY = y + dy * distance

    // Skip streaks that have left the hero entirely.
    const tailX = headX - dx * streak
    const tailY = headY - dy * streak
    if (
      (headX < -size && tailX < -size) ||
      (headX > width + size && tailX > width + size) ||
      (headY < -size && tailY < -size) ||
      (headY > height + size && tailY > height + size)
    ) {
      continue
    }

    const path = cells.accent[k] ? flyingAccent : flyingInk
    path.moveTo(tailX - dx * halfSize, tailY - dy * halfSize)
    path.lineTo(headX + dx * halfSize, headY + dy * halfSize)
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = INK
  ctx.fill(stillInk)
  ctx.lineWidth = size
  ctx.lineCap = 'butt'
  ctx.strokeStyle = INK
  ctx.stroke(flyingInk)
  ctx.strokeStyle = ACCENT
  ctx.stroke(flyingAccent)
}

function DitherField() {
  const { width, height, reduced, progress } = useHeroStage()
  const canvas = useRef<HTMLCanvasElement>(null)

  const cells = useMemo(() => buildCells(Math.max(1, width), Math.max(1, height)), [width, height])

  // Redraw only when the scroll position or the size changes; there is no loop.
  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    el.width = Math.max(1, Math.round(width * dpr))
    el.height = Math.max(1, Math.round(height * dpr))

    const draw = (p: number) => drawCells(ctx, cells, p, width, height, dpr)

    if (reduced) {
      // One still frame: the intact dithered picture, wherever the page is scrolled.
      draw(0)
      return
    }
    draw(progress.get())
    return progress.on('change', draw)
  }, [cells, width, height, reduced, progress])

  // The headline hands its weight from "Signal" to "noise" as the picture goes.
  const signal = useTransform(progress, [0, 1], [1, 0.3])
  const noise = useTransform(progress, [0, 1], [0.3, 1])

  return (
    <div className={styles.field}>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      <div className={styles.copy}>
        <p className={styles.kicker}>Process — 02</p>
        <h1 className={styles.headline}>
          <motion.span style={reduced ? undefined : { opacity: signal }}>Signal</motion.span>{' '}
          <span className={styles.amp}>&amp;</span>{' '}
          <motion.span style={reduced ? undefined : { opacity: noise }}>noise.</motion.span>
        </h1>
        <p className={styles.sub}>Every brief arrives as static. We keep the part that carries.</p>
      </div>
    </div>
  )
}

export function DitherHero(_props: PrototypeProps) {
  return (
    <LumenPage effect="Dither explosion" trigger="on scroll" tone="dark" scrollLength={2} background={BACKGROUND}>
      <DitherField />
    </LumenPage>
  )
}
