import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useThemeStore } from '../../stores/themeStore'
import type { PrototypeProps } from '../manifest'
import {
  derivePalette,
  hexToHsb,
  hsbToHex,
  paletteToThemeVars,
  readableOn,
  wrapHue,
  type HSB,
  type Palette,
} from './colour'
import styles from './ColourTool.module.css'

/** The main colour shown in the motion spec's demo. */
export const SPEC_MAIN: HSB = { h: 175, s: 80, b: 70 }

const SWATCHES: { key: keyof Palette; label: string; rule: string }[] = [
  { key: 'main', label: 'Main', rule: 'You pick' },
  { key: 'accent', label: 'Accent', rule: 'Hue − 137.5°' },
  { key: 'light', label: 'Light', rule: 'Less saturated, brighter' },
  { key: 'dark', label: 'Dark', rule: 'Brightness × 0.382' },
]

export function ColourTool(_: PrototypeProps) {
  const [main, setMain] = useState<HSB>(SPEC_MAIN)
  const palette = useMemo(() => derivePalette(main), [main])
  const customVars = useThemeStore((s) => s.customVars)
  const setCustomVars = useThemeStore((s) => s.setCustomVars)

  const pageVars = {
    '--p-main': hsbToHex(palette.main),
    '--p-accent': hsbToHex(palette.accent),
    '--p-light': hsbToHex(palette.light),
    '--p-dark': hsbToHex(palette.dark),
    '--p-on-main': readableOn(palette.main),
    '--p-on-accent': readableOn(palette.accent),
    '--p-on-light': readableOn(palette.light),
    '--p-on-dark': readableOn(palette.dark),
  } as CSSProperties

  return (
    <div className={styles.root} style={pageVars}>
      <aside className={styles.controls}>
        <HexInput value={main} onChange={setMain} />
        <Wheel value={main} onChange={setMain} />

        <div className={styles.sliders}>
          <Slider label="Hue" unit="°" max={359} value={main.h} onChange={(h) => setMain({ ...main, h })} />
          <Slider label="Saturation" unit="%" max={100} value={main.s} onChange={(s) => setMain({ ...main, s })} />
          <Slider label="Brightness" unit="%" max={100} value={main.b} onChange={(b) => setMain({ ...main, b })} />
        </div>

        <div className={styles.swatches}>
          {SWATCHES.map(({ key, label, rule }) => {
            const c = palette[key]
            return (
              <div key={key} className={styles.swatch}>
                <span className={styles.chip} style={{ background: hsbToHex(c) }} />
                <span className={styles.swatchText}>
                  <span className={styles.swatchLabel}>
                    {label} <code>{hsbToHex(c)}</code>
                  </span>
                  <span className={styles.swatchRule}>
                    {rule} · H {Math.round(c.h * 10) / 10}° S {Math.round(c.s)}% B {Math.round(c.b)}%
                  </span>
                </span>
              </div>
            )
          })}
        </div>

        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => setCustomVars(paletteToThemeVars(palette))}>
            Apply to OZ
          </button>
          <button className={styles.secondary} onClick={() => setCustomVars(null)} disabled={!customVars}>
            Reset OZ
          </button>
          <button className={styles.secondary} onClick={() => setMain(SPEC_MAIN)}>
            Spec colour
          </button>
        </div>
      </aside>

      <SamplePage />
    </div>
  )
}

function HexInput({ value, onChange }: { value: HSB; onChange: (c: HSB) => void }) {
  const hex = hsbToHex(value)
  const [text, setText] = useState(hex)
  const editing = useRef(false)

  // Follow the wheel and sliders, but not while the field is being typed in.
  useEffect(() => {
    if (!editing.current) setText(hex)
  }, [hex])

  const valid = hexToHsb(text) !== null

  return (
    <label className={styles.hex}>
      <span className={styles.hexChip} style={{ background: hex }} />
      <input
        value={text}
        spellCheck={false}
        aria-label="Main colour, hex"
        aria-invalid={!valid}
        onFocus={() => (editing.current = true)}
        onBlur={() => {
          editing.current = false
          setText(hex)
        }}
        onChange={(e) => {
          setText(e.target.value)
          const parsed = hexToHsb(e.target.value)
          if (parsed) onChange(parsed)
        }}
      />
    </label>
  )
}

/** Hue ring with a saturation/brightness square inside it. */
function Wheel({ value, onChange }: { value: HSB; onChange: (c: HSB) => void }) {
  const ringRef = useRef<HTMLDivElement>(null)
  const squareRef = useRef<HTMLDivElement>(null)

  function drag(e: React.PointerEvent, update: (ev: PointerEvent | React.PointerEvent) => void) {
    e.preventDefault()
    update(e)
    const onMove = (ev: PointerEvent) => update(ev)
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  function setHue(ev: { clientX: number; clientY: number }) {
    const rect = ringRef.current!.getBoundingClientRect()
    const dx = ev.clientX - (rect.left + rect.width / 2)
    const dy = ev.clientY - (rect.top + rect.height / 2)
    // 0° at the top, clockwise, to match the conic gradient.
    onChange({ ...value, h: Math.round(wrapHue((Math.atan2(dx, -dy) * 180) / Math.PI)) })
  }

  function setSB(ev: { clientX: number; clientY: number }) {
    const rect = squareRef.current!.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width))
    const y = Math.min(1, Math.max(0, (ev.clientY - rect.top) / rect.height))
    onChange({ ...value, s: Math.round(x * 100), b: Math.round((1 - y) * 100) })
  }

  return (
    <div className={styles.wheel}>
      <div ref={ringRef} className={styles.ring} onPointerDown={(e) => drag(e, setHue)}>
        <span className={styles.ringThumb} style={{ transform: `rotate(${value.h}deg)` }}>
          <span style={{ background: `hsl(${value.h} 100% 50%)` }} />
        </span>
      </div>
      <div
        ref={squareRef}
        className={styles.square}
        style={{ '--hue': `hsl(${value.h} 100% 50%)` } as CSSProperties}
        onPointerDown={(e) => {
          e.stopPropagation()
          drag(e, setSB)
        }}
      >
        <span
          className={styles.squareThumb}
          style={{ left: `${value.s}%`, top: `${100 - value.b}%`, background: hsbToHex(value) }}
        />
      </div>
    </div>
  )
}

interface SliderProps {
  label: string
  unit: string
  max: number
  value: number
  onChange: (n: number) => void
}

function Slider({ label, unit, max, value, onChange }: SliderProps) {
  return (
    <label className={styles.slider}>
      <span>{label}</span>
      <input type="range" min={0} max={max} step={1} value={Math.round(value)} onChange={(e) => onChange(Number(e.target.value))} />
      <span className={styles.sliderValue}>
        {Math.round(value)}
        {unit}
      </span>
    </label>
  )
}

/** A small fictional landing page, coloured only by the four swatches. */
function SamplePage() {
  return (
    <div className={styles.page}>
      <div className={styles.pageNav}>
        <span className={styles.logo}>
          <i /> Orbit
        </span>
        <span className={styles.links}>
          <span>Product</span>
          <span>Pricing</span>
          <span>Docs</span>
        </span>
        <span className={styles.navCta}>Sign in</span>
      </div>

      <div className={styles.hero}>
        <span className={styles.badge}>New · Autumn release</span>
        <h1>Plan the week in one calm view.</h1>
        <p>Orbit gathers tasks, notes and meetings into a single timeline, so nothing slips between tools.</p>
        <div className={styles.heroButtons}>
          <span className={styles.btnMain}>Get started</span>
          <span className={styles.btnAccent}>Watch the tour</span>
        </div>
      </div>

      <div className={styles.features}>
        {[
          ['Timeline', 'Everything due, in order.'],
          ['Focus', 'Mute the rest for an hour.'],
          ['Review', 'A weekly summary, written for you.'],
        ].map(([title, body]) => (
          <div key={title} className={styles.feature}>
            <i />
            <strong>{title}</strong>
            <span>{body}</span>
          </div>
        ))}
      </div>

      <div className={styles.footer}>
        <span>© Orbit, a made-up product</span>
        <span className={styles.footerLink}>Start free</span>
      </div>
    </div>
  )
}
