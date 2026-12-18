import { useState } from 'react'
import { AppearancePanel } from './AppearancePanel'
import styles from './SettingsApp.module.css'

type SettingsSection = 'appearance' | 'system' | 'about'

const sections: { id: SettingsSection; label: string; icon: string }[] = [
  { id: 'appearance', label: 'Appearance', icon: '🎨' },
  { id: 'system',     label: 'System',     icon: '⚙️' },
  { id: 'about',      label: 'About',      icon: 'ℹ️' },
]

export function SettingsApp({ windowId: _ }: { windowId: string }) {
  const [active, setActive] = useState<SettingsSection>('appearance')

  return (
    <div className={styles.root}>
      <nav className={styles.nav}>
        {sections.map((s) => (
          <button
            key={s.id}
            className={`${styles.navItem} ${active === s.id ? styles.active : ''}`}
            onClick={() => setActive(s.id)}
          >
            <span className={styles.navIcon}>{s.icon}</span>
            {s.label}
          </button>
        ))}
      </nav>

      <main className={styles.panel}>
        {active === 'appearance' && <AppearancePanel />}
        {active === 'system' && <PlaceholderPanel title="System" />}
        {active === 'about' && <AboutPanel />}
      </main>
    </div>
  )
}

function PlaceholderPanel({ title }: { title: string }) {
  return (
    <div className={styles.placeholder}>
      <span>{title} settings — coming in Phase 2</span>
    </div>
  )
}

function AboutPanel() {
  return (
    <div className={styles.about}>
      <div className={styles.aboutLogo}>OZ</div>
      <h2 className={styles.aboutName}>OZ-UI</h2>
      <p className={styles.aboutDesc}>Data Intelligence Command Center</p>
      <p className={styles.aboutVersion}>Phase 1.0 · Built with React + Vite + Zustand</p>
    </div>
  )
}
