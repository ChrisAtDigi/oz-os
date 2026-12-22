import { useDeviceStore, type DeviceSetting } from '../../stores/deviceStore'
import { isTouchLike, useDeviceMode } from '../../os/useDeviceMode'
import styles from './AppearancePanel.module.css'

const OPTIONS: { id: DeviceSetting; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'desktop', label: 'Desktop' },
]

export function SystemPanel() {
  const setting = useDeviceStore((s) => s.setting)
  const setSetting = useDeviceStore((s) => s.setSetting)
  const mode = useDeviceMode()
  const detected = isTouchLike() ? 'a touchscreen' : 'a mouse or trackpad'

  return (
    <div className={styles.root}>
      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Device mode</h3>
        <p className={styles.sectionDesc}>
          Tablet mode opens everything full screen, makes the window buttons easier to tap and adds a
          bar along the bottom with Back, Home, open windows and Pause. Auto picks tablet mode on a
          touchscreen.
        </p>
        <div className={styles.appearance} role="radiogroup" aria-label="Device mode">
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={setting === o.id}
              className={`${styles.appearanceOption} ${setting === o.id ? styles.appearanceOn : ''}`}
              onClick={() => setSetting(o.id)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className={styles.sectionDesc}>
          {setting === 'auto'
            ? `This device has ${detected}, so it's in ${mode} mode.`
            : `Running in ${mode} mode.`}
        </p>
      </section>
    </div>
  )
}
