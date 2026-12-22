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
  // Drawn over the blade rather than depth-tested against it: a flat, camera-facing flame
  // would otherwise slice through the solid blade whenever the camera looks down at it.
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }))
  sp.renderOrder = 6
  sp.center.set(0.5, 0.12)
  sp.scale.set(w, h, 1)
  sp.userData.phase = phase
  return sp
}

/** The Flaming Sword's blade: a broad tapering edge with saw teeth biting back towards the guard. */
function serratedBlade(w: number, len: number): THREE.Shape {
  const s = new THREE.Shape()
  const half = (y: number) => (w / 2) * (1 - 0.35 * (y / len))
  s.moveTo(-w / 2, 0)
  // left edge: four teeth, each a notch cut back down towards the hilt
  const teeth = [0.22, 0.38, 0.54, 0.7]
  for (const k of teeth) {
    const y = len * k
    s.lineTo(-half(y), y)
    // a barb hooking out and up, then back in to the edge
    s.lineTo(-half(y) - 0.085, y + 0.1)
    s.lineTo(-half(y + 0.1) + 0.01, y + 0.08)
  }
  s.lineTo(-half(len * 0.84), len * 0.84)
  s.lineTo(0, len)
  // right edge: a clean, wicked curve to the point, then a long straight run
  s.quadraticCurveTo(half(len * 0.84) + 0.03, len * 0.9, half(len * 0.78), len * 0.76)
  s.lineTo(w / 2, 0)
  s.closePath()
  return s
}

/** A zig-zag crack up the middle of the blade, for the magma glowing through. */
function crack(len: number, w: number): THREE.Shape {
  const s = new THREE.Shape()
  const pts: [number, number][] = [
    [0, 0.04], [0.03, 0.18], [-0.025, 0.32], [0.02, 0.46], [-0.02, 0.6], [0.015, 0.74], [0, 0.86],
  ]
  s.moveTo(pts[0][0] - w, pts[0][1] * len)
  for (const [x, y] of pts) s.lineTo(x - w * (1 - y), y * len)
  for (const [x, y] of [...pts].reverse()) s.lineTo(x + w * (1 - y), y * len)
  s.closePath()
  return s
}

/**
 * The Flaming Sword: a serrated blade of black iron cracked open over magma, a guard of
 * swept-back horns round an ember gem, a bound grip and a spiked pommel. The wall torches'
 * own flames stream off its back edge and point, with their warm glow round it.
 */
function flamingSword(glowTex: THREE.Texture, atlas: THREE.Texture): { g: THREE.Group; glow: THREE.Sprite; flames: THREE.Sprite[]; magma: THREE.MeshBasicMaterial } {
  const g = new THREE.Group()
  const iron = std(0x26262d, { metalness: 0.6, roughness: 0.38 })
  const edgeM = std(0xc9ccd4, { metalness: 0.7, roughness: 0.2 })
  const horn = std(0x2a2522, { metalness: 0.5, roughness: 0.4 })
  const bronze = std(0xb07a2e, { metalness: 0.8, roughness: 0.35 })
  const leather = std(0x2e1c14, { roughness: 0.9 })
  const magma = new THREE.MeshBasicMaterial({ color: 0xff5a14 })
  const core = new THREE.MeshBasicMaterial({ color: 0xffd27a })
  const gemM = new THREE.MeshStandardMaterial({ color: 0xff3b24, emissive: 0xff2a10, emissiveIntensity: 1.8 })

  const LEN = 1.15
  const W = 0.32
  const bladeGeo = new THREE.ExtrudeGeometry(serratedBlade(W, LEN), {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 1,
  })
  bladeGeo.translate(0, 0, -0.015)
  // the whole blade in honed steel, with a blackened inlay over it, so a bright rim
  // runs round every tooth and up to the point
  const b = new THREE.Mesh(bladeGeo, edgeM)
  b.position.y = 0.36
  const edge = new THREE.Mesh(bladeGeo, iron)
  edge.scale.set(0.72, 0.9, 1.35)
  edge.position.y = 0.4
  const crackGeo = new THREE.ShapeGeometry(crack(LEN, 0.045))
  const crackCore = new THREE.ShapeGeometry(crack(LEN, 0.016))
  for (const z of [-1, 1]) {
    const c = new THREE.Mesh(crackGeo, magma)
    c.position.set(0, 0.4, z * 0.045)
    c.scale.set(1, 0.9, 1)
    const cc = new THREE.Mesh(crackCore, core)
    cc.position.set(0, 0.4, z * 0.047)
    cc.scale.set(1, 0.9, 1)
    if (z < 0) {
      c.rotation.y = Math.PI
      cc.rotation.y = Math.PI
    }
    g.add(c, cc)
  }

  // the guard: a block with a gem each side, horns swept up and back, and a short spur down
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.12), horn)
  block.position.y = 0.33
  const gemG = new THREE.OctahedronGeometry(0.045, 0)
  for (const z of [-1, 1]) {
    const gem = new THREE.Mesh(gemG, gemM)
    gem.position.set(0, 0.33, z * 0.065)
    gem.scale.set(1, 1.3, 0.6)
    g.add(gem)
  }
  const hornG = new THREE.ConeGeometry(0.05, 0.34, 6)
  const spurG = new THREE.ConeGeometry(0.035, 0.16, 6)
  for (const side of [-1, 1]) {
    const h = new THREE.Mesh(hornG, horn)
    h.position.set(side * 0.18, 0.42, 0)
    h.rotation.z = -side * 0.45
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12, 6), edgeM)
    tip.position.set(side * 0.22, 0.6, 0)
    tip.rotation.z = -side * 0.3
    const spur = new THREE.Mesh(spurG, horn)
    spur.position.set(side * 0.12, 0.24, 0)
    spur.rotation.z = Math.PI + side * 0.5
    g.add(h, tip, spur)
  }

  // bound grip with bronze rings, and a spiked pommel with a smaller gem
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.36, 8), leather)
  grip.position.y = 0.1
  g.add(grip)
  for (const y of [-0.04, 0.06, 0.16, 0.25]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10), bronze)
    ring.rotation.x = Math.PI / 2
    ring.position.y = y
    g.add(ring)
  }
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), horn)
  pommel.scale.set(1, 1.4, 1)
  pommel.position.y = -0.14
  const pGem = new THREE.Mesh(gemG, gemM)
  pGem.scale.setScalar(0.6)
  pGem.position.set(0, -0.14, 0.06)
  const pSpike = new THREE.Mesh(spurG, horn)
  pSpike.position.y = -0.27
  pSpike.rotation.z = Math.PI
  g.add(block, b, edge, pommel, pGem, pSpike)

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: TORCH_GLOW, transparent: true, depthWrite: false, blending: ADD, opacity: 0.7 }),
  )
  glow.scale.set(1.3, 1.9, 1)
  glow.position.y = 0.95
  // flames stream off the saw-toothed back edge and burn at the point, not over the blade's face
  const lick: [x: number, y: number, w: number, h: number, lean: number, phase: number][] = [
    [-0.21, 0.62, 0.24, 0.42, 0.5, 0],
    [-0.18, 0.98, 0.22, 0.38, 0.45, 5],
    [0.19, 0.8, 0.22, 0.38, -0.5, 3],
    [0, 1.44, 0.34, 0.6, 0, 1],
  ]
  const flames = lick.map(([x, y, w, h, lean, phase]) => {
    const f = flameSprite(atlas, phase, w, h)
    f.position.set(x, y, 0)
    f.material.rotation = lean
    return f
  })
  g.add(glow, ...flames)
  return { g, glow, flames, magma }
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
 * The Tidal Blaster, barrel forward (-z), built to match the pauldrons and the Flaming Sword:
 * a hexagonal gunmetal barrel bound in steel bands and rivets, a maw of bone fangs round a
 * glowing muzzle, a caged glass tank of churning sea-glow on top, a row of bone spikes down
 * its spine, a banded grip and a spiked stock, with dark hoses clamped in steel.
 */
function tidalBlaster(): { g: THREE.Group; water: THREE.Mesh; core: THREE.MeshBasicMaterial; bubbles: THREE.Mesh[] } {
  const g = new THREE.Group()
  const gunmetal = std(0x24262b, { metalness: 0.45, roughness: 0.6 })
  const steel = std(0x6d6a66, { metalness: 0.6, roughness: 0.4 })
  const bone = std(0xe8e0cc, { roughness: 0.55 })
  const rubber = std(0x15161a, { roughness: 0.9 })
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false })
  const core = new THREE.MeshBasicMaterial({ color: 0x3fd8ff })
  const deep = new THREE.MeshBasicMaterial({ color: 0x0f6fd0 })
  const Y = 0.45

  // the barrel: six-sided, with steel bands and rivets
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.74, 6), gunmetal)
  barrel.rotation.x = Math.PI / 2
  barrel.position.set(0, Y, 0)
  g.add(barrel)
  const bandG = new THREE.CylinderGeometry(0.162, 0.162, 0.05, 6)
  const rivetG = new THREE.IcosahedronGeometry(0.018, 0)
  for (const z of [-0.26, 0.02, 0.3]) {
    const band = new THREE.Mesh(bandG, steel)
    band.rotation.x = Math.PI / 2
    band.position.set(0, Y, z)
    g.add(band)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + Math.PI / 6
      const rv = new THREE.Mesh(rivetG, steel)
      rv.position.set(Math.cos(a) * 0.168, Y + Math.sin(a) * 0.168, z)
      g.add(rv)
    }
  }

  // the muzzle: a flared steel mouth, glowing inside, ringed with bone fangs pointing forward
  const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.14, 8, 1, true), steel)
  mouth.rotation.x = -Math.PI / 2
  mouth.position.set(0, Y, -0.43)
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), core)
  glowDisc.position.set(0, Y, -0.47)
  glowDisc.rotation.y = Math.PI
  const throat = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), deep)
  throat.position.set(0, Y, -0.475)
  throat.rotation.y = Math.PI
  g.add(mouth, glowDisc, throat)
  const fangG = new THREE.ConeGeometry(0.03, 0.17, 5)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU
    const fang = new THREE.Mesh(fangG, bone)
    // forward and a little inward, like a maw
    fang.position.set(Math.cos(a) * 0.19, Y + Math.sin(a) * 0.19, -0.56)
    fang.rotation.x = -Math.PI / 2
    fang.rotation.y = -Math.cos(a) * 0.25
    fang.rotation.z = Math.sin(a) * 0.25
    g.add(fang)
  }

  // the tank: a glass tube of churning glow on top, caged in steel straps
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 12), glass)
  tank.rotation.x = Math.PI / 2
  tank.position.set(0, Y + 0.2, -0.02)
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.42, 12), core)
  water.rotation.x = Math.PI / 2
  water.position.set(0, Y + 0.19, -0.02)
  g.add(water, tank)
  const bubbles: THREE.Mesh[] = []
  const bubbleG = new THREE.SphereGeometry(0.018, 6, 4)
  const bubbleM = new THREE.MeshBasicMaterial({ color: 0xe8fbff })
  for (let k = 0; k < 5; k++) {
    const bub = new THREE.Mesh(bubbleG, bubbleM)
    // a resting place, for reduced motion, where the bubbles hold still
    bub.position.set(0, Y + 0.17, -0.2 + k * 0.09)
    bubbles.push(bub)
    g.add(bub)
  }
  for (const z of [-0.2, -0.02, 0.16]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.014, 4, 12), steel)
    strap.position.set(0, Y + 0.2, z)
    g.add(strap)
  }

  // bone spikes down the spine, behind the tank, leaning back
  const spineG = new THREE.ConeGeometry(0.035, 0.2, 5)
  for (let k = 0; k < 3; k++) {
    const sp = new THREE.Mesh(spineG, bone)
    sp.position.set(0, Y + 0.2, 0.24 + k * 0.08)
    sp.rotation.x = 0.55
    sp.scale.setScalar(1 - k * 0.18)
    g.add(sp)
  }

  // grip, trigger guard and a stock ending in a spike
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.14), rubber)
  grip.position.set(0, Y - 0.22, 0.22)
  grip.rotation.x = -0.35
  g.add(grip)
  for (const y of [-0.16, -0.24, -0.32]) {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.022, 0.155), steel)
    ring.position.set(0, Y + y, 0.22 + (y + 0.16) * -0.36)
    ring.rotation.x = -0.35
    g.add(ring)
  }
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 10, Math.PI), steel)
  guard.rotation.y = Math.PI / 2
  guard.position.set(0, Y - 0.13, 0.08)
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.22), gunmetal)
  stock.position.set(0, Y - 0.02, 0.47)
  const stockSpike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 5), bone)
  stockSpike.position.set(0, Y - 0.02, 0.65)
  stockSpike.rotation.x = Math.PI / 2
  g.add(guard, stock, stockSpike)

  // two dark hoses from the stock round to the tank, clamped in steel
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, Y + 0.04, 0.5),
      new THREE.Vector3(side * 0.2, Y + 0.22, 0.42),
      new THREE.Vector3(side * 0.16, Y + 0.34, 0.2),
      new THREE.Vector3(side * 0.07, Y + 0.24, 0.12),
    ])
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.024, 6), rubber))
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 6), steel)
    clamp.position.copy(curve.getPoint(0.55))
    g.add(clamp)
  }
  return { g, water, core, bubbles }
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
/**
 * Where a weapon hovers, relative to the ball: out to the side (melee right, ranged left),
 * just behind the shoulder, and its lean. Beside the shoulder the pauldron spikes reach
 * nearly to the corridor walls, and ahead of it the armour hides it from the camera;
 * just behind, it clears both and is always in view. It is pinned there, never eased:
 * easing left it a ball's length behind at full speed.
 */
export const HOVER = { side: 0.55, back: 0.5, up: 0.85, tilt: 0.08 }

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
    pos.copy(want)
    root.position.copy(pos)
    root.rotation.set(0, look.yaw, 0)
    swing.position.set(0, 0, 0)
    // ranged weapons point ahead but turn out a little, so the camera behind sees their side
    if (slot === 'melee') swing.rotation.set(0, 0, -HOVER.tilt)
    else swing.rotation.set(0, -0.35, 0)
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
      // the magma in the cracks breathes with the fire
      flame.magma.color.setHSL(0.045, 1, 0.5 + Math.sin(clock * 4.1) * 0.06)
    }
    if (tidal && shown === 'gun-1') {
      // the sea-glow churns and bubbles climb the tank
      tidal.core.color.setHSL(0.54, 1, 0.6 + Math.sin(clock * 3.1) * 0.07)
      tidal.bubbles.forEach((b, k) => {
        const t = (clock * 0.35 + k / tidal!.bubbles.length) % 1
        b.position.set(Math.sin(clock * 2 + k) * 0.035, 0.45 + 0.15 + Math.sin(t * Math.PI) * 0.06, -0.22 + t * 0.4)
      })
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
