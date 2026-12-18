import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './mask.module.css'

function MaskReveal({ crafted, params }: DemoProps) {
  const { tokens, t, reduced } = useMotion()
  const duration = t.seconds(params.duration)
  const wipe = crafted && !reduced

  return (
    <motion.figure
      className={styles.card}
      // Crafted: a mask wipes across. Naive (and reduced motion): a plain fade.
      initial={wipe ? { clipPath: 'inset(0% 100% 0% 0% round 10px)' } : { opacity: 0 }}
      animate={wipe ? { clipPath: 'inset(0% 0% 0% 0% round 10px)' } : { opacity: 1 }}
      transition={{ duration, ease: tokens.easeOut, delay: t.fast.duration }}
    >
      <motion.div
        className={styles.art}
        // The picture settles as it is uncovered.
        initial={wipe ? { scale: params.zoom } : false}
        animate={{ scale: 1 }}
        transition={{ duration: duration * 1.3, ease: tokens.easeOut, delay: t.fast.duration }}
      />
      <figcaption>New summer flavours</figcaption>
    </motion.figure>
  )
}

const card: CardManifest = {
  id: 'mask-reveal',
  entries: [{ number: '2.15', section: 'micro' }],
  title: 'Reveal with masks',
  principle: 'The image is uncovered by an animated mask wipe, not just faded in.',
  before: 'Opacity fade',
  after: 'Mask wipe',
  autoplay: true,
  params: [
    { key: 'duration', label: 'Wipe time', default: 600, min: 150, max: 2000, step: 50, unit: 'ms' },
    { key: 'zoom', label: 'Start zoom', default: 1.15, min: 1, max: 1.6, step: 0.05, unit: '×' },
  ],
  Demo: MaskReveal,
}

export default card
