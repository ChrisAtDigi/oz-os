import * as THREE from 'three'
import { TAU } from '../config'
import type { WeaponId } from '../arsenal'
import { ADD } from './assets'

/*
 * The weapon that floats beside the ball. Four models, all built along +y with
 * the grip at the origin: the stick, the knobbly stick (spiked club), the
 * cardboard sword and the flaming sword. It follows the ball, bobs, and on a
 * strike lunges at the mob and swings back.
 */

const std = (color: number, extra?: THREE.MeshStandardMaterialParameters) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra })

function stick(): THREE.Group {
  const g = new THREE.Group()
  const wood = std(0xa77a4c)
  const moss = std(0x66702c)
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.55, 7), moss)
  lower.position.y = 0.05
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.6, 7), wood)
  upper.position.set(0.04, 0.6, 0)
  upper.rotation.z = -0.12
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 4), wood)
  knot.position.set(0.06, 0.42, 0.02)
  g.add(lower, upper, knot)
  return g
}

function knobbly(): THREE.Group {
  const g = new THREE.Group()
  const wood = std(0x7c5636)
  const wrap = std(0xcfc5b2)
  const spikeM = std(0x5f7b75, { metalness: 0.3, roughness: 0.5 })
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.5, 7), wood)
  handle.position.y = 0.15
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.26, 7), wrap)
  band.position.y = 0.12
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), wood)
  head.scale.set(1, 1.9, 1)
  head.position.y = 0.72
  g.add(handle, band, head)
  const spike = new THREE.ConeGeometry(0.06, 0.16, 4)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    const y = 0.62 + (i % 2) * 0.2
    const s = new THREE.Mesh(spike, spikeM)
    s.position.set(Math.cos(a) * 0.2, y, Math.sin(a) * 0.2)
    s.lookAt(Math.cos(a) * 2, y, Math.sin(a) * 2)
    s.rotateX(Math.PI / 2)
    g.add(s)
  }
  return g
}

/** A flat blade outline, tip up, extruded to `depth`. */
function blade(w: number, len: number, depth: number, jagged: boolean): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0)
  if (jagged) {
    // flame licks up each edge
    s.lineTo(-w / 2 - 0.04, len * 0.3)
    s.lineTo(-w / 2 + 0.02, len * 0.4)
    s.lineTo(-w / 2 - 0.05, len * 0.62)
    s.lineTo(-w / 2 + 0.03, len * 0.7)
    s.lineTo(0, len)
    s.lineTo(w / 2 + 0.06, len * 0.55)
    s.lineTo(w / 2 - 0.02, len * 0.48)
    s.lineTo(w / 2 + 0.04, len * 0.25)
  } else {
    s.lineTo(-w / 2, len * 0.78)
    s.lineTo(0, len)
    s.lineTo(w / 2, len * 0.78)
  }
  s.lineTo(w / 2, 0)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false })
  geo.translate(0, 0, -depth / 2)
  return geo
}

function cardboardSword(): THREE.Group {
  const g = new THREE.Group()
  const card = std(0xcf9b5c, { roughness: 1 })
  const cardEdge = std(0x9c6f3e, { roughness: 1 })
  const tape = std(0xf1ebde, { roughness: 0.9 })
  const b = new THREE.Mesh(blade(0.26, 0.95, 0.045, false), card)
  b.position.y = 0.32
  // a corrugated edge stripe down one side
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.74, 0.05), cardEdge)
  edge.position.set(0.125, 0.69, 0)
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.08), card)
  guard.position.y = 0.3
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.085), tape)
  cross.position.y = 0.3
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 8), card)
  grip.position.y = 0.08
  g.add(b, edge, guard, cross, grip)
  for (const y of [0.0, 0.14]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8), tape)
    t.position.y = y
    g.add(t)
  }
  for (const [y, c] of [[-0.06, 0x6a3fa0], [-0.09, 0x3f8a4a]] as const) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.01, 4, 10), std(c))
    band.rotation.x = Math.PI / 2
    band.position.y = y
    g.add(band)
  }
  return g
}

function flamingSword(glowTex: THREE.Texture): { g: THREE.Group; glow: THREE.Sprite; core: THREE.MeshBasicMaterial } {
  const g = new THREE.Group()
  const fire = new THREE.MeshBasicMaterial({ color: 0xffa531 })
  const core = new THREE.MeshBasicMaterial({ color: 0xfff1a6 })
  const iron = std(0x4a4744, { metalness: 0.4, roughness: 0.5 })
  const leather = std(0x6b4a30)
  const b = new THREE.Mesh(blade(0.26, 1.0, 0.04, true), fire)
  b.position.y = 0.32
  const inner = new THREE.Mesh(blade(0.1, 0.8, 0.05, false), core)
  inner.position.y = 0.36
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.09), iron)
  guard.position.y = 0.3
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.38, 8), leather)
  grip.position.y = 0.08
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 6), iron)
  pommel.position.y = -0.12
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xff8a2a, transparent: true, depthWrite: false, blending: ADD, opacity: 0.85 }),
  )
  glow.scale.set(1.1, 1.6, 1)
  glow.position.y = 0.8
  g.add(b, inner, guard, grip, pommel, glow)
  return { g, glow, core }
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export interface WeaponLook {
  /** Which weapon and version is out, or null for none. */
  held: { id: WeaponId; tier: 0 | 1 } | null
  /** The ball's position and facing. */
  x: number
  z: number
  yaw: number
  reduced: boolean
}

const LUNGE = 0.28
/** Where the weapon hovers, relative to the ball: to the right, behind, height, and lean. */
export const HOVER = { side: 0.45, back: 0.55, up: 0.95, tilt: 0.15 }

export function createWeapon() {
  const glowTex = glowTexture()
  const flame = flamingSword(glowTex)
  const models: Record<string, THREE.Group> = {
    'stick-0': stick(),
    'stick-1': knobbly(),
    'sword-0': cardboardSword(),
    'sword-1': flame.g,
  }
  const root = new THREE.Group()
  const swing = new THREE.Group()
  root.add(swing)
  for (const m of Object.values(models)) {
    m.visible = false
    swing.add(m)
  }
  root.visible = false

  const pos = new THREE.Vector3()
  const want = new THREE.Vector3()
  const strikeAt = new THREE.Vector3()
  let strikeT = 0
  let shown = ''
  let placed = false

  /** Lunge at a mob at (x, z). */
  const strike = (x: number, z: number) => {
    strikeAt.set(x, 0.8, z)
    strikeT = LUNGE
  }

  const update = (dt: number, look: WeaponLook) => {
    const key = look.held ? `${look.held.id}-${look.held.tier}` : ''
    if (key !== shown) {
      for (const [k, m] of Object.entries(models)) m.visible = k === key
      shown = key
      placed = false
    }
    root.visible = !!look.held
    if (!look.held) return
    const time = performance.now() / 1000
    // tucked in behind the right shoulder: close enough to stay inside the corridor walls
    // (a cell is 2.4 wide) and behind the armour's shoulder horn
    const rx = Math.cos(look.yaw)
    const rz = -Math.sin(look.yaw)
    const bx = Math.sin(look.yaw)
    const bz = Math.cos(look.yaw)
    const bob = look.reduced ? 0 : Math.sin(time * 3) * 0.08
    want.set(look.x + rx * HOVER.side + bx * HOVER.back, HOVER.up + bob, look.z + rz * HOVER.side + bz * HOVER.back)
    if (!placed) {
      pos.copy(want)
      placed = true
    } else {
      pos.lerp(want, Math.min(1, dt * 10))
    }
    root.position.copy(pos)
    root.rotation.set(0, look.yaw, 0)
    swing.rotation.set(0, 0, -HOVER.tilt)
    if (strikeT > 0) {
      strikeT = Math.max(0, strikeT - dt)
      const k = Math.sin((1 - strikeT / LUNGE) * Math.PI) // out and back
      if (!look.reduced) {
        root.position.lerp(strikeAt, k * 0.8)
        swing.rotation.z = -HOVER.tilt - k * 1.6
      }
    }
    if (shown === 'sword-1') {
      const f = look.reduced ? 1 : 1 + Math.sin(time * 17) * 0.08 + Math.sin(time * 9.3) * 0.06
      flame.glow.scale.set(1.1 * f, 1.6 * f, 1)
    }
  }

  /** The weapon's world position, for break and hit effects. */
  const where = () => root.position

  const dispose = () => glowTex.dispose()

  return { root, update, strike, where, dispose }
}
