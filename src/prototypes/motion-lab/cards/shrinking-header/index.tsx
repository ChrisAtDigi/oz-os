import { useLayoutEffect, useRef } from 'react'
import { motion, useMotionValue } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './header.module.css'

const TITLE = 'Journal'
/** Enough rows that the list can always scroll further than the shrink distance. */
const ENTRIES = Array.from({ length: 18 }, (_, i) => `Entry ${i + 1}`)

/**
 * One title element travels between two invisible "slots": a large one in the
 * hero area and a compact one in the top bar. Their positions and sizes come
 * from the stylesheet and are measured here, so no layout number is repeated.
 */
function ShrinkingHeader({ crafted, params }: DemoProps) {
  const { reduced } = useMotion()
  const scroller = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLDivElement>(null)
  const large = useRef<HTMLSpanElement>(null)
  const compact = useRef<HTMLSpanElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const scale = useMotionValue(1)
  const bgY = useMotionValue(0)
  const largeOpacity = useMotionValue(1)
  const compactOpacity = useMotionValue(0)
  const range = params.range
  // Reduced motion: no travelling title. The two sizes crossfade instead.
  const fade = crafted && reduced

  useLayoutEffect(() => {
    const sc = scroller.current
    const hd = header.current
    const lg = large.current
    const cp = compact.current
    if (!sc || !hd || !lg || !cp) return
    const geo = { dx: 0, dy: 0, scale: 1, collapse: 0 }

    const apply = () => {
      const raw = range > 0 ? sc.scrollTop / range : 1
      // Crafted: progress follows the scroll position. Naive: all or nothing.
      const p = crafted ? Math.min(1, Math.max(0, raw)) : raw >= 1 ? 1 : 0
      x.set(geo.dx * p)
      y.set(geo.dy * p)
      scale.set(1 + (geo.scale - 1) * p)
      bgY.set(-geo.collapse * p)
      largeOpacity.set(1 - p)
      compactOpacity.set(p)
    }

    const measure = () => {
      // Leave the scrollbar uncovered, whatever width this platform gives it.
      hd.style.right = `${sc.offsetWidth - sc.clientWidth}px`
      geo.scale = lg.offsetWidth > 0 ? cp.offsetWidth / lg.offsetWidth : 1
      geo.dx = cp.offsetLeft - lg.offsetLeft
      // Centre the shrunken title on the compact slot's line.
      geo.dy = cp.offsetTop + (cp.offsetHeight - lg.offsetHeight * geo.scale) / 2 - lg.offsetTop
      geo.collapse = hd.offsetHeight - cp.offsetHeight
      apply()
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(hd)
    sc.addEventListener('scroll', apply, { passive: true })
    return () => {
      observer.disconnect()
      sc.removeEventListener('scroll', apply)
    }
  }, [crafted, range, x, y, scale, bgY, largeOpacity, compactOpacity])

  return (
    <div className={styles.frame}>
      <div ref={scroller} className={styles.scroller} tabIndex={0} role="region" aria-label={`${TITLE} entries`}>
        <ul className={styles.entries}>
          {ENTRIES.map((entry) => (
            <li key={entry} className={styles.entry}>
              {entry}
            </li>
          ))}
        </ul>
      </div>

      <div ref={header} className={styles.header}>
        <motion.div className={styles.bg} style={{ y: bgY }} />
        <motion.span
          ref={compact}
          className={`${styles.compact} ${fade ? '' : styles.ghost}`}
          style={{ opacity: compactOpacity }}
          aria-hidden="true"
        >
          {TITLE}
        </motion.span>
        <motion.span
          ref={large}
          className={`${styles.large} ${fade ? '' : styles.ghost}`}
          style={{ opacity: largeOpacity }}
          aria-hidden={!fade}
        >
          {TITLE}
        </motion.span>
        {!fade && (
          <motion.span className={styles.large} style={{ x, y, scale, originX: 0, originY: 0 }}>
            {TITLE}
          </motion.span>
        )}
      </div>
    </div>
  )
}

const card: CardManifest = {
  id: 'shrinking-header',
  entries: [{ number: '6.8', section: 'extras' }],
  title: 'Shrinking header',
  principle: 'The large title shrinks into the top bar in step with the scroll position, not on a timer.',
  before: 'Scroll: title jumps at a threshold',
  after: 'Scroll: title follows your scroll',
  params: [{ key: 'range', label: 'Shrink distance', default: 120, min: 40, max: 160, step: 5, unit: 'px' }],
  Demo: ShrinkingHeader,
}

export default card
