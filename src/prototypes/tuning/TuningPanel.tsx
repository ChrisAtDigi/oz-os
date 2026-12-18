import {
  SLOW_MOTION_FACTOR,
  curveMeta,
  defaultTokens,
  tokenMeta,
  useMotionStore,
  useSystemReducedMotion,
  type Bezier,
} from '../../motion'
import type { PrototypeProps } from '../manifest'
import styles from './TuningPanel.module.css'

export function TuningPanel(_: PrototypeProps) {
  const tokens = useMotionStore((s) => s.tokens)
  const slowMotion = useMotionStore((s) => s.slowMotion)
  const forced = useMotionStore((s) => s.forceReducedMotion)
  const { setToken, setCurve, setSlowMotion, setForceReducedMotion, resetTokens } = useMotionStore()
  const systemReduced = useSystemReducedMotion()

  const changed = JSON.stringify(tokens) !== JSON.stringify(defaultTokens)

  return (
    <div className={styles.root}>
      <section className={styles.section}>
        <h2 className={styles.heading}>Inspect</h2>
        <Switch
          label="Slow motion"
          hint={`UI animation plays ${SLOW_MOTION_FACTOR}× slower. Physics and 3D effects are not affected.`}
          checked={slowMotion}
          onChange={setSlowMotion}
        />
        <Switch
          label="Reduce motion"
          hint={
            systemReduced
              ? 'Your system already asks for reduced motion, so it is on.'
              : 'Preview the reduced-motion fallback of every animation.'
          }
          checked={forced || systemReduced}
          disabled={systemReduced}
          onChange={setForceReducedMotion}
        />
      </section>

      <section className={styles.section}>
        <div className={styles.headingRow}>
          <h2 className={styles.heading}>Global tokens</h2>
          <button className={styles.reset} onClick={resetTokens} disabled={!changed}>
            Reset
          </button>
        </div>

        {tokenMeta.map((m) => (
          <label key={m.key} className={styles.row}>
            <span className={styles.label}>
              {m.label}
              <code className={styles.var}>{m.cssVar}</code>
            </span>
            <input
              type="range"
              min={m.min}
              max={m.max}
              step={m.step}
              value={tokens[m.key]}
              onChange={(e) => setToken(m.key, Number(e.target.value))}
            />
            <span className={`${styles.value} ${tokens[m.key] !== defaultTokens[m.key] ? styles.changed : ''}`}>
              {tokens[m.key]}
              {m.unit}
            </span>
          </label>
        ))}

        {curveMeta.map((m) => (
          <div key={m.key} className={styles.curve}>
            <span className={styles.label}>
              {m.label}
              <code className={styles.var}>{m.cssVar}</code>
            </span>
            <div className={styles.curveInputs}>
              {tokens[m.key].map((n, i) => (
                <input
                  key={i}
                  type="number"
                  step={0.01}
                  min={i % 2 === 0 ? 0 : -1}
                  max={i % 2 === 0 ? 1 : 2}
                  value={n}
                  aria-label={`${m.label} control point ${i + 1}`}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    if (!Number.isFinite(v)) return
                    const next = [...tokens[m.key]] as Bezier
                    // x values of a cubic-bezier must stay within 0–1.
                    next[i] = i % 2 === 0 ? Math.min(1, Math.max(0, v)) : v
                    setCurve(m.key, next)
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </section>

      <p className={styles.note}>
        Values that belong to a single card are tuned in that card’s focus view (⤢) in the Motion Lab.
      </p>
    </div>
  )
}

interface SwitchProps {
  label: string
  hint: string
  checked: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}

function Switch({ label, hint, checked, disabled, onChange }: SwitchProps) {
  return (
    <label className={`${styles.switchRow} ${disabled ? styles.disabled : ''}`}>
      <span>
        <span className={styles.switchLabel}>{label}</span>
        <span className={styles.hint}>{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}
