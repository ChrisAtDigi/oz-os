import { motion } from 'framer-motion'
import { registry } from '../../prototypes/registry'
import { useWindowStore } from '../../stores/windowStore'
import { useMotion } from '../../motion'
import { launchPrototype } from '../launch'
import { useDeviceMode } from '../useDeviceMode'
import styles from './Dock.module.css'

/**
 * The dock shows the pinned items (launcher, Settings and so on), then any
 * other prototypes that are currently open. The full library lives in the
 * launcher, so the dock stays short however many prototypes exist.
 */
export function Dock() {
  const windows = useWindowStore((s) => s.windows)
  const tablet = useDeviceMode() === 'tablet'

  const pinnedIds = new Set(registry.pinned.map((p) => p.id))
  const runningIds = [...new Set(windows.map((w) => w.appId))]
  const runningOthers = runningIds
    .filter((id) => !pinnedIds.has(id))
    .map((id) => registry.byId[id])
    .filter(Boolean)

  // On a tablet the nav bar takes the dock's place while a window is showing.
  if (tablet && windows.some((w) => w.state !== 'minimized')) return null

  return (
    <nav className={styles.dockWrapper} aria-label="Dock">
      <div className={styles.dock} data-vibe-dock>
        {registry.pinned.map((p) => (
          <DockItem
            key={p.id}
            icon={p.icon}
            label={p.title}
            running={runningIds.includes(p.id)}
            onClick={() => launchPrototype(p.id)}
          />
        ))}
        {runningOthers.length > 0 && <span className={styles.divider} aria-hidden />}
        {runningOthers.map((p) => (
          <DockItem
            key={p.id}
            icon={p.icon}
            label={p.title}
            running
            onClick={() => launchPrototype(p.id)}
          />
        ))}
      </div>
    </nav>
  )
}

interface DockItemProps {
  icon: string
  label: string
  running: boolean
  onClick: () => void
}

function DockItem({ icon, label, running, onClick }: DockItemProps) {
  const { t } = useMotion()
  return (
    <motion.button
      className={styles.item}
      onClick={onClick}
      title={label}
      aria-label={label}
      whileHover={{ scale: 1.2, y: -6 }}
      whileTap={{ scale: 0.92 }}
      transition={t.spring.snappy}
    >
      <span className={styles.icon}>{icon}</span>
      {running && <span className={styles.indicator} />}
    </motion.button>
  )
}
