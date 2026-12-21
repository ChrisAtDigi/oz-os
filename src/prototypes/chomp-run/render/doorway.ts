import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/**
 * The stairwell doorway: a chunky cartoon stone arch built from rough blocks,
 * standing on a worn step. The swirling portal that fills it is drawn by the
 * effects module (`Effects.portal`) so it animates with the other 2D effects.
 *
 * Local space: the ground is y = 0, the opening faces +z and is centred on x = 0.
 */

/** Half the width of the opening, where the arch springs from, and the depth of the stones. */
export const DOOR = {
  halfWidth: 0.72,
  spring: 1.12,
  depth: 0.5,
  /** Height of the top of the opening. */
  get top() {
    return this.spring + this.halfWidth
  },
}

const STONE = [0x7a7f8a, 0x6b707b, 0x868c96, 0x737884]
const KEY = 0x959ba6
const MOSS = 0x6c9a3c
const STEP = 0x6e727c

/** A fixed random sequence so the arch is the same every level. */
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

export function buildDoorway(): THREE.Group {
  const g = new THREE.Group()
  const r = rng(7)
  const mats = new Map<number, THREE.MeshStandardMaterial>()
  const mat = (c: number) => {
    let m = mats.get(c)
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true })
      mats.set(c, m)
    }
    return m
  }
  const block = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, rz = 0) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.12), mat(color))
    mesh.position.set(x, y, z)
    mesh.rotation.z = rz
    // a little tilt so the blocks look stacked by hand
    mesh.rotation.y = (r() - 0.5) * 0.08
    // the level frees these with itself (freeing a shared material twice is harmless)
    mesh.userData.own = mesh.userData.ownGeo = true
    g.add(mesh)
    return mesh
  }
  const pick = () => STONE[(r() * STONE.length) | 0]
  const { halfWidth: a, spring, depth } = DOOR
  const post = 0.34

  // pillars: three rough blocks a side, wider and narrower in turn like the references
  for (const side of [-1, 1]) {
    let y = 0.12
    const rows = [0.36, 0.34, 0.3]
    rows.forEach((h, i) => {
      const w = post + (i % 2 ? 0.1 : 0.02) + r() * 0.05
      const x = side * (a + w / 2 - 0.02 + (i % 2 ? 0.04 : 0))
      block(w, h - 0.03, depth + (i % 2 ? 0.06 : 0), pick(), x, y + h / 2, (r() - 0.5) * 0.04)
      y += h
    })
  }

  // the arch: wedge-ish blocks round a half circle, with a keystone on top
  const N = 7
  const R = a + post / 2
  for (let k = 0; k < N; k++) {
    const t = (k + 0.5) / N
    const ang = Math.PI * (1 - t)
    const keystone = k === (N - 1) / 2
    const len = ((Math.PI * R) / N) * 0.94
    const th = post + (keystone ? 0.12 : r() * 0.06)
    const x = Math.cos(ang) * (R + (keystone ? 0.05 : 0))
    const y = spring + Math.sin(ang) * (R + (keystone ? 0.05 : 0))
    block(len, th, depth + (keystone ? 0.08 : (r() - 0.3) * 0.06), keystone ? KEY : pick(), x, y, 0, ang - Math.PI / 2)
  }

  // moss on a few top stones, as in the references
  for (const k of [1, 2, 4, 5]) {
    const t = (k + 0.5) / N
    const ang = Math.PI * (1 - t)
    const rr = R + post / 2 + 0.01
    const m = block(0.22 + r() * 0.1, 0.05, depth * 0.7, MOSS, Math.cos(ang) * rr, spring + Math.sin(ang) * rr, 0, ang - Math.PI / 2)
    m.scale.y = 0.8
  }

  // the worn step in front and the threshold under the opening
  block(a * 2 + post * 2 + 0.3, 0.12, depth + 0.55, STEP, 0, 0.06, 0.22)
  block(a * 2 + post * 2 - 0.1, 0.1, 0.42, STONE[2], 0, 0.15, 0.48)

  return g
}
