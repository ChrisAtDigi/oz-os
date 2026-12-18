import { useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useMotion, type Bezier } from '../../../../motion'
import styles from './segmented.module.css'

export type HighlightMotion = 'jump' | 'linear' | 'glide'

const LINEAR: Bezier = [0, 0, 1, 1]

interface Props {
  options: string[]
  /** jump: no animation. linear: constant speed. glide: ease-in-out. */
  motionStyle: HighlightMotion
  label: string
}

/**
 * A segmented control with one shared highlight element that moves between
 * options, rather than each option drawing its own.
 */
export function SegmentedControl({ options, motionStyle, label }: Props) {
  const [active, setActive] = useState(0)
  const [box, setBox] = useState<{ x: number; width: number } | null>(null)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const { t, reduced } = useMotion()

  useLayoutEffect(() => {
    const el = refs.current[active]
    if (el) setBox({ x: el.offsetLeft, width: el.offsetWidth })
  }, [active])

  const transition =
    reduced || motionStyle === 'jump'
      ? { duration: 0 }
      : motionStyle === 'linear'
        ? { duration: t.move.duration, ease: LINEAR }
        : t.move

  return (
    <div className={styles.control} role="tablist" aria-label={label}>
      {box && (
        <motion.span
          className={styles.highlight}
          initial={false}
          animate={{ x: box.x, width: box.width }}
          transition={transition}
        />
      )}
      {options.map((option, i) => (
        <button
          key={option}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          role="tab"
          aria-selected={i === active}
          className={`${styles.option} ${i === active ? styles.active : ''}`}
          onClick={() => setActive(i)}
        >
          {option}
        </button>
      ))}
    </div>
  )
}
