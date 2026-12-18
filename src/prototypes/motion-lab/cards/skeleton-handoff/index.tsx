import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './skeleton.module.css'

function Loaded() {
  return (
    <>
      <div className={styles.image} />
      <div className={styles.body}>
        <strong>Halo lamp</strong>
        <span>Studio</span>
      </div>
    </>
  )
}

function Skeleton({ compact }: { compact?: boolean }) {
  return (
    <>
      <div className={`${styles.bone} ${styles.boneImage} ${compact ? styles.compact : ''}`} />
      <div className={styles.body}>
        <span className={`${styles.bone} ${styles.boneLine}`} />
        <span className={`${styles.bone} ${styles.boneShort}`} />
      </div>
    </>
  )
}

function SkeletonHandoff({ crafted, params }: DemoProps) {
  const [loaded, setLoaded] = useState(false)
  const { t } = useMotion()

  useEffect(() => {
    const id = window.setTimeout(() => setLoaded(true), t.seconds(params.load) * 1000)
    return () => window.clearTimeout(id)
  }, [params.load, t])

  if (!crafted) {
    // Naive: a skeleton of a different size is swapped out, so the box jumps.
    return (
      <div className={`${demo.surface} ${styles.card} ${loaded ? '' : styles.naiveLoading}`}>
        {loaded ? <Loaded /> : <Skeleton compact />}
      </div>
    )
  }

  // Crafted: one box that never changes size; the two layers crossfade.
  return (
    <div className={`${demo.surface} ${styles.card}`} aria-busy={!loaded}>
      <motion.div className={styles.layer} initial={false} animate={{ opacity: loaded ? 0 : 1 }} transition={t.base}>
        <Skeleton />
      </motion.div>
      <motion.div className={styles.layer} initial={false} animate={{ opacity: loaded ? 1 : 0 }} transition={t.base}>
        <Loaded />
      </motion.div>
    </div>
  )
}

const card: CardManifest = {
  id: 'skeleton-handoff',
  entries: [{ number: '2.5', section: 'micro' }],
  title: 'Skeleton handoff',
  principle: 'The skeleton and the loaded card share one box, so content crossfades in with no jump.',
  before: 'Swaps and jumps',
  after: 'Same box, crossfade',
  autoplay: true,
  params: [{ key: 'load', label: 'Load time', default: 1400, min: 300, max: 4000, step: 100, unit: 'ms' }],
  Demo: SkeletonHandoff,
}

export default card
