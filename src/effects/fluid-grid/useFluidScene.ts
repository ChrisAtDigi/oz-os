import { useEffect, useRef, useState, type RefObject } from 'react'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { DARK_SURFACE, FluidScene, type FluidConfig, type FluidSurface } from './scene'

interface Options {
  /** Size of the host in CSS px. */
  width: number
  height: number
  /** Run the loop. False stops it completely (hidden, covered, scrolled away). */
  active: boolean
  /** Show one still frame and ignore the pointer. */
  reduced: boolean
  /** Settings for this host. Read once, when the scene is made. */
  overrides?: Partial<FluidConfig>
  /** Class for the canvas the hook adds to the host. */
  canvasClassName?: string
  /** Draw on black (default) or as ink on a light page. Can change at any time. */
  surface?: FluidSurface
}

/**
 * Put a fluid grid canvas inside `host` and run it. Each mount makes its own
 * canvas and WebGL context, so StrictMode's second mount never reuses one the
 * first has thrown away. `failed` is true when WebGL2 is unavailable.
 */
export function useFluidScene(host: RefObject<HTMLElement | null>, options: Options) {
  const { width, height, active, reduced, canvasClassName } = options
  const scene = useRef<FluidScene | null>(null)
  const overrides = useRef(options.overrides)
  const surface = options.surface ?? DARK_SURFACE
  const surfaceRef = useRef(surface)
  surfaceRef.current = surface
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = host.current
    if (!el) return
    const canvas = document.createElement('canvas')
    if (canvasClassName) canvas.className = canvasClassName
    canvas.setAttribute('aria-hidden', 'true')
    el.prepend(canvas)
    let made: FluidScene | null = null
    try {
      made = new FluidScene(canvas, overrides.current)
      made.setSurface(surfaceRef.current)
    } catch (err) {
      console.warn('[fluid-grid]', err)
      setFailed(true)
    }
    scene.current = made
    return () => {
      scene.current = null
      made?.dispose()
      canvas.remove()
    }
  }, [host, canvasClassName])

  // Size, and the still frame when motion is reduced.
  useEffect(() => {
    const s = scene.current
    if (!s || width <= 0 || height <= 0) return
    s.resize(width, height, window.devicePixelRatio || 1)
    if (reduced) s.still()
    else s.draw()
  }, [width, height, reduced])

  // Light or dark changed: redraw now, so a paused or still background follows too.
  const [r, g, b] = surface.background
  useEffect(() => {
    const s = scene.current
    if (!s) return
    s.setSurface({ light: surface.light, background: [r, g, b] })
    s.draw()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surface.light, r, g, b])

  useFrameLoop((dt) => scene.current?.frame(dt), active && !reduced && !failed)

  return { scene, failed }
}
