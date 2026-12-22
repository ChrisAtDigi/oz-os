import { useState } from 'react'
import { FARMER_COLOURS, type FarmerColour, type Size } from '../config'
import type { Level } from '../core/computer'
import type { Mode } from '../core/match'
import type { Record3 } from '../core/save'
import styles from '../gates.module.css'

type Step = 'mode' | 'level' | 'colours' | 'size'

const LEVELS: { level: Level; name: string; line: string }[] = [
  { level: 'lamb', name: 'Lamb', line: 'Easy and gentle' },
  { level: 'sheepdog', name: 'Sheepdog', line: 'Careful, but fair' },
  { level: 'fox', name: 'Fox', line: 'Tricky! Plans ahead' },
]
const SIZES: { size: Size; name: string }[] = [
  { size: 'small', name: 'Small' },
  { size: 'medium', name: 'Medium' },
  { size: 'large', name: 'Large' },
]
const COLOUR_KEYS = Object.keys(FARMER_COLOURS) as FarmerColour[]
const label = (c: FarmerColour) => c.charAt(0).toUpperCase() + c.slice(1)

const beaten = (n: number) => (n === 1 ? 'Beaten once' : `Beaten ${n} times`)

export function Title(p: {
  resumable: boolean
  largeFits: boolean
  record: Record<Level, Record3>
  onStart: (o: { mode: Mode; size: Size; colours: [FarmerColour, FarmerColour] }) => void
  onResume: () => void
  /** Open at a later step (for tests and screenshots). */
  startAt?: Step
}) {
  const [step, setStep] = useState<Step>(p.startAt ?? 'mode')
  const [mode, setMode] = useState<Mode>({ kind: 'two' })
  const [first, setFirst] = useState<FarmerColour | null>(null)
  const [second, setSecond] = useState<FarmerColour | null>(null)
  const [size, setSize] = useState<Size>('medium')

  const computer = mode.kind === 'computer'
  // The colour step is "Pip" until Pip has picked, then (two players) "Moss".
  const pickingMoss = !computer && first !== null && step === 'colours'

  const back = () => {
    if (step === 'size') {
      setSize('medium')
      setFirst(null)
      setSecond(null)
      setStep('colours')
    } else if (step === 'colours') {
      if (pickingMoss) {
        setFirst(null)
      } else setStep(computer ? 'level' : 'mode')
    } else if (step === 'level') setStep('mode')
  }

  const pickColour = (c: FarmerColour) => {
    if (computer) {
      const rival = COLOUR_KEYS.find((k) => k !== c) as FarmerColour
      setFirst(c)
      setSecond(rival)
      setStep('size')
    } else if (first === null) {
      setFirst(c)
    } else {
      setSecond(c)
      setStep('size')
    }
  }

  const play = () => {
    const a = first ?? COLOUR_KEYS[0]
    const b = second ?? (COLOUR_KEYS.find((k) => k !== a) as FarmerColour)
    p.onStart({ mode, size, colours: [a, b] })
  }

  return (
    <div className={styles.title}>
      <h2 className={styles.titleHeading}>Gates and Fences</h2>

      {step === 'mode' && (
        <div className={styles.choices}>
          {p.resumable && (
            <button type="button" className={styles.choice} data-primary="true" onClick={p.onResume}>
              Carry on
            </button>
          )}
          <button
            type="button"
            className={styles.choice}
            onClick={() => {
              setMode({ kind: 'computer', level: 'lamb' })
              setStep('level')
            }}
          >
            Play the computer
          </button>
          <button
            type="button"
            className={styles.choice}
            onClick={() => {
              setMode({ kind: 'two' })
              setStep('colours')
            }}
          >
            Two players
          </button>
        </div>
      )}

      {step === 'level' && (
        <div className={styles.choices}>
          {LEVELS.map((l) => {
            const wins = p.record[l.level].won
            return (
              <button
                key={l.level}
                type="button"
                className={styles.choice}
                onClick={() => {
                  setMode({ kind: 'computer', level: l.level })
                  setStep('colours')
                }}
              >
                <span>{l.name}</span>
                <span className={styles.choiceLine}>{l.line}</span>
                {wins > 0 && <span className={styles.choiceLine}>{beaten(wins)}</span>}
              </button>
            )
          })}
        </div>
      )}

      {step === 'colours' && (
        <>
          <p className={styles.prompt}>{computer || !pickingMoss ? "Pick Pip's colour" : "Pick Moss's colour"}</p>
          <div className={styles.choices} data-row="true">
            {COLOUR_KEYS.map((c) => (
              <button
                key={c}
                type="button"
                className={styles.choice}
                disabled={pickingMoss && c === first}
                style={{ ['--gf-farmer' as string]: FARMER_COLOURS[c] }}
                onClick={() => pickColour(c)}
              >
                <span className={styles.swatch} aria-hidden="true" />
                <span>{label(c)}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 'size' && (
        <>
          <div className={styles.choices} data-row="true">
            {SIZES.map((s) => {
              const blocked = s.size === 'large' && !p.largeFits
              return (
                <button
                  key={s.size}
                  type="button"
                  className={styles.choice}
                  aria-pressed={size === s.size}
                  disabled={blocked}
                  onClick={() => setSize(s.size)}
                >
                  {s.name}
                </button>
              )
            })}
          </div>
          {!p.largeFits && <p className={styles.hint}>Needs a bigger screen</p>}
          <p className={styles.hint}>Save your gate for the end!</p>
          <button type="button" className={styles.choice} data-primary="true" onClick={play}>
            Play
          </button>
        </>
      )}

      {step !== 'mode' && (
        <button type="button" className={styles.backButton} onClick={back}>
          Back
        </button>
      )}
    </div>
  )
}
