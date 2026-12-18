import * as THREE from 'three'
import { flatMaterial } from '../../appliance-defiance/render/parts'
import { onTwos } from '../../appliance-defiance/render/timing'
import type { BugKind, GameState } from '../sim/types'
import type { Shade } from './light'

/**
 * Glow-bugs: little fireflies hovering over the floor, a dark body with pale
 * wings and a glowing tail, and a soft pool of light under each. They show
 * faintly just outside the snake's light, so one can be glimpsed in the dark.
 * Four instanced meshes for every bug in the cave.
 */

export const BUG_COLOURS: Record<BugKind, number> = {
  small: 0xd6ff6e,
  big: 0xffc23d,
  heart: 0xff7aa8,
}

const BODY = 0x2b2440
const WING = 0xe8e4ff
const FPS = 12
/** How big each kind is drawn, and its glow pool, in cells. */
const SIZE: Record<BugKind, number> = { small: 1, big: 1.45, heart: 1.25 }
const POOL: Record<BugKind, number> = { small: 2, big: 3, heart: 2.6 }
/** How far past the glow's edge a bug can still be glimpsed, in cells, and how faintly. */
const FAINT = { reach: 2.5, level: 0.4 }
/** Hovering height and bob (smaller under reduced motion), and the slow tail pulse (steady under reduced motion). */
const HOVER = { y: 0.38, bob: 0.07, bobReduced: 0.02, rate: 0.9, pulse: 0.35, pulseRate: 0.8 }

export interface Bugs {
  group: THREE.Group
  resize(w: number, h: number): void
  update(state: GameState, shade: Shade, head: { x: number; y: number }, now: number, reduced: boolean): void
  dispose(): void
}

export function createBugs(glow: THREE.Texture): Bugs {
  const group = new THREE.Group()
  const bodyGeometry = new THREE.BoxGeometry(0.2, 0.14, 0.26)
  const wingGeometry = new THREE.BoxGeometry(0.42, 0.02, 0.14)
  const tailGeometry = new THREE.BoxGeometry(0.17, 0.15, 0.17).translate(0, 0, 0.2)
  const poolGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const bodyMaterial = flatMaterial(BODY)
  const wingMaterial = new THREE.MeshBasicMaterial({ color: WING, transparent: true, opacity: 0.7 })
  const tailMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const poolMaterial = new THREE.MeshBasicMaterial({
    map: glow,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })

  let body: THREE.InstancedMesh | null = null
  let wings: THREE.InstancedMesh | null = null
  let tail: THREE.InstancedMesh | null = null
  let pool: THREE.InstancedMesh | null = null
  let boardW = 0
  let boardH = 0
  const matrix = new THREE.Matrix4()
  const spot = new THREE.Vector3()
  const scale = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const colour = new THREE.Color()

  function drop() {
    for (const mesh of [body, wings, tail, pool]) if (mesh) (group.remove(mesh), mesh.dispose())
    body = wings = tail = pool = null
  }

  return {
    group,

    resize(w, h) {
      drop()
      boardW = w
      boardH = h
      // More than any cave places: every bug kind plus spare.
      const capacity = 128
      body = new THREE.InstancedMesh(bodyGeometry, bodyMaterial, capacity)
      wings = new THREE.InstancedMesh(wingGeometry, wingMaterial, capacity)
      tail = new THREE.InstancedMesh(tailGeometry, tailMaterial, capacity)
      pool = new THREE.InstancedMesh(poolGeometry, poolMaterial, capacity)
      pool.renderOrder = 2
      for (const mesh of [body, wings, tail, pool]) {
        mesh.count = 0
        mesh.frustumCulled = false
        group.add(mesh)
      }
    },

    update(state, shade, head, now, reduced) {
      const w = state.wild
      if (!w || !body || !wings || !tail || !pool) return
      const t = onTwos(now, FPS)
      let n = 0
      for (let b = 0; b < w.bugs.length && n < 128; b++) {
        const bug = w.bugs[b]
        const { x, y } = bug.cell
        const dx = x - head.x
        const dy = y - head.y
        const d = Math.sqrt(dx * dx + dy * dy)
        const lit = shade.light[y * boardW + x] ?? 0
        const glimpse = FAINT.level * Math.min(1, Math.max(0, (w.glow + FAINT.reach - d) / 1.5))
        const seen = Math.max(lit, glimpse)
        if (seen < 0.02) continue

        // Each bug keeps its own phase, from where it sits.
        const phase = (x * 0.37 + y * 0.61) % 1
        const bob = (reduced ? HOVER.bobReduced : HOVER.bob) * Math.sin((t * HOVER.rate + phase) * Math.PI * 2)
        const pulse = reduced ? 1 : 1 - HOVER.pulse * (0.5 + 0.5 * Math.sin((t * HOVER.pulseRate + phase) * Math.PI * 2))
        const s = SIZE[bug.kind]
        spot.set(x - (boardW - 1) / 2, HOVER.y + bob, y - (boardH - 1) / 2)
        quat.setFromAxisAngle(up, phase * Math.PI * 2)
        matrix.compose(spot, quat, scale.set(s, s, s))
        body.setMatrixAt(n, matrix)
        tail.setMatrixAt(n, matrix)
        // Wings flutter on twos: two drawings.
        const flap = reduced ? 1 : Math.floor(t * 8 + phase * 2) % 2 === 0 ? 1 : 0.55
        matrix.compose(spot.setY(spot.y + 0.08), quat, scale.set(s * flap, s, s))
        wings.setMatrixAt(n, matrix)
        spot.setY(0.03)
        const p = POOL[bug.kind]
        matrix.compose(spot, quat.identity(), scale.set(p, 1, p))
        pool.setMatrixAt(n, matrix)

        // Fully coloured in the light; just the tail's glow when only glimpsed.
        colour.setHex(BUG_COLOURS[bug.kind]).multiplyScalar(Math.max(0.35, seen) * pulse)
        tail.setColorAt(n, colour)
        colour.setHex(BUG_COLOURS[bug.kind]).multiplyScalar(0.8 * seen * pulse)
        pool.setColorAt(n, colour)
        // Body and wings take colour only in the light; in the dark they are shadows round the glowing tail.
        colour.setScalar(Math.min(1, lit * 1.3))
        body.setColorAt(n, colour)
        wings.setColorAt(n, colour)
        n++
      }
      for (const mesh of [body, wings, tail, pool]) {
        mesh.count = n
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    },

    dispose() {
      drop()
      for (const g of [bodyGeometry, wingGeometry, tailGeometry, poolGeometry]) g.dispose()
      for (const m of [bodyMaterial, wingMaterial, tailMaterial, poolMaterial]) m.dispose()
    },
  }
}
