import { useEffect, useId, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './tooltips.module.css'

const TOOLS = [
  { id: 'bold', label: 'Bold', keys: 'Ctrl+B', glyph: 'B', look: styles.bold },
  { id: 'italic', label: 'Italic', keys: 'Ctrl+I', glyph: 'I', look: styles.italic },
  { id: 'underline', label: 'Underline', keys: 'Ctrl+U', glyph: 'U', look: styles.underline },
  { id: 'code', label: 'Code', keys: 'Ctrl+E', glyph: '</>', look: styles.code },
]

interface Tip {
  index: number
  /** Shown while the group was warm, so it skips the fade as well as the wait. */
  instant: boolean
}

function WarmTooltips({ crafted, params }: DemoProps) {
  const [tip, setTip] = useState<Tip | null>(null)
  const baseId = useId()
  const openIndex = useRef<number | null>(null)
  const warm = useRef(false)
  const showTimer = useRef<number | undefined>(undefined)
  const coolTimer = useRef<number | undefined>(undefined)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const { t } = useMotion()

  function clearTimers() {
    window.clearTimeout(showTimer.current)
    window.clearTimeout(coolTimer.current)
  }

  useEffect(
    () => () => {
      window.clearTimeout(showTimer.current)
      window.clearTimeout(coolTimer.current)
    },
    []
  )

  function show(index: number, instant: boolean) {
    openIndex.current = index
    setTip({ index, instant })
  }

  function request(index: number) {
    clearTimers()
    if (openIndex.current === index) return
    // Crafted: once one tooltip has been earned, its neighbours cost nothing.
    if (crafted && (warm.current || openIndex.current !== null)) {
      warm.current = true
      show(index, true)
      return
    }
    openIndex.current = null
    setTip(null)
    showTimer.current = window.setTimeout(() => {
      warm.current = true
      show(index, false)
    }, t.seconds(params.firstDelay) * 1000)
  }

  function dismiss(stayWarm: boolean) {
    clearTimers()
    const wasWarm = warm.current || openIndex.current !== null
    openIndex.current = null
    setTip(null)
    warm.current = crafted && stayWarm && wasWarm
    if (warm.current) {
      coolTimer.current = window.setTimeout(() => {
        warm.current = false
      }, t.seconds(params.warmWindow) * 1000)
    }
  }

  function onPointerLeave() {
    // Keyboard focus still deserves its tooltip after the pointer wanders off.
    const focused = buttons.current.findIndex(
      (b) => b !== null && b === document.activeElement && b.matches(':focus-visible')
    )
    if (focused < 0) dismiss(true)
    else request(focused)
  }

  const isOpen = tip !== null
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      window.clearTimeout(showTimer.current)
      window.clearTimeout(coolTimer.current)
      openIndex.current = null
      warm.current = false
      setTip(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen])

  return (
    <div className={`${demo.surface} ${styles.toolbar}`} role="group" aria-label="Text formatting">
      {TOOLS.map((tool, i) => {
        const tipId = `${baseId}-${tool.id}`
        const open = tip?.index === i
        return (
          // The tooltip sits inside this wrapper, so resting the pointer on
          // the tooltip itself keeps it open.
          <span key={tool.id} className={styles.item} onPointerEnter={() => request(i)} onPointerLeave={onPointerLeave}>
            <button
              ref={(el) => {
                buttons.current[i] = el
              }}
              type="button"
              className={`${demo.iconBtn} ${styles.tool} ${tool.look}`}
              aria-label={tool.label}
              aria-describedby={open ? tipId : undefined}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) request(i)
              }}
              onBlur={() => dismiss(true)}
            >
              {tool.glyph}
            </button>
            {open && (
              <span className={styles.tipAnchor}>
                {/* Opacity only, so the cold fade is kept under reduced motion. */}
                <motion.span
                  id={tipId}
                  role="tooltip"
                  className={styles.tip}
                  initial={{ opacity: tip.instant ? 1 : 0 }}
                  animate={{ opacity: 1 }}
                  transition={tip.instant ? { duration: 0 } : t.fast}
                >
                  {tool.label}
                  <span className={styles.keys}>{tool.keys}</span>
                </motion.span>
              </span>
            )}
          </span>
        )
      })}
    </div>
  )
}

const card: CardManifest = {
  id: 'warm-tooltips',
  entries: [{ number: '6.11', section: 'extras' }],
  title: 'Warm tooltips',
  principle: 'The first tooltip waits; once one is showing, its neighbours appear at once until you leave the group.',
  before: 'Every tooltip waits',
  after: 'Waits once, then instant',
  params: [
    { key: 'firstDelay', label: 'First delay', default: 500, min: 0, max: 1500, step: 50, unit: 'ms' },
    { key: 'warmWindow', label: 'Warm window', default: 300, min: 0, max: 1500, step: 50, unit: 'ms' },
  ],
  Demo: WarmTooltips,
}

export default card
