import { useRef, type PointerEvent } from 'react'
import { LumenPage, useHeroStage } from '../../hero'
import { useFluidScene } from '../../effects/fluid-grid'
import type { PrototypeProps } from '../manifest'
import styles from './fluid.module.css'

/**
 * The hero: the shared fluid grid at its default settings (see
 * src/effects/fluid-grid/scene.ts for every number), stirred by the cursor.
 */
function FluidField() {
  const stage = useHeroStage()
  const host = useRef<HTMLDivElement>(null)
  const { scene, failed } = useFluidScene(host, {
    width: stage.width,
    height: stage.height,
    active: stage.active,
    reduced: stage.reduced,
    canvasClassName: styles.canvas,
  })

  const toUv = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    return { x: (e.clientX - rect.left) / rect.width, y: 1 - (e.clientY - rect.top) / rect.height }
  }

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = toUv(e)
    if (p && !stage.reduced) scene.current?.pointerMove(p.x, p.y)
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    const p = toUv(e)
    if (p && !stage.reduced) scene.current?.pointerDown(p.x, p.y)
  }

  const onLeave = () => scene.current?.pointerLeave()

  return (
    <div
      ref={host}
      className={styles.field}
      onPointerMove={onMove}
      onPointerDown={onDown}
      onPointerLeave={onLeave}
      onPointerCancel={onLeave}
    >
      {failed && <p className={styles.fallback}>This effect needs WebGL2, which this browser did not provide.</p>}
      <div className={styles.copy}>
        <p className={styles.kicker}>Lumen · motion systems</p>
        <h1 className={styles.headline}>
          Make it <em>flow.</em>
        </h1>
        <p className={styles.sub}>Move across the page. Every idea starts as a ripple; we follow where it goes.</p>
      </div>
    </div>
  )
}

export function FluidGridHero(_props: PrototypeProps) {
  return (
    <LumenPage effect="Fluid grid" trigger="cursor" tone="dark" scrollLength={0} background="#050507">
      <FluidField />
    </LumenPage>
  )
}
