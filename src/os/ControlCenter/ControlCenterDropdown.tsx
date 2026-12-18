import { useRef } from 'react'
import { motion } from 'framer-motion'
import { useOnClickOutside } from '../../hooks/useOnClickOutside'
import { useMotion } from '../../motion'
import styles from './ControlCenter.module.css'

interface Props {
  onClose: () => void
}

export function ControlCenterDropdown({ onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useOnClickOutside(ref, onClose)
  const { tokens, t } = useMotion()

  return (
    <motion.div
      ref={ref}
      className={styles.panel}
      style={{ transformOrigin: 'top right' }}
      initial={{ opacity: 0, scale: tokens.popScale }}
      animate={{ opacity: 1, scale: 1, transition: t.base }}
      exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
    >
      <div className={styles.section}>
        <SliderRow label="Brightness" icon="☀️" defaultValue={80} />
        <SliderRow label="Volume" icon="🔊" defaultValue={60} />
      </div>

      <div className={styles.divider} />

      <div className={styles.section}>
        <ToggleRow label="Wi-Fi" icon="📶" defaultOn />
        <ToggleRow label="Bluetooth" icon="🔵" defaultOn={false} />
        <ToggleRow label="Dark Mode" icon="🌙" defaultOn />
        <ToggleRow label="Focus Mode" icon="🎯" defaultOn={false} />
      </div>

      <div className={styles.divider} />

      <div className={styles.statusRow}>
        <span className={styles.statusItem}>CPU 12%</span>
        <span className={styles.statusItem}>RAM 4.2GB</span>
        <span className={styles.statusItem}>Net ↑ 1.2MB/s</span>
      </div>
    </motion.div>
  )
}

function SliderRow({ label, icon, defaultValue }: { label: string; icon: string; defaultValue: number }) {
  return (
    <div className={styles.sliderRow}>
      <span className={styles.rowIcon}>{icon}</span>
      <span className={styles.rowLabel}>{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        defaultValue={defaultValue}
        className={styles.slider}
      />
    </div>
  )
}

function ToggleRow({ label, icon, defaultOn }: { label: string; icon: string; defaultOn: boolean }) {
  return (
    <div className={styles.toggleRow}>
      <span className={styles.rowIcon}>{icon}</span>
      <span className={styles.rowLabel}>{label}</span>
      <div className={`${styles.toggle} ${defaultOn ? styles.on : ''}`}>
        <div className={styles.toggleThumb} />
      </div>
    </div>
  )
}
