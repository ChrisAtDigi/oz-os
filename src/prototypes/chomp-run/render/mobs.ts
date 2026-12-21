import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/**
 * The three mobs, built from simple blocks with a painted face:
 *  - blob: a soft white rounded cube on stubby legs; wanders more than it hunts.
 *  - brute: a red block body with arms and feet and an angry scowl; quick and pushy.
 *  - boss: a big yellow-green cube with one heavy-lidded eye, horns and teeth; slow but relentless.
 * Each faces -z, stands on y = 0, and has a calm face and a scared face.
 */
export type MobKind = 'blob' | 'brute' | 'boss'

export const MOB_KINDS: Record<MobKind, { speed: number; aggr: number; scale: number; score: number }> = {
  blob: { speed: 0.9, aggr: -0.2, scale: 1, score: 1 },
  brute: { speed: 1.12, aggr: 0.1, scale: 1, score: 1 },
  boss: { speed: 0.82, aggr: 0.35, scale: 1.45, score: 2 },
}

/** Which mobs a level gets: a boss from level 3, more brutes as you go deeper. */
export function mobMix(level: number, count: number, rand: () => number): MobKind[] {
  const out: MobKind[] = []
  if (level >= 3 && count > 0) out.push('boss')
  const bruteChance = Math.min(0.65, 0.15 + level * 0.1)
  while (out.length < count) out.push(rand() < bruteChance ? 'brute' : 'blob')
  return out
}

const SCARED = { color: 0x7d8f96, emissive: 0x10202a }

type FaceSet = { calm: THREE.CanvasTexture; scared: THREE.CanvasTexture }

function faceTex(draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  if (g) {
    g.lineCap = g.lineJoin = 'round'
    draw(g)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const INK = '#141018'

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill = INK) {
  g.fillStyle = fill
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}

/** Shared geometry and face textures for every mob, built once per window. */
export function createMobKit() {
  const geo = {
    blobBody: new RoundedBoxGeometry(0.82, 0.74, 0.82, 4, 0.16),
    blobLeg: new RoundedBoxGeometry(0.26, 0.2, 0.26, 2, 0.08),
    bruteBody: new THREE.BoxGeometry(0.8, 0.78, 0.8),
    bruteArm: new THREE.BoxGeometry(0.16, 0.26, 0.24),
    bruteFoot: new THREE.BoxGeometry(0.24, 0.18, 0.26),
    bossBody: new RoundedBoxGeometry(0.86, 0.86, 0.86, 3, 0.06),
    horn: hornGeometry(),
    face: new THREE.PlaneGeometry(1, 1),
  }

  const faces: Record<MobKind, FaceSet> = {
    blob: {
      calm: faceTex((g) => {
        dot(g, 40, 62, 7)
        dot(g, 88, 62, 7)
        g.strokeStyle = INK
        g.lineWidth = 5
        g.beginPath()
        g.moveTo(30, 80)
        g.lineTo(98, 80)
        g.stroke()
      }),
      scared: faceTex((g) => {
        dot(g, 40, 58, 9, '#ffffff')
        dot(g, 88, 58, 9, '#ffffff')
        dot(g, 40, 60, 4)
        dot(g, 88, 60, 4)
        g.strokeStyle = INK
        g.lineWidth = 4
        g.beginPath()
        for (let i = 0; i <= 6; i++) g.lineTo(34 + i * 10, 86 + (i % 2 ? -5 : 5))
        g.stroke()
      }),
    },
    brute: {
      calm: faceTex((g) => {
        // square eyes with a glint, brows slanting in, a flat scowl
        g.fillStyle = INK
        g.fillRect(22, 46, 30, 30)
        g.fillRect(76, 46, 30, 30)
        g.fillStyle = '#ffffff'
        g.fillRect(26, 50, 8, 8)
        g.fillRect(80, 50, 8, 8)
        g.strokeStyle = INK
        g.lineWidth = 9
        g.beginPath()
        g.moveTo(18, 30)
        g.lineTo(56, 42)
        g.moveTo(110, 30)
        g.lineTo(72, 42)
        g.stroke()
        g.fillStyle = INK
        g.beginPath()
        g.moveTo(44, 104)
        g.lineTo(84, 104)
        g.lineTo(78, 94)
        g.lineTo(50, 94)
        g.closePath()
        g.fill()
      }),
      scared: faceTex((g) => {
        g.fillStyle = '#ffffff'
        g.fillRect(20, 40, 34, 34)
        g.fillRect(74, 40, 34, 34)
        g.fillStyle = INK
        g.fillRect(31, 51, 12, 12)
        g.fillRect(85, 51, 12, 12)
        g.strokeStyle = INK
        g.lineWidth = 6
        g.beginPath()
        g.moveTo(20, 30)
        g.lineTo(52, 22)
        g.moveTo(108, 30)
        g.lineTo(76, 22)
        g.stroke()
        dot(g, 64, 96, 10)
      }),
    },
    boss: {
      calm: faceTex((g) => {
        // one big eye under a heavy lid
        dot(g, 64, 50, 26, '#f4eccc')
        dot(g, 64, 54, 17, '#c8141e')
        dot(g, 64, 55, 8, '#ffd23a')
        dot(g, 64, 55, 3.5, INK)
        g.fillStyle = '#8a9a24' // the lid, the body's own colour, a little darker
        g.beginPath()
        g.moveTo(34, 50)
        g.quadraticCurveTo(64, 20, 94, 50)
        g.quadraticCurveTo(64, 36, 34, 50)
        g.fill()
        g.strokeStyle = INK
        g.lineWidth = 4
        g.beginPath()
        g.moveTo(32, 50)
        g.quadraticCurveTo(64, 36, 96, 50)
        g.stroke()
        g.beginPath()
        g.arc(64, 50, 26, 0.15, Math.PI - 0.15)
        g.stroke()
        // a jagged grin
        g.fillStyle = INK
        g.fillRect(18, 88, 92, 22)
        g.fillStyle = '#f2ecd2'
        for (let i = 0; i < 6; i++) {
          const x = 20 + i * 15
          g.beginPath()
          g.moveTo(x, 88)
          g.lineTo(x + 13, 88)
          g.lineTo(x + 6.5, 101 + (i % 2) * 4)
          g.closePath()
          g.fill()
        }
      }),
      scared: faceTex((g) => {
        dot(g, 64, 50, 28, '#f4eccc')
        dot(g, 64, 50, 9, '#c8141e')
        dot(g, 64, 50, 3, INK)
        g.strokeStyle = INK
        g.lineWidth = 4
        g.beginPath()
        g.arc(64, 50, 28, 0, Math.PI * 2)
        g.stroke()
        g.fillStyle = INK
        g.beginPath()
        g.ellipse(64, 98, 18, 12, 0, 0, Math.PI * 2)
        g.fill()
      }),
    },
  }

  const dispose = () => {
    for (const v of Object.values(geo)) v.dispose()
    for (const f of Object.values(faces)) {
      f.calm.dispose()
      f.scared.dispose()
    }
  }

  return { geo, faces, dispose }
}

export type MobKit = ReturnType<typeof createMobKit>

/** A curved horn: a cone bent upward along a short arc. */
function hornGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector2(0.07 * (1 - i / 6) + 0.004, (i / 6) * 0.34))
  const g = new THREE.LatheGeometry(pts, 8)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    // bend outward (+x) then up: more bend the higher you go
    p.setX(i, p.getX(i) + y * y * 1.4)
  }
  g.computeVertexNormals()
  return g
}

export interface MobParts {
  kind: MobKind
  group: THREE.Group
  /** Everything that bobs and squashes. */
  body: THREE.Group
  feet: THREE.Object3D[]
  arms: THREE.Object3D[]
  /** Body materials, with their own colours, to swap for the scared colour. */
  tints: { mat: THREE.MeshStandardMaterial; color: number; emissive: number }[]
  face: THREE.MeshBasicMaterial
  faces: FaceSet
  /** Every material, for the X-Ray see-through switch. */
  mats: THREE.Material[]
}

export function buildMob(kit: MobKit, kind: MobKind): MobParts {
  const group = new THREE.Group()
  const body = new THREE.Group()
  group.add(body)
  const feet: THREE.Object3D[] = []
  const arms: THREE.Object3D[] = []
  const tints: MobParts['tints'] = []
  const mats: THREE.Material[] = []
  const std = (color: number, emissive: number, extra?: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.5, roughness: 0.55, ...extra })
    tints.push({ mat: m, color, emissive })
    mats.push(m)
    return m
  }
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = body) => {
    const o = new THREE.Mesh(geo, mat)
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  const G = kit.geo
  const face = new THREE.MeshBasicMaterial({ map: kit.faces[kind].calm, transparent: true, depthWrite: false })
  mats.push(face)
  let faceSize = 0.7
  let faceY = 0
  let half = 0.41

  if (kind === 'blob') {
    const skin = std(0xf3f1f6, 0x2a2638, { roughness: 0.35 })
    mesh(G.blobBody, skin, 0, 0.5, 0)
    for (const [x, z] of [
      [-0.24, -0.2],
      [0.24, -0.2],
      [-0.24, 0.2],
      [0.24, 0.2],
    ])
      feet.push(mesh(G.blobLeg, skin, x, 0.1, z, group))
    faceY = 0.46
    half = 0.41
  } else if (kind === 'brute') {
    const skin = std(0xc81a1a, 0x3a0006, { roughness: 0.7, flatShading: true })
    mesh(G.bruteBody, skin, 0, 0.55, 0)
    for (const x of [-0.48, 0.48]) arms.push(mesh(G.bruteArm, skin, x, 0.5, 0))
    for (const x of [-0.2, 0.2]) feet.push(mesh(G.bruteFoot, skin, x, 0.09, 0.02, group))
    faceY = 0.55
    half = 0.4
  } else {
    const skin = std(0xc6d23a, 0x3a4206, { roughness: 0.8 })
    const hornMat = std(0x5d5a58, 0x101010, { roughness: 0.5 })
    mesh(G.bossBody, skin, 0, 0.47, 0)
    const hl = mesh(G.horn, hornMat, -0.38, 0.78, 0.05)
    hl.scale.x = -1 // the left horn mirrors the right
    hl.rotation.z = Math.PI * 0.12
    const hr = mesh(G.horn, hornMat, 0.38, 0.78, 0.05)
    hr.rotation.z = -Math.PI * 0.12
    faceY = 0.5
    half = 0.43
    faceSize = 0.78
  }

  const fm = new THREE.Mesh(G.face, face)
  fm.position.set(0, faceY, -half - 0.006)
  fm.rotation.y = Math.PI // the plane faces +z by default; turn it to the front (-z)
  fm.scale.setScalar(faceSize)
  body.add(fm)

  group.scale.setScalar(MOB_KINDS[kind].scale)
  group.traverse((o) => {
    o.renderOrder = 5
  })
  return { kind, group, body, feet, arms, tints, face, faces: kit.faces[kind], mats }
}

/**
 * Animate a mob for this frame: a waddle and squash as it walks, swinging arms
 * and stepping feet, the scared colours and face while Chomp is on.
 * `still` (reduced motion) keeps the pose and only swaps colours.
 */
export function poseMob(p: MobParts, time: number, phase: number, scared: boolean, flash: boolean, still: boolean) {
  const showScared = scared && !flash
  for (const t of p.tints) {
    t.mat.color.setHex(showScared ? SCARED.color : t.color)
    t.mat.emissive.setHex(showScared ? SCARED.emissive : t.emissive)
  }
  const want = showScared ? p.faces.scared : p.faces.calm
  if (p.face.map !== want) {
    p.face.map = want
    p.face.needsUpdate = true
  }
  if (still) return
  const speed = p.kind === 'boss' ? 5 : p.kind === 'brute' ? 11 : 8
  const s = Math.sin(time * speed + phase)
  const c = Math.cos(time * speed + phase)
  const squash = p.kind === 'brute' ? 0.03 : 0.07
  p.body.position.y = Math.abs(s) * (p.kind === 'boss' ? 0.04 : 0.07)
  p.body.scale.set(1 + Math.abs(c) * squash * 0.5, 1 - Math.abs(c) * squash, 1 + Math.abs(c) * squash * 0.5)
  p.body.rotation.z = s * (p.kind === 'boss' ? 0.04 : 0.08)
  if (scared) p.body.rotation.y = Math.sin(time * 18 + phase) * 0.12 // shiver
  else p.body.rotation.y = 0
  p.feet.forEach((f, i) => {
    f.position.y = (p.kind === 'brute' ? 0.09 : 0.1) + Math.max(0, (i % 2 ? s : -s)) * 0.08
  })
  p.arms.forEach((a, i) => {
    a.rotation.x = (i % 2 ? s : -s) * 0.6
  })
}
