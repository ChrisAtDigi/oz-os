import * as THREE from 'three'
import { TAU } from '../config'
import type { Slot, WeaponId } from '../arsenal'
import { ADD } from './assets'
import { FLAME_FRAMES, TORCH_GLOW, torchFlameAtlas } from './decor'

/*
 * The weapons that float beside the ball, one per slot. Melee (built along +y,
 * grip at the origin): the stick, the knobbly stick (spiked club), the cardboard
 * sword and the flaming sword, which lunge at a mob and swing back. Ranged
 * (barrel forward, -z): the slingshots and the two water guns, which kick back
 * and send a pebble or a water blob flying.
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

/** One torch flame, standing on its base: the same looping fire as the wall torches. */
function flameSprite(atlas: THREE.Texture, phase: number, w: number, h: number): THREE.Sprite {
  const map = atlas.clone()
  // a copy starts unsent; flag it so the shared canvas reaches the GPU
  map.needsUpdate = true
  map.offset.x = phase / FLAME_FRAMES
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }))
  sp.center.set(0.5, 0.12)
  sp.scale.set(w, h, 1)
  sp.userData.phase = phase
  return sp
}

/** A charred iron blade with an ember seam, wreathed in torch fire, and the torches' warm glow round it. */
function flamingSword(glowTex: THREE.Texture, atlas: THREE.Texture): { g: THREE.Group; glow: THREE.Sprite; flames: THREE.Sprite[] } {
  const g = new THREE.Group()
  const charred = std(0x2c2624, { metalness: 0.5, roughness: 0.45 })
  const ember = new THREE.MeshBasicMaterial({ color: 0xff7a1a })
  const iron = std(0x4a4744, { metalness: 0.4, roughness: 0.5 })
  const leather = std(0x6b4a30)
  const b = new THREE.Mesh(blade(0.22, 1.0, 0.05, false), charred)
  b.position.y = 0.32
  const seam = new THREE.Mesh(blade(0.05, 0.82, 0.06, false), ember)
  seam.position.y = 0.36
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.09), iron)
  guard.position.y = 0.3
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.38, 8), leather)
  grip.position.y = 0.08
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 6), iron)
  pommel.position.y = -0.12
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: TORCH_GLOW, transparent: true, depthWrite: false, blending: ADD, opacity: 0.7 }),
  )
  glow.scale.set(1.2, 1.7, 1)
  glow.position.y = 0.8
  // flames licking up the blade, each on its own beat so they never flicker in step
  // they sit a little behind the blade (towards the camera that follows the ball) so they wrap it, not hide in it
  const flames = [
    flameSprite(atlas, 0, 0.58, 0.95),
    flameSprite(atlas, 3, 0.5, 0.85),
    flameSprite(atlas, 6, 0.42, 0.72),
  ]
  flames[0].position.set(0, 0.36, 0.12)
  flames[1].position.set(0.03, 0.66, 0.12)
  flames[2].position.set(-0.02, 0.95, 0.12)
  g.add(glow, b, seam, guard, grip, pommel, ...flames)
  return { g, glow, flames }
}

/** A forked stick with a band pulled back to a pouch. The upgrade doubles the band and adds leather. */
function slingshot(upgraded: boolean): THREE.Group {
  const g = new THREE.Group()
  const wood = std(upgraded ? 0x7c5636 : 0xa77a4c)
  const wrap = std(0xcfc5b2)
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 7), wood)
  handle.position.y = 0.1
  g.add(handle)
  if (upgraded) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 7), wrap)
    band.position.y = 0.05
    g.add(band)
  }
  const tips: THREE.Vector3[] = []
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.36, 7), wood)
    arm.position.set(side * 0.1, 0.44, 0)
    arm.rotation.z = -side * 0.5
    const tip = new THREE.Vector3(side * 0.18, 0.6, 0)
    tips.push(tip)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), wood)
    cap.position.copy(tip)
    g.add(arm, cap)
  }
  // the band runs from each tip back to the pouch, behind the fork
  const pouchAt = new THREE.Vector3(0, 0.5, 0.26)
  const bands = upgraded ? [0xd8361a, 0x2f7fd6] : [0xd8361a]
  bands.forEach((c, k) => {
    const mat = std(c, { roughness: 0.6 })
    for (const tip of tips) {
      const a = tip.clone().add(new THREE.Vector3(0, k * 0.04, 0))
      const len = a.distanceTo(pouchAt)
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 5), mat)
      strand.position.copy(a).add(pouchAt).multiplyScalar(0.5)
      strand.lookAt(pouchAt)
      strand.rotateX(Math.PI / 2)
      g.add(strand)
    }
  })
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(upgraded ? 0.075 : 0.06, 7, 5), std(upgraded ? 0x6b4a30 : 0x8a8580))
  pouch.scale.set(1.3, 0.8, 0.7)
  pouch.position.copy(pouchAt)
  g.add(pouch)
  return g
}

/** A small toy water pistol, barrel forward (-z): bright body, a stubby tank on top, an orange nozzle. */
function squirtPistol(): THREE.Group {
  const g = new THREE.Group()
  const body = std(0x46c26a, { roughness: 0.5 })
  const trim = std(0xff9a2a, { roughness: 0.5 })
  const water = new THREE.MeshStandardMaterial({ color: 0x5ac8ff, transparent: true, opacity: 0.75, roughness: 0.2 })
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.46, 10), body)
  barrel.rotation.x = Math.PI / 2
  barrel.position.set(0, 0.42, -0.05)
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.1, 8), trim)
  nozzle.rotation.x = Math.PI / 2
  nozzle.position.set(0, 0.42, -0.33)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.13), body)
  grip.position.set(0, 0.24, 0.12)
  grip.rotation.x = -0.3
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.04), trim)
  trigger.position.set(0, 0.3, 0.0)
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10), water)
  tank.position.set(0, 0.56, 0.02)
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), trim)
  cap.position.set(0, 0.67, 0.02)
  g.add(barrel, nozzle, grip, trigger, tank, cap)
  return g
}

/**
 * The Tidal Blaster, barrel forward (-z): a chunky silver body with a see-through tank of
 * sloshing water down its side, a ribbed dark grip, a vented muzzle and coiled hoses.
 */
function tidalBlaster(): { g: THREE.Group; water: THREE.Mesh } {
  const g = new THREE.Group()
  const silver = std(0xc9ced6, { metalness: 0.6, roughness: 0.35 })
  const dark = std(0x34383f, { roughness: 0.6 })
  const hoseM = std(0x8fd4f0, { roughness: 0.4 })
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false })
  const waterM = new THREE.MeshBasicMaterial({ color: 0x2f9be8 })
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 12), silver)
  body.rotation.x = Math.PI / 2
  body.position.set(0, 0.45, 0)
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.16, 12), silver)
  muzzle.rotation.x = Math.PI / 2
  muzzle.position.set(0, 0.45, -0.42)
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 12), dark)
  vent.rotation.x = Math.PI / 2
  vent.position.set(0, 0.45, -0.505)
  g.add(body, muzzle, vent)
  // the tank: a glass tube along the top, with water inside that sloshes
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.4, 10), glass)
  tank.rotation.x = Math.PI / 2
  tank.position.set(0, 0.6, -0.05)
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.38, 10), waterM)
  water.rotation.x = Math.PI / 2
  water.position.set(0, 0.585, -0.05)
  water.scale.set(1, 1, 0.7)
  g.add(water, tank)
  // ribbed forward grip under the barrel
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 5, 12), dark)
    rib.position.set(0, 0.36, -0.2 + i * 0.05)
    g.add(rib)
  }
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.14), dark)
  grip.position.set(0, 0.22, 0.25)
  grip.rotation.x = -0.35
  g.add(grip)
  // two hoses looping from the back of the body over to the tank
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, 0.52, 0.33),
      new THREE.Vector3(side * 0.16, 0.78, 0.3),
      new THREE.Vector3(side * 0.12, 0.82, 0.1),
      new THREE.Vector3(side * 0.04, 0.66, 0.1),
    ])
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.022, 5), hoseM))
  }
  return { g, water }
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
  /** Which weapon and version is out in this slot, or null for none. */
  held: { id: WeaponId; tier: 0 | 1 } | null
  /** The ball's position and facing. */
  x: number
  z: number
  yaw: number
  reduced: boolean
}

const LUNGE = 0.28
const RECOIL = 0.2
/** Where a weapon hovers, relative to the ball: to the side (melee right, ranged left), behind, height, and lean. */
export const HOVER = { side: 0.45, back: 0.55, up: 0.95, tilt: 0.15 }

/** A flying shot: a pebble or a water blob, from the muzzle to the mob. */
interface Shot {
  mesh: THREE.Mesh
  from: THREE.Vector3
  to: THREE.Vector3
  t: number
  dur: number
  arc: number
}

/** The weapon for one slot: melee floats behind the right shoulder and lunges; ranged behind the left, and shoots. */
export function createWeapon(slot: Slot) {
  const glowTex = glowTexture()
  const atlas = torchFlameAtlas()
  const textures: THREE.Texture[] = [glowTex, atlas]
  let flame: ReturnType<typeof flamingSword> | null = null
  let tidal: ReturnType<typeof tidalBlaster> | null = null
  const models: Record<string, THREE.Group> = {}
  if (slot === 'melee') {
    flame = flamingSword(glowTex, atlas)
    for (const f of flame.flames) if (f.material.map) textures.push(f.material.map)
    Object.assign(models, { 'stick-0': stick(), 'stick-1': knobbly(), 'sword-0': cardboardSword(), 'sword-1': flame.g })
  } else {
    tidal = tidalBlaster()
    Object.assign(models, { 'slingshot-0': slingshot(false), 'slingshot-1': slingshot(true), 'gun-0': squirtPistol(), 'gun-1': tidal.g })
  }
  const side = slot === 'melee' ? 1 : -1
  const root = new THREE.Group()
  const swing = new THREE.Group()
  root.add(swing)
  for (const m of Object.values(models)) {
    m.visible = false
    swing.add(m)
  }
  root.visible = false

  // shots live in the world, not on the weapon, so they fly straight while the ball turns
  const shots = new THREE.Group()
  const pebbleGeo = new THREE.IcosahedronGeometry(0.09, 0)
  const pebbleMat = std(0x8a8580)
  const blobGeo = new THREE.SphereGeometry(0.11, 8, 6)
  const blobMat = new THREE.MeshBasicMaterial({ color: 0x5ac8ff, transparent: true, opacity: 0.85 })
  let flying: Shot[] = []

  const pos = new THREE.Vector3()
  const want = new THREE.Vector3()
  const strikeAt = new THREE.Vector3()
  let strikeT = 0
  let recoilT = 0
  let shown = ''
  let placed = false
  let clock = 0
  let reduced = false

  /** Melee: lunge at a mob at (x, z). */
  const strike = (x: number, z: number) => {
    strikeAt.set(x, 0.8, z)
    strikeT = LUNGE
  }

  /** Ranged: kick back and send a shot to (x, z). Reduced motion skips the flight. */
  const shoot = (x: number, z: number) => {
    recoilT = RECOIL
    if (reduced) return
    const water = shown.startsWith('gun')
    const mesh = new THREE.Mesh(water ? blobGeo : pebbleGeo, water ? blobMat : pebbleMat)
    const from = root.position.clone().add(new THREE.Vector3(0, 0.45, 0))
    const to = new THREE.Vector3(x, 0.75, z)
    mesh.position.copy(from)
    shots.add(mesh)
    flying.push({ mesh, from, to, t: 0, dur: Math.max(0.1, from.distanceTo(to) / (water ? 26 : 20)), arc: water ? 0.15 : 0.5 })
  }

  const update = (dt: number, look: WeaponLook) => {
    reduced = look.reduced
    clock += dt
    for (let i = flying.length - 1; i >= 0; i--) {
      const s = flying[i]
      s.t += dt
      const k = Math.min(1, s.t / s.dur)
      s.mesh.position.lerpVectors(s.from, s.to, k)
      s.mesh.position.y += Math.sin(k * Math.PI) * s.arc
      s.mesh.rotation.x += dt * 12
      if (k >= 1) {
        shots.remove(s.mesh)
        flying.splice(i, 1)
      }
    }
    const key = look.held ? `${look.held.id}-${look.held.tier}` : ''
    if (key !== shown) {
      for (const [k, m] of Object.entries(models)) m.visible = k === key
      shown = key
      placed = false
    }
    root.visible = !!look.held
    if (!look.held) return
    // tucked in behind a shoulder: close enough to stay inside the corridor walls
    // (a cell is 2.4 wide) and behind the armour's shoulder horn
    const rx = Math.cos(look.yaw) * side
    const rz = -Math.sin(look.yaw) * side
    const bx = Math.sin(look.yaw)
    const bz = Math.cos(look.yaw)
    const bob = look.reduced ? 0 : Math.sin(clock * 3 + (side < 0 ? 1.7 : 0)) * 0.08
    want.set(look.x + rx * HOVER.side + bx * HOVER.back, HOVER.up + bob, look.z + rz * HOVER.side + bz * HOVER.back)
    if (!placed) {
      pos.copy(want)
      placed = true
    } else {
      pos.lerp(want, Math.min(1, dt * 10))
    }
    root.position.copy(pos)
    root.rotation.set(0, look.yaw, 0)
    swing.position.set(0, 0, 0)
    // ranged weapons point ahead but turn out a little, so the camera behind sees their side
    if (slot === 'melee') swing.rotation.set(0, 0, -HOVER.tilt)
    else swing.rotation.set(0, -0.55, 0)
    if (strikeT > 0) {
      strikeT = Math.max(0, strikeT - dt)
      const k = Math.sin((1 - strikeT / LUNGE) * Math.PI) // out and back
      if (!look.reduced) {
        root.position.lerp(strikeAt, k * 0.8)
        swing.rotation.z = -HOVER.tilt - k * 1.6
      }
    }
    if (recoilT > 0) {
      recoilT = Math.max(0, recoilT - dt)
      const k = Math.sin((1 - recoilT / RECOIL) * Math.PI)
      if (!look.reduced) {
        swing.position.z = k * 0.15
        swing.rotation.x = k * 0.35
      }
    }
    if (look.reduced) return
    if (flame && shown === 'sword-1') {
      // the torches' own beat: 11 frames a second
      const frame = Math.floor(clock * 11)
      for (const f of flame.flames) if (f.material.map) f.material.map.offset.x = ((frame + f.userData.phase) % FLAME_FRAMES) / FLAME_FRAMES
      flame.glow.material.opacity = 0.62 + Math.sin(clock * 9) * 0.05 + Math.sin(clock * 23) * 0.04
    }
    if (tidal && shown === 'gun-1') {
      tidal.water.rotation.z = Math.sin(clock * 2.3) * 0.35
      tidal.water.scale.z = 0.7 + Math.sin(clock * 1.7) * 0.05
    }
  }

  /** The weapon's world position, for break and hit effects. */
  const where = () => root.position

  const dispose = () => {
    for (const s of flying) shots.remove(s.mesh)
    flying = []
    for (const t of textures) t.dispose()
    for (const o of [pebbleGeo, pebbleMat, blobGeo, blobMat]) o.dispose()
  }

  return { root, shots, update, strike, shoot, where, dispose }
}
