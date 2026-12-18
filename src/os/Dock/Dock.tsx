import { motion } from 'framer-motion'
import { useAppsStore } from '../../stores/appsStore'
import { useWindowStore } from '../../stores/windowStore'
import { useMotion } from '../../motion'
import styles from './Dock.module.css'

export function Dock() {
  const { apps } = useAppsStore()
  const { windows, openWindow } = useWindowStore()

  const pinnedApps = apps.filter((a) => a.pinned)

  function launch(appId: string) {
    const app = apps.find((a) => a.id === appId)
    if (!app) return
    openWindow({
      appId: app.id,
      title: app.label,
      width: app.defaultWidth,
      height: app.defaultHeight,
    })
  }

  return (
    <nav className={styles.dockWrapper} aria-label="App Dock">
      <div className={styles.dock} data-vibe-dock>
        {pinnedApps.map((app) => {
          const isRunning = windows.some((w) => w.appId === app.id)
          return (
            <DockItem
              key={app.id}
              icon={app.icon}
              label={app.label}
              running={isRunning}
              onClick={() => launch(app.id)}
            />
          )
        })}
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
      whileHover={{ scale: 1.2, y: -6 }}
      whileTap={{ scale: 0.92 }}
      transition={t.spring.snappy}
    >
      <span className={styles.icon}>{icon}</span>
      {running && <span className={styles.indicator} />}
    </motion.button>
  )
}
