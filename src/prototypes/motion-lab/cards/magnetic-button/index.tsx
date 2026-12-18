import { useEffect, useRef } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'

function MagneticButton({ crafted, params }: DemoProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const { t, reduced } = useMotion()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const spring = { stiffness: t.spring.gentle.stiffness, damping: t.spring.gentle.damping }
  const sx = useSpring(x, spring)
  const sy = useSpring(y, spring)
  const enabled = crafted && !reduced

  useEffect(() => {
    if (!enabled) {
      x.set(0)
      y.set(0)
      return
    }
    function onMove(e: PointerEvent) {
      const el = ref.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      // Measure from where the button rests, not from where it has drifted to.
      const cx = rect.left + rect.width / 2 - sx.get()
      const cy = rect.top + rect.height / 2 - sy.get()
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      // The radius is measured from the button's edge, not its centre.
      const reach = params.radius + Math.max(rect.width, rect.height) / 2
      const distance = Math.hypot(dx, dy)
      if (distance > reach || distance === 0) {
        x.set(0)
        y.set(0)
        return
      }
      const pull = Math.min(params.maxOffset, (distance / reach) * params.maxOffset * 2)
      x.set((dx / distance) * pull)
      y.set((dy / distance) * pull)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [enabled, params.radius, params.maxOffset, x, y, sx, sy])

  return (
    <motion.button ref={ref} type="button" className={demo.btn} style={{ x: sx, y: sy }}>
      Get started →
    </motion.button>
  )
}

const card: CardManifest = {
  id: 'magnetic-button',
  entries: [{ number: '2.3', section: 'micro' }],
  title: 'Magnetic button',
  principle: 'The button drifts toward a nearby cursor and springs back when it leaves.',
  before: 'Stays put',
  after: 'Move the cursor near it',
  params: [
    { key: 'radius', label: 'Pull radius', default: 80, min: 20, max: 200, step: 5, unit: 'px' },
    { key: 'maxOffset', label: 'Max drift', default: 8, min: 2, max: 30, step: 1, unit: 'px' },
  ],
  Demo: MagneticButton,
}

export default card
