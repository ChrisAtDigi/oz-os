import styles from './ComingSoon.module.css'

interface ComingSoonProps {
  icon: string
  title: string
  /** One or two sentences on what the game will be. */
  pitch: string
  /** Short notes on where the planning stands. */
  notes: string[]
}

/** A placeholder window for a game that is still being planned. */
export function ComingSoon({ icon, title, pitch, notes }: ComingSoonProps) {
  return (
    <div className={styles.root}>
      <div className={styles.card}>
        <span className={styles.icon} aria-hidden>
          {icon}
        </span>
        <p className={styles.badge}>Coming soon</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.pitch}>{pitch}</p>
        <ul className={styles.notes}>
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
