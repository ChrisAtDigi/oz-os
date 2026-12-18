import { TopSystemBar } from './TopSystemBar/TopSystemBar'
import { Dock } from './Dock/Dock'
import { WindowManager } from './WindowManager/WindowManager'
import styles from './Desktop.module.css'

export function Desktop() {
  return (
    <div className={styles.desktop}>
      {/* OS Wallpaper */}
      <div className={styles.wallpaper} />

      {/* OS Chrome */}
      <TopSystemBar />

      {/* Window layer */}
      <main className={styles.workspace} data-oz-workspace>
        <WindowManager />
      </main>

      {/* Dock */}
      <Dock />
    </div>
  )
}
