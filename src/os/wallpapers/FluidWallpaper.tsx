import { useEffect, useMemo, useRef, useState } from 'react'
import { DARK_SURFACE, hexToRgb, useFluidScene, type FluidConfig, type FluidSurface } from '../../effects/fluid-grid'
import { useTheme } from '../../themes/ThemeProvider'
import { themeById } from '../../themes/tokens'
import { useThemeStore } from '../../stores/themeStore'
import { useReducedMotion } from '../../motion'
import { useWindowStore } from '../../stores/windowStore'
import styles from './wallpaper.module.css'

/** The background is a backdrop: a little calmer than the hero, and it reacts only on bare desktop. */
const WALLPAPER: Partial<FluidConfig> = {
  cellsAcross: 110,
  brightness: 0.85,
  emitterDye: 1.2,
}

/** True when the pointer is over empty desktop, not a window, the dock or the top bar. */
function isBareDesktop(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return target.hasAttribute('data-oz-workspace') || target.closest('[data-oz-wallpaper]') !== null
}

export default function FluidWallpaper({ interactive }: { interactive: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const reduced = useReducedMotion()
  // A maximised window hides the whole desktop, so there is nothing to animate.
  const covered = useWindowStore((s) => s.windows.some((w) => w.state === 'maximized'))

  // Follow the theme: on a light theme (or a theme's light appearance) the
  // grid becomes ink on the theme's own page colour.
  const { activeThemeId } = useTheme()
  const customVars = useThemeStore((s) => s.customVars)
  const theme = themeById(activeThemeId)
  const pageColour = customVars?.['--color-bg'] ?? theme?.vars['--color-bg'] ?? ''
  const light = theme?.mode === 'light'
  const surface = useMemo<FluidSurface>(() => {
    const rgb = light ? hexToRgb(pageColour) : null
    return rgb ? { light: true, background: rgb } : DARK_SURFACE
  }, [light, pageColour])

  useEffect(() => {
    const el = host.current
    if (!el) return
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { scene } = useFluidScene(host, {
    width: size.width,
    height: size.height,
    active: !covered,
    reduced,
    overrides: WALLPAPER,
    canvasClassName: styles.canvas,
    surface,
  })

  // Windows sit above the background, so listen on the window and keep only
  // events whose target is the bare desktop.
  useEffect(() => {
    if (!interactive || reduced) return
    const uv = (e: PointerEvent) => {
      const el = host.current
      if (!el) return null
      const r = el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return null
      return { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height }
    }
    const move = (e: PointerEvent) => {
      const s = scene.current
      if (!s) return
      if (!isBareDesktop(e.target)) {
        s.pointerLeave()
        return
      }
      const p = uv(e)
      if (p) s.pointerMove(p.x, p.y)
    }
    const down = (e: PointerEvent) => {
      if (!isBareDesktop(e.target)) return
      const p = uv(e)
      if (p) scene.current?.pointerDown(p.x, p.y)
    }
    const leave = () => scene.current?.pointerLeave()
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', down, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    window.addEventListener('blur', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('blur', leave)
      scene.current?.pointerLeave()
    }
  }, [interactive, reduced, scene])

  return (
    <div
      ref={host}
      className={styles.fluid}
      style={surface.light ? { background: pageColour } : undefined}
      data-oz-wallpaper
      aria-hidden="true"
    />
  )
}
