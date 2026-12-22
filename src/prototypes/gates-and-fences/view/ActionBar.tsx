import styles from '../gates.module.css'

export function ActionBar(p: {
  gateLeft: boolean
  gateArmed: boolean
  canUndo: boolean
  showUndo: boolean
  onGate: () => void
  onUndo: () => void
}) {
  return (
    <div className={styles.actionBar}>
      <button type="button" className={styles.action} aria-pressed={p.gateArmed} disabled={!p.gateLeft} onClick={p.onGate}>
        Gate
      </button>
      {p.showUndo && (
        <button type="button" className={styles.action} disabled={!p.canUndo} onClick={p.onUndo}>
          Undo
        </button>
      )}
    </div>
  )
}
