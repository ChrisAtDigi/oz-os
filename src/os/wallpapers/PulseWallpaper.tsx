import { useWindowStore } from '../../stores/windowStore'
import styles from './pulse.module.css'

/**
 * Soft glows of the theme's colours over its background, slowly breathing.
 * Pure CSS: the colours come from the theme tokens, so it follows the theme
 * and its light or dark appearance live. Reduced motion freezes it (global
 * rule); it pauses while a maximised window covers the desktop.
 */
export default function PulseWallpaper() {
  const covered = useWindowStore((s) => s.windows.some((w) => w.state === 'maximized'))
  return (
    <div className={styles.pulse} data-paused={covered || undefined} aria-hidden="true">
      <div className={`${styles.glow} ${styles.a}`} />
      <div className={`${styles.glow} ${styles.b}`} />
      <div className={`${styles.glow} ${styles.c}`} />
    </div>
  )
}
