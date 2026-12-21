import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { motion } from 'framer-motion'
import { useOnClickOutside } from '../../hooks/useOnClickOutside'
import { useMotion, useMotionStore, useSystemReducedMotion } from '../../motion'
import { useTheme } from '../../themes/ThemeProvider'
import { familyOf, themeById, themeFamilies, type Appearance } from '../../themes/tokens'
import { useVibe } from '../../vibes/VibeProvider'
import { vibes, type VibeId } from '../../vibes/types'
import { useThemeStore } from '../../stores/themeStore'
import { useWallpaperStore, wallpapers, type WallpaperId } from '../../stores/wallpaperStore'
import { useDisplayStore, MIN_BRIGHTNESS } from '../../stores/displayStore'
import { useWindowStore } from '../../stores/windowStore'
import { launchPrototype } from '../launch'
import { useFrameRate } from './useFrameRate'
import styles from './ControlCenter.module.css'

interface Props {
  id: string
  onClose: () => void
  /** The top-bar button that opens this panel; presses on it are left to its own toggle. */
  triggerRef: RefObject<HTMLButtonElement | null>
}

const VIBE_SHORT: Record<VibeId, string> = { gnome: 'GNOME', tiles: 'Tiles', macos: 'macOS', clay: 'Clay' }
const APPEARANCES: { id: Appearance; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]
const WALLPAPER_SHORT: Record<WallpaperId, string> = { theme: 'Gradient', pulse: 'Pulse', 'fluid-grid': 'Fluid grid' }

export function ControlCenterDropdown({ id, onClose, triggerRef }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useOnClickOutside(ref, onClose, [triggerRef])
  const { tokens, t } = useMotion()

  // Escape closes the panel and hands focus back to its button.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      onClose()
      triggerRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, triggerRef])

  // Move focus into the panel when it opens, so the keyboard can reach it.
  useEffect(() => {
    ref.current?.focus()
  }, [])

  return (
    <motion.div
      ref={ref}
      id={id}
      role="dialog"
      aria-label="Control Center"
      tabIndex={-1}
      className={styles.panel}
      style={{ transformOrigin: 'top right' }}
      initial={{ opacity: 0, scale: tokens.popScale }}
      animate={{ opacity: 1, scale: 1, transition: t.base }}
      exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
    >
      <ThemeRow />
      <AppearanceRow />
      <VibeRow />
      <BackgroundRow />

      <div className={styles.divider} />

      <ReduceMotionRow />
      <BrightnessRow />

      <div className={styles.divider} />

      <footer className={styles.footer}>
        <Stats />
        <button
          className={styles.link}
          onClick={() => {
            launchPrototype('settings')
            onClose()
          }}
        >
          All settings
        </button>
      </footer>
    </motion.div>
  )
}

/* ---------- Rows ---------- */

function ThemeRow() {
  const { themeId, activeThemeId, setTheme } = useTheme()
  const custom = useThemeStore((s) => s.customVars)
  const current = custom ? 'Custom' : (themeById(activeThemeId)?.label ?? '')
  const family = familyOf(themeId)

  return (
    <Row label="Theme" value={current}>
      <div className={styles.swatches} role="radiogroup" aria-label="Colour theme">
        {themeFamilies.map((th) => {
          const selected = !custom && th.id === family
          return (
            <button
              key={th.id}
              role="radio"
              aria-checked={selected}
              aria-label={th.label}
              title={th.label}
              className={`${styles.swatch} ${selected ? styles.swatchOn : ''}`}
              style={{
                background: `linear-gradient(135deg, ${th.vars['--color-bg']} 50%, ${th.vars['--color-accent']} 50%)`,
              }}
              onClick={() => setTheme(th.id)}
            />
          )
        })}
      </div>
    </Row>
  )
}

/** Light / Dark / System, shown only for a theme that comes in both. */
function AppearanceRow() {
  const { themeId, appearance, setAppearance } = useTheme()
  if (!themeById(themeId)?.pair) return null
  return (
    <Row label="Appearance">
      <Segmented label="Appearance" value={appearance} options={APPEARANCES} onChange={setAppearance} />
    </Row>
  )
}

function VibeRow() {
  const { vibeId, setVibe } = useVibe()
  return (
    <Row label="Vibe">
      <Segmented
        label="Interface vibe"
        value={vibeId}
        options={vibes.map((v) => ({ id: v.id, label: VIBE_SHORT[v.id], title: v.label }))}
        onChange={setVibe}
      />
    </Row>
  )
}

function BackgroundRow() {
  const wallpaperId = useWallpaperStore((s) => s.wallpaperId)
  const interactive = useWallpaperStore((s) => s.interactive)
  const setWallpaper = useWallpaperStore((s) => s.setWallpaper)
  const setInteractive = useWallpaperStore((s) => s.setInteractive)
  const live = wallpapers.find((w) => w.id === wallpaperId)?.live ?? false

  return (
    <>
      <Row label="Background">
        <Segmented
          label="Desktop background"
          value={wallpaperId}
          options={wallpapers.map((w) => ({ id: w.id, label: WALLPAPER_SHORT[w.id], title: w.description }))}
          onChange={setWallpaper}
        />
      </Row>
      {live && (
        <SwitchRow label="Stir with cursor" checked={interactive} onChange={setInteractive} indent />
      )}
    </>
  )
}

function ReduceMotionRow() {
  const system = useSystemReducedMotion()
  const forced = useMotionStore((s) => s.forceReducedMotion)
  const setForced = useMotionStore((s) => s.setForceReducedMotion)

  return (
    <SwitchRow
      label="Reduce motion"
      hint={system ? 'Your system asks for less motion' : undefined}
      checked={system || forced}
      disabled={system}
      onChange={setForced}
    />
  )
}

function BrightnessRow() {
  const brightness = useDisplayStore((s) => s.brightness)
  const setBrightness = useDisplayStore((s) => s.setBrightness)
  const percent = Math.round(brightness * 100)

  return (
    <Row label="Brightness" value={`${percent}%`}>
      <input
        type="range"
        className={styles.slider}
        min={MIN_BRIGHTNESS * 100}
        max={100}
        step={1}
        value={percent}
        aria-label="Brightness"
        aria-valuetext={`${percent}%`}
        onChange={(e) => setBrightness(Number(e.target.value) / 100)}
      />
    </Row>
  )
}

function Stats() {
  const fps = useFrameRate()
  const windows = useWindowStore((s) => s.windows.length)
  return (
    <div className={styles.stats} aria-live="off">
      <span className={styles.stat}>{fps === null ? '– fps' : `${fps} fps`}</span>
      <span className={styles.stat}>
        {windows} {windows === 1 ? 'window' : 'windows'}
      </span>
    </div>
  )
}

/* ---------- Building blocks ---------- */

function Row({ label, value, children }: { label: string; value?: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <div className={styles.rowHead}>
        <span className={styles.rowLabel}>{label}</span>
        {value && <span className={styles.rowValue}>{value}</span>}
      </div>
      {children}
    </div>
  )
}

interface SegmentedOption<T extends string> {
  id: T
  label: string
  title?: string
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: SegmentedOption<T>[]
  onChange: (id: T) => void
}) {
  return (
    <div className={styles.segmented} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={o.id === value}
          title={o.title}
          className={`${styles.segment} ${o.id === value ? styles.segmentOn : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function SwitchRow({
  label,
  hint,
  checked,
  disabled = false,
  indent = false,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
  indent?: boolean
  onChange: (on: boolean) => void
}) {
  const hintId = useId()
  return (
    <div className={`${styles.switchRow} ${indent ? styles.indent : ''}`}>
      <div className={styles.switchText}>
        <span className={styles.rowLabel}>{label}</span>
        {hint && (
          <span id={hintId} className={styles.hint}>
            {hint}
          </span>
        )}
      </div>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={hint ? hintId : undefined}
        disabled={disabled}
        className={`${styles.switch} ${checked ? styles.switchOn : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className={styles.switchThumb} />
      </button>
    </div>
  )
}
