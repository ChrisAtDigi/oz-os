import { useState } from 'react'
import { derivePalette, hsbToHex, readableOn } from '../../../colour-tool/colour'
import type { CardManifest } from '../types'
import styles from './palette.module.css'

const LABELS = ['main', 'accent', 'light', 'dark'] as const

/** A pocket version of the Colour Tool: drag the hue, watch all four follow. */
function PalettePreview() {
  const [hue, setHue] = useState(175)
  const palette = derivePalette({ h: hue, s: 80, b: 70 })

  return (
    <div className={styles.root}>
      <div className={styles.row}>
        {LABELS.map((key) => (
          <span
            key={key}
            className={styles.pill}
            style={{ background: hsbToHex(palette[key]), color: readableOn(palette[key]) }}
          >
            <b>{key}</b>
            <code>{hsbToHex(palette[key])}</code>
          </span>
        ))}
      </div>
      <label className={styles.hue}>
        <span>Main hue {hue}°</span>
        <input
          type="range"
          min={0}
          max={359}
          value={hue}
          onChange={(e) => setHue(Number(e.target.value))}
          style={{ accentColor: hsbToHex(palette.main) }}
        />
      </label>
    </div>
  )
}

const card: CardManifest = {
  id: 'golden-palette',
  entries: [{ number: '1', section: 'colour' }],
  title: 'Golden colour ratio',
  principle: 'Pick one main colour; Accent, Light and Dark are derived from it.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'colour-tool',
  Demo: PalettePreview,
}

export default card
