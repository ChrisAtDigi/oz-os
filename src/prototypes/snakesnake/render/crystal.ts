import * as THREE from 'three'
import { flatMaterial } from '../../appliance-defiance/render/parts'
import type { GameState } from '../sim/types'
import type { Shade } from './light'
import { easeToward } from './light'

/**
 * Crystals: faceted cool-blue clusters growing out of the rock onto the floor
 * beside it. Dull until the snake brushes past, then they bloom: bright, with
 * a soft blue pool of light round them (the light itself is in `litCells`).
 * Like the rock, a crystal never seen is not drawn, and a remembered one is a
 * pale outline. Three instanced meshes for every crystal in the cave: the
 * shards, their ink hulls and the glow pools.
 */

export const CRYSTAL_COLOURS = {
  /** A crystal not yet lit, in the snake's light. */
  dull: 0x3a64c8,
  /** Lit: icy and bright. */
  bright: 0x6fd6ff,
  /** A faint cool light of their own, so the cave's warm lights do not turn them beige. */
  own: 0x14365c,
  /** The pool of light round a lit crystal. */
  pool: 0x5fc8ff,
  ink: 0x1f1a24,
  dark: 0x0d0b1c,
  sketch: 0xb9b2e8,
}

/** The shards of one cluster: offset along the rock face and out from it (cells), height, width, and lean (radians). */
const SHARDS = [
  { along: 0, out: 0.1, tall: 1.1, wide: 0.52, lean: 0.3 },
  { along: -0.28, out: 0.02, tall: 0.72, wide: 0.4, lean: 0.6 },
  { along: 0.26, out: 0.14, tall: 0.6, wide: 0.36, lean: 0.75 },
]
/** How far the cluster sits from the cell's middle towards the rock it grows from. */
const BASE = 0.28
const OUTLINE = 1.14
/** The bloom: how fast it comes up (per second), and its glow pool's size per cell of `crystalLight` and strength. */
const BLOOM = { rate: 5, poolPerCell: 2.2, pool: 0.85, settled: 0.003 }
/** How strongly a remembered crystal's outline shows. */
const SKETCH = 0.6
/** Most crystals a cave holds (config gives 2 + cave / 2; caves stop growing). */
const CAPACITY = 40

export interface Crystals {
  group: THREE.Group
  /** Lay out a new cave's crystals. */
  build(state: GameState): void
  /** Colour and pose them; returns whether a bloom is still coming up. */
  update(state: GameState, shade: Shade, dt: number, reduced: boolean): boolean
  dispose(): void
}

export function createCrystals(glow: THREE.Texture): Crystals {
  const group = new THREE.Group()
  const shardGeometry = new THREE.OctahedronGeometry(0.5, 0).translate(0, 0.5, 0)
  const hullGeometry = new THREE.OctahedronGeometry(0.5 * OUTLINE, 0).translate(0, 0.5, 0)
  const poolGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const shardMaterial = flatMaterial(0xffffff)
  shardMaterial.emissive.setHex(CRYSTAL_COLOURS.own)
  const hullMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide })
  const poolMaterial = new THREE.MeshBasicMaterial({
    map: glow,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const n = CAPACITY * SHARDS.length
  const shards = new THREE.InstancedMesh(shardGeometry, shardMaterial, n)
  const hulls = new THREE.InstancedMesh(hullGeometry, hullMaterial, n)
  hulls.instanceMatrix = shards.instanceMatrix
  const pools = new THREE.InstancedMesh(poolGeometry, poolMaterial, CAPACITY)
  pools.renderOrder = 2
  for (const mesh of [shards, hulls, pools]) {
    mesh.count = 0
    mesh.frustumCulled = false
    group.add(mesh)
  }
  // Make the colour buffers now, so they exist before the first update.
  const black = new THREE.Color(0)
  for (let i = 0; i < n; i++) {
    shards.setColorAt(i, black)
    hulls.setColorAt(i, black)
  }
  for (let i = 0; i < CAPACITY; i++) pools.setColorAt(i, black)

  const dull = new THREE.Color(CRYSTAL_COLOURS.dull)
  const bright = new THREE.Color(CRYSTAL_COLOURS.bright)
  const poolColour = new THREE.Color(CRYSTAL_COLOURS.pool)
  const ink = new THREE.Color(CRYSTAL_COLOURS.ink)
  const dark = new THREE.Color(CRYSTAL_COLOURS.dark)
  const pale = new THREE.Color(CRYSTAL_COLOURS.sketch)
  const colour = new THREE.Color()
  const edge = new THREE.Color()
  const facet = new THREE.Color()
  const matrix = new THREE.Matrix4()
  const spot = new THREE.Vector3()
  const scale = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const tilt = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)

  /** Each crystal's bloom, 0 (dull) to 1 (lit), and whether its shards are posed yet. */
  let bloom = new Float32Array(0)
  let posed = new Uint8Array(0)
  /** Each crystal's shard matrices, worked out once when the cave is built. */
  let poses: THREE.Matrix4[] = []
  let width = 0

  return {
    group,

    build(state) {
      const { width: w, height: h, walls } = state.config
      width = w
      const solid = new Uint8Array(w * h)
      for (const c of walls) solid[c.y * w + c.x] = 1
      const crystals = (state.wild?.crystals ?? []).slice(0, CAPACITY)
      bloom = new Float32Array(crystals.length)
      posed = new Uint8Array(crystals.length)
      poses = []
      crystals.forEach((crystal, k) => {
        const { x, y } = crystal.cell
        // Grow from the first rock beside it; lean out into the room.
        const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([ax, ay]) => solid[(y + ay) * w + x + ax] === 1) ?? [0, -1]
        const cx = x - (w - 1) / 2 + dx * BASE
        const cz = y - (h - 1) / 2 + dy * BASE
        // Along the rock face.
        const fx = -dy
        const fz = dx
        for (const s of SHARDS) {
          spot.set(cx + fx * s.along - dx * s.out, 0, cz + fz * s.along - dy * s.out)
          // Lean away from the rock, a little to the side for the smaller shards.
          tilt.set(-dx * Math.sin(s.lean) + fx * s.along * 0.6, Math.cos(s.lean), -dy * Math.sin(s.lean) + fz * s.along * 0.6).normalize()
          quat.setFromUnitVectors(up, tilt)
          poses.push(new THREE.Matrix4().compose(spot.clone(), quat.clone(), new THREE.Vector3(s.wide, s.tall, s.wide)))
        }
        bloom[k] = crystal.lit ? 1 : 0
        // The glow pool round it, laid once; its colour carries the bloom.
        spot.set(x - (w - 1) / 2, 0.03, y - (h - 1) / 2)
        quat.identity()
        const size = (state.config.wild?.crystalLight ?? 2.5) * BLOOM.poolPerCell
        matrix.compose(spot, quat, scale.set(size, 1, size))
        pools.setMatrixAt(k, matrix)
      })
      // Hidden (no size) until first seen.
      matrix.makeScale(0, 0, 0)
      for (let i = 0; i < poses.length; i++) shards.setMatrixAt(i, matrix)
      shards.count = hulls.count = poses.length
      pools.count = crystals.length
      shards.instanceMatrix.needsUpdate = true
      pools.instanceMatrix.needsUpdate = true
    },

    update(state, shade, dt, reduced) {
      const crystals = state.wild?.crystals ?? []
      const count = Math.min(crystals.length, bloom.length)
      let blooming = false
      let moved = false
      for (let k = 0; k < count; k++) {
        const { cell, lit } = crystals[k]
        const i = cell.y * width + cell.x
        const l = shade.light[i] ?? 0
        const s = (shade.sketch[i] ?? 0) * SKETCH
        // The bloom comes up quickly; under reduced motion it is simply there.
        const target = lit ? 1 : 0
        bloom[k] = reduced ? target : easeToward(bloom[k], target, dt, BLOOM.rate)
        if (Math.abs(bloom[k] - target) > BLOOM.settled) blooming = true
        else bloom[k] = target
        const b = bloom[k]

        if (!posed[k] && (l > 0.004 || s > 0.004 || b > 0)) {
          posed[k] = 1
          moved = true
          for (let j = 0; j < SHARDS.length; j++) shards.setMatrixAt(k * SHARDS.length + j, poses[k * SHARDS.length + j])
        }
        // Dull in the snake's light, black in the dark; bright once lit, whatever the light.
        colour.copy(dull).multiplyScalar(l).lerp(bright, b)
        // Edges: dark, the remembered sketch, ink in the light.
        edge.copy(dark).lerp(pale, s).lerp(ink, Math.max(l, b))
        for (let j = 0; j < SHARDS.length; j++) {
          // Each shard a touch different, so the facets read.
          const shadeJ = 1 - 0.12 * j
          shards.setColorAt(k * SHARDS.length + j, facet.copy(colour).multiplyScalar(shadeJ))
          hulls.setColorAt(k * SHARDS.length + j, edge)
        }
        pools.setColorAt(k, colour.copy(poolColour).multiplyScalar(BLOOM.pool * b))
      }
      if (moved) shards.instanceMatrix.needsUpdate = true
      for (const mesh of [shards, hulls, pools]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      return blooming
    },

    dispose() {
      for (const mesh of [shards, hulls, pools]) mesh.dispose()
      for (const g of [shardGeometry, hullGeometry, poolGeometry]) g.dispose()
      for (const m of [shardMaterial, hullMaterial, poolMaterial]) m.dispose()
    },
  }
}
