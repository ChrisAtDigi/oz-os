import { useEffect, useRef, useState } from 'react'
import { useFluidScene, type FluidConfig } from '../../effects/fluid-grid'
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

  return <div ref={host} className={styles.fluid} data-oz-wallpaper aria-hidden="true" />
}
