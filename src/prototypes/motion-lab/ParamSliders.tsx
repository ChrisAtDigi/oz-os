import { useCardParams, useParamsStore } from './cards/paramsStore'
import type { CardManifest } from './cards/types'
import styles from './MotionLab.module.css'

/** Sliders for the numbers one card owns, shown in its focus view. */
export function ParamSliders({ card, onClose }: { card: CardManifest; onClose: () => void }) {
  const values = useCardParams(card)
  const setParam = useParamsStore((s) => s.setParam)
  const resetCard = useParamsStore((s) => s.resetCard)
  const defs = card.params ?? []

  return (
    <div className={styles.tune}>
      <div className={styles.tuneHead}>
        <span className={styles.tuneTitle}>This card</span>
        <span className={styles.tuneHint}>Before stays fixed. After follows these and the global tokens.</span>
      </div>

      {defs.length === 0 && (
        <p className={styles.tuneNone}>
          This card has no values of its own. It follows the global tokens in the tuning panel.
        </p>
      )}

      {defs.map((p) => (
        <label key={p.key} className={styles.slider}>
          <span className={styles.sliderLabel}>{p.label}</span>
          <input
            type="range"
            min={p.min}
            max={p.max}
            step={p.step}
            value={values[p.key]}
            onChange={(e) => setParam(card.id, p.key, Number(e.target.value))}
          />
          <span className={styles.sliderValue}>
            {values[p.key]}
            {p.unit ?? ''}
          </span>
        </label>
      ))}

      <div className={styles.tuneActions}>
        {defs.length > 0 && (
          <button className={styles.textButton} onClick={() => resetCard(card.id)}>
            Reset to spec
          </button>
        )}
        <button className={styles.textButton} onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}
