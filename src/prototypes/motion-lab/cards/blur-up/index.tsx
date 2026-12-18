import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './blur.module.css'

/** The stand-in picture's own size, as a real image file would have. */
const IMAGE_WIDTH = 480
const IMAGE_HEIGHT = 270

const SHARP = 'blur(0px)'

/** Hill silhouettes, back to front. Positions are fractions of the canvas. */
const HILLS = [
  { colour: '#8a6aa8', base: 0.6, rise: 0.07, waves: 1.4, shift: 0.6 },
  { colour: '#51407f', base: 0.72, rise: 0.06, waves: 2.1, shift: 2.4 },
  { colour: '#241f47', base: 0.86, rise: 0.05, waves: 3.2, shift: 4.1 },
]

/** An abstract dusk landscape, drawn to fill whatever size the canvas is. */
function drawScene(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width: w, height: h } = canvas

  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#1d2b64')
  sky.addColorStop(0.55, '#f8997d')
  sky.addColorStop(1, '#ffd89b')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  ctx.fillStyle = '#fff4d6'
  ctx.beginPath()
  ctx.arc(w * 0.68, h * 0.5, w * 0.07, 0, Math.PI * 2)
  ctx.fill()

  const steps = 48
  for (const hill of HILLS) {
    ctx.fillStyle = hill.colour
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const wave = Math.sin(u * hill.waves * Math.PI * 2 + hill.shift) + 0.5 * Math.sin(u * hill.waves * Math.PI * 5 + hill.shift * 2)
      ctx.lineTo(u * w, h * (hill.base - hill.rise * wave))
    }
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fill()
  }
}

function BlurUp({ crafted, params }: DemoProps) {
  const [loaded, setLoaded] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const fullRef = useRef<HTMLCanvasElement>(null)
  const tinyRef = useRef<HTMLCanvasElement>(null)
  const { tokens, t, reduced } = useMotion()

  const tinyWidth = Math.max(1, Math.round(params.previewWidth))
  const tinyHeight = Math.max(1, Math.round((tinyWidth * IMAGE_HEIGHT) / IMAGE_WIDTH))

  useEffect(() => {
    if (fullRef.current) drawScene(fullRef.current)
  }, [])

  // The preview is the same picture drawn only a few pixels wide; the browser
  // stretches it and the blur hides the blockiness.
  useEffect(() => {
    if (tinyRef.current) drawScene(tinyRef.current)
  }, [tinyWidth, tinyHeight])

  // Stands in for the network: the full image "arrives" after the delay.
  useEffect(() => {
    const id = window.setTimeout(() => setLoaded(true), t.seconds(params.loadDelay) * 1000)
    return () => window.clearTimeout(id)
  }, [attempt, params.loadDelay, t])

  function reload() {
    setLoaded(false)
    setAttempt((n) => n + 1)
  }

  // Crafted: fade in while sharpening. Reduced motion keeps the fade only.
  const blurred = crafted && !reduced && !loaded
  const animate = { opacity: loaded ? 1 : 0, filter: blurred ? `blur(${params.blur}px)` : SHARP }
  const transition = crafted && loaded ? { duration: t.seconds(params.fade), ease: tokens.easeOut } : { duration: 0 }

  return (
    <div className={styles.wrap}>
      <div className={styles.frame} aria-busy={!loaded}>
        {crafted ? (
          <canvas
            ref={tinyRef}
            aria-hidden
            width={tinyWidth}
            height={tinyHeight}
            className={styles.preview}
            // Oversized by the blur radius so its soft edges fall outside the frame.
            style={{
              top: -params.blur,
              left: -params.blur,
              width: `calc(100% + ${params.blur * 2}px)`,
              height: `calc(100% + ${params.blur * 2}px)`,
              filter: `blur(${params.blur}px)`,
            }}
          />
        ) : (
          <span aria-hidden className={styles.skeleton} />
        )}
        <motion.canvas
          ref={fullRef}
          role="img"
          aria-label="Illustration of hills at dusk"
          width={IMAGE_WIDTH}
          height={IMAGE_HEIGHT}
          className={styles.full}
          initial={false}
          animate={animate}
          transition={transition}
        />
      </div>
      <div className={styles.bar}>
        <button type="button" className={styles.reload} onClick={reload}>
          Reload
        </button>
        <span className={demo.muted} role="status">
          {loaded ? 'Loaded' : 'Loading…'}
        </span>
      </div>
    </div>
  )
}

const card: CardManifest = {
  id: 'blur-up',
  entries: [{ number: '6.13', section: 'extras' }],
  title: 'Blur-up images',
  principle: 'A tiny blurred preview holds the space, then the full image fades in and sharpens over it.',
  before: 'Grey box, then a hard swap',
  after: 'Blurred preview sharpens',
  autoplay: true,
  params: [
    { key: 'loadDelay', label: 'Load delay', default: 1500, min: 0, max: 5000, step: 100, unit: 'ms' },
    { key: 'blur', label: 'Blur', default: 20, min: 0, max: 40, step: 1, unit: 'px' },
    { key: 'fade', label: 'Fade time', default: 300, min: 0, max: 1500, step: 10, unit: 'ms' },
    { key: 'previewWidth', label: 'Preview width', default: 20, min: 4, max: 64, step: 1, unit: 'px' },
  ],
  Demo: BlurUp,
}

export default card
