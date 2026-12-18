import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent } from 'react'
import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './focus.module.css'

interface Box {
  x: number
  y: number
  width: number
  height: number
  radius: number
}

interface Target {
  key: string
  box: Box
}

/** Where the ring must sit to trace `el`, in `root`'s own coordinates. */
function measure(el: HTMLElement, root: HTMLElement, offset: number): Box {
  let x = 0
  let y = 0
  let node: HTMLElement | null = el
  while (node && node !== root) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null
  }
  const width = el.offsetWidth
  const height = el.offsetHeight
  const corner = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
  return {
    x: x - offset,
    y: y - offset,
    width: width + offset * 2,
    height: height + offset * 2,
    radius: Math.min(corner, Math.min(width, height) / 2) + offset,
  }
}

function sameBox(a: Box, b: Box): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height && a.radius === b.radius
}

function FocusGlide({ crafted, params }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [target, setTarget] = useState<Target | null>(null)
  // The target the ring has finished travelling to. Only then may the
  // control's own outline be hidden.
  const [landed, setLanded] = useState<Target | null>(null)
  const previous = useRef<Target | null>(null)
  const [repeat, setRepeat] = useState('daily')
  const { tokens, t, reduced } = useMotion()
  const seconds = reduced ? 0 : t.seconds(params.duration)

  const sync = useCallback(() => {
    const root = rootRef.current
    if (!crafted || !root) return
    const el = document.activeElement
    const key = el instanceof HTMLElement && root.contains(el) ? el.dataset.ringKey : undefined
    // Keyboard focus only: a mouse click focuses without :focus-visible.
    if (!(el instanceof HTMLElement) || !key || !el.matches(':focus-visible')) {
      setTarget(null)
      return
    }
    const box = measure(el, root, params.offset)
    setTarget((prev) => (prev && prev.key === key && sameBox(prev.box, box) ? prev : { key, box }))
  }, [crafted, params.offset])

  // Focus moving within the group is handled by the focus event that follows;
  // dropping the ring here would make it reappear instead of glide.
  function onBlur(e: FocusEvent<HTMLDivElement>) {
    const next = e.relatedTarget
    if (next instanceof Node && rootRef.current?.contains(next)) return
    setTarget(null)
  }

  useEffect(() => {
    const root = rootRef.current
    if (!crafted || !root) return
    const observer = new ResizeObserver(sync)
    observer.observe(root)
    return () => observer.disconnect()
  }, [crafted, sync])

  useEffect(() => {
    const from = previous.current
    previous.current = target
    if (!target) return
    // A ring that has just appeared is already in place; so is an instant one.
    if (!from || seconds === 0) {
      setLanded(target)
      return
    }
    const id = window.setTimeout(() => setLanded(target), seconds * 1000)
    return () => window.clearTimeout(id)
  }, [target, seconds])

  const ringedKey = target && landed === target ? target.key : null
  const ring = (key: string) => ({
    'data-ring-key': key,
    'data-ringed': ringedKey === key ? '' : undefined,
  })

  return (
    <div
      ref={rootRef}
      className={styles.group}
      style={{ '--ring-offset': `${params.offset}px` } as CSSProperties}
      onFocus={sync}
      onBlur={onBlur}
      onKeyUp={sync}
    >
      <input {...ring('name')} type="text" className={`${styles.control} ${styles.input}`} placeholder="Reminder name" aria-label="Reminder name" />
      <div className={styles.row}>
        {['daily', 'weekly'].map((value) => (
          <button
            key={value}
            {...ring(value)}
            type="button"
            className={`${styles.control} ${styles.chip}`}
            aria-pressed={repeat === value}
            onClick={() => setRepeat(value)}
          >
            {value === 'daily' ? 'Daily' : 'Weekly'}
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <button {...ring('cancel')} type="button" className={`${styles.control} ${styles.action}`}>
          Cancel
        </button>
        <button {...ring('save')} type="button" className={`${styles.control} ${styles.action} ${styles.primary}`}>
          Save
        </button>
      </div>
      <p className={styles.hint}>
        Press <kbd>Tab</kbd>
      </p>
      {target && (
        <motion.span
          aria-hidden
          className={styles.ring}
          initial={false}
          animate={{
            x: target.box.x,
            y: target.box.y,
            width: target.box.width,
            height: target.box.height,
            borderRadius: target.box.radius,
          }}
          transition={{ duration: seconds, ease: tokens.easeOut }}
        />
      )}
    </div>
  )
}

const card: CardManifest = {
  id: 'focus-glide',
  entries: [{ number: '6.10', section: 'extras' }],
  title: 'Gliding focus ring',
  principle: 'One focus ring slides and resizes from control to control, so the eye can follow the keyboard.',
  before: 'Outline jumps',
  after: 'One ring glides',
  params: [
    { key: 'duration', label: 'Glide time', default: 150, min: 0, max: 600, step: 10, unit: 'ms' },
    { key: 'offset', label: 'Ring offset', default: 2, min: 0, max: 6, step: 1, unit: 'px' },
  ],
  Demo: FocusGlide,
}

export default card
