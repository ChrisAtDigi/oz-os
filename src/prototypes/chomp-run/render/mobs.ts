import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/**
 * The mobs, built from simple shapes with a painted face:
 *  - blob: a soft white rounded cube on stubby legs; wanders more than it hunts.
 *  - brute: a red block body with arms and feet and an angry scowl; quick and pushy.
 *  - boss: a big yellow-green cube with one heavy-lidded eye, horns and teeth; slow but relentless.
 *  - slime: a wobbling green jelly dome with glowing eyes; slow and easily distracted.
 *  - golem: a hulk of stone blocks with lava in its cracks and a burning core; slow, heavy, keeps coming.
 * Each faces -z, stands on y = 0, and has a calm face and a scared face.
 */
export type MobKind = 'blob' | 'brute' | 'boss' | 'slime' | 'golem'

export const MOB_KINDS: Record<MobKind, { speed: number; aggr: number; scale: number; score: number }> = {
  blob: { speed: 0.9, aggr: -0.2, scale: 1, score: 1 },
  brute: { speed: 1.12, aggr: 0.1, scale: 1, score: 1 },
  boss: { speed: 0.82, aggr: 0.35, scale: 1.45, score: 2 },
  slime: { speed: 0.82, aggr: -0.1, scale: 1, score: 1 },
  golem: { speed: 0.74, aggr: 0.3, scale: 1.2, score: 2 },
}

/** Big mobs, worth more and announced as such. */
export const BIG: readonly MobKind[] = ['boss', 'golem']

/**
 * Which mobs a level gets: a boss from level 3, a golem on lava floors and on every floor from 6,
 * more brutes as you go deeper, and slimes from level 2 (most of all in the grove).
 */
export function mobMix(level: number, count: number, rand: () => number, themeId = ''): MobKind[] {
  const out: MobKind[] = []
  if (level >= 3 && out.length < count) out.push('boss')
  if ((themeId === 'lava' || level >= 6) && out.length < count) out.push('golem')
  const bruteChance = Math.min(0.65, 0.15 + level * 0.1)
  const slimeChance = level < 2 ? 0 : themeId === 'grove' ? 0.6 : 0.3
  while (out.length < count) out.push(rand() < bruteChance ? 'brute' : rand() < slimeChance ? 'slime' : 'blob')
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
    slimeBody: slimeGeometry(),
    slimeDrip: new THREE.SphereGeometry(0.07, 10, 8),
    slimePuddle: new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2),
    gloss: new THREE.SphereGeometry(0.08, 10, 8),
    golemTorso: new RoundedBoxGeometry(0.94, 0.82, 0.7, 2, 0.1),
    golemShoulder: new RoundedBoxGeometry(0.34, 0.3, 0.38, 2, 0.06),
    golemFist: new RoundedBoxGeometry(0.34, 0.46, 0.36, 2, 0.07),
    golemFoot: new RoundedBoxGeometry(0.3, 0.3, 0.36, 2, 0.06),
  }
  const golemSkin = golemTextures()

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
    slime: {
      calm: faceTex((g) => {
        // two glowing oval eyes and a small wobbly smile
        for (const x of [42, 86]) {
          g.fillStyle = 'rgba(240,255,190,0.35)'
          g.beginPath()
          g.ellipse(x, 52, 17, 21, 0, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#f2ffc8'
          g.beginPath()
          g.ellipse(x, 52, 11, 15, 0, 0, Math.PI * 2)
          g.fill()
        }
        g.strokeStyle = '#1f5a12'
        g.lineWidth = 4
        g.beginPath()
        g.moveTo(54, 88)
        g.quadraticCurveTo(64, 96, 76, 86)
        g.stroke()
      }),
      scared: faceTex((g) => {
        for (const x of [42, 86]) {
          dot(g, x, 52, 15, '#f2ffc8')
          dot(g, x, 56, 5, '#1f5a12')
        }
        g.strokeStyle = '#1f5a12'
        g.lineWidth = 4
        g.beginPath()
        for (let i = 0; i <= 5; i++) g.lineTo(46 + i * 7, 92 + (i % 2 ? -4 : 4))
        g.stroke()
      }),
    },
    golem: {
      calm: faceTex((g) => {
        // a stone ring holding a burning core
        dot(g, 64, 64, 50, '#5d5752')
        dot(g, 64, 64, 42, '#3a1608')
        const core = g.createRadialGradient(58, 58, 2, 64, 64, 38)
        core.addColorStop(0, '#fff6b0')
        core.addColorStop(0.35, '#ffd23a')
        core.addColorStop(0.8, '#ff6a12')
        core.addColorStop(1, '#a8260a')
        g.fillStyle = core
        g.beginPath()
        g.arc(64, 64, 38, 0, Math.PI * 2)
        g.fill()
        // the ring's blocks
        g.strokeStyle = '#2e2a28'
        g.lineWidth = 3
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.2
          g.beginPath()
          g.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42)
          g.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50)
          g.stroke()
        }
        g.beginPath()
        g.arc(64, 64, 50, 0, Math.PI * 2)
        g.stroke()
      }),
      scared: faceTex((g) => {
        // the fire goes out: a dim ember in a dark socket
        dot(g, 64, 64, 50, '#5d5752')
        dot(g, 64, 64, 42, '#1c1a22')
        dot(g, 64, 64, 14, '#6fb8ff')
        dot(g, 64, 64, 6, '#e8f6ff')
        g.strokeStyle = '#2e2a28'
        g.lineWidth = 3
        g.beginPath()
        g.arc(64, 64, 50, 0, Math.PI * 2)
        g.stroke()
      }),
    },
  }

  const dispose = () => {
    for (const v of Object.values(geo)) v.dispose()
    for (const f of Object.values(faces)) {
      f.calm.dispose()
      f.scared.dispose()
    }
    golemSkin.map.dispose()
    golemSkin.glow.dispose()
  }

  return { geo, faces, golemSkin, dispose }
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

/** The slime's height, and its radius at a height: a dome with a flared, drippy base. */
const SLIME_H = 0.66
function slimeRadius(y: number) {
  const t = Math.min(1, Math.max(0, y / SLIME_H))
  return 0.47 * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.2))) + 0.07 * Math.exp(-y / 0.05)
}

/** A jelly dome with a little peak on top and lumps round the base where it drips. */
function slimeGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= 18; i++) {
    const y = (i / 18) * SLIME_H
    pts.push(new THREE.Vector2(Math.max(0.03, slimeRadius(y)), y))
  }
  pts.push(new THREE.Vector2(0.03, SLIME_H + 0.05), new THREE.Vector2(0, SLIME_H + 0.06))
  const g = new THREE.LatheGeometry(pts, 24)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = p.getZ(i)
    const y = p.getY(i)
    const a = Math.atan2(z, x)
    const lump = 1 + Math.max(0, Math.sin(a * 5 + 0.6)) * 0.09 * Math.max(0, 1 - y / 0.3)
    p.setX(i, x * lump)
    p.setZ(i, z * lump)
  }
  g.computeVertexNormals()
  return g
}

/** Grey stone blocks with lava running in the cracks: a colour map and a glow map. */
function golemTextures() {
  const S = 128
  const mk = (draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d')
    if (g) draw(g)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  // the same cracks on both maps, so the glow sits exactly in them
  const cracks: [number, number][][] = [
    [
      [0, 40],
      [30, 46],
      [52, 36],
      [80, 44],
      [128, 38],
    ],
    [
      [0, 92],
      [40, 86],
      [70, 96],
      [100, 88],
      [128, 94],
    ],
    [
      [52, 36],
      [58, 64],
      [70, 96],
    ],
    [
      [96, 0],
      [92, 20],
      [80, 44],
    ],
    [
      [30, 46],
      [24, 70],
      [40, 86],
    ],
    [
      [100, 88],
      [106, 110],
      [98, 128],
    ],
  ]
  const trace = (g: CanvasRenderingContext2D) => {
    for (const c of cracks) {
      g.beginPath()
      c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.stroke()
    }
  }
  const map = mk((g) => {
    g.fillStyle = '#b3aca4'
    g.fillRect(0, 0, S, S)
    // lighter block faces and darker seams
    for (const [x, y, w, h] of [
      [6, 6, 50, 26],
      [62, 4, 60, 30],
      [4, 52, 16, 30],
      [64, 52, 30, 34],
      [10, 100, 50, 24],
      [74, 104, 22, 20],
    ]) {
      g.fillStyle = '#c4bdb5'
      g.fillRect(x, y, w, h)
    }
    g.lineCap = g.lineJoin = 'round'
    g.strokeStyle = '#5a534d'
    g.lineWidth = 6
    trace(g)
  })
  const glow = mk((g) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, S, S)
    g.lineCap = g.lineJoin = 'round'
    g.strokeStyle = '#ffb040'
    g.lineWidth = 2.5
    trace(g)
  })
  return { map, glow }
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
  let faceLean = 0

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
  } else if (kind === 'slime') {
    const skin = std(0x6ad43c, 0x1e5a08, { roughness: 0.18, transparent: true, opacity: 0.88 })
    mesh(G.slimeBody, skin, 0, 0, 0)
    mesh(G.slimePuddle, skin, 0, 0.012, 0.04).scale.set(1.1, 1, 1.15)
    // drips running down the sides
    for (const [x, y, z] of [
      [-0.3, 0.3, -0.24],
      [0.36, 0.2, -0.12],
    ])
      mesh(G.slimeDrip, skin, x, y, z).scale.set(0.8, 1.6, 0.8)
    // a glossy highlight, as on wet jelly
    const gloss = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
    mats.push(gloss)
    mesh(G.gloss, gloss, -0.15, 0.45, -0.27).scale.set(0.9, 1.4, 0.5)
    // the face leans back with the dome so it sits on the surface
    faceY = 0.36
    faceSize = 0.56
    half = slimeRadius(faceY) - 0.01
    faceLean = Math.atan((slimeRadius(faceY - 0.05) - slimeRadius(faceY + 0.05)) / 0.1)
  } else if (kind === 'golem') {
    const skin = std(0xffffff, 0xff8a2a, { roughness: 0.9, map: kit.golemSkin.map, emissiveMap: kit.golemSkin.glow, emissiveIntensity: 1.1 })
    mesh(G.golemTorso, skin, 0, 0.74, 0)
    const stone = std(0xffffff, 0x000000, { roughness: 0.9, map: kit.golemSkin.map })
    for (const x of [-0.58, 0.58]) {
      mesh(G.golemShoulder, skin, x, 1.0, 0)
      const arm = new THREE.Group()
      arm.position.set(x * 1.06, 0.92, 0)
      mesh(G.golemFist, stone, 0, -0.3, 0, arm)
      body.add(arm)
      arms.push(arm)
    }
    for (const x of [-0.22, 0.22]) feet.push(mesh(G.golemFoot, stone, x, 0.15, 0.02, group))
    faceY = 0.76
    half = 0.35
    faceSize = 0.56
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
  fm.rotation.set(faceLean, Math.PI, 0) // the plane faces +z by default; turn it to the front (-z)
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
  const g = GAIT[p.kind]
  const s = Math.sin(time * g.speed + phase)
  const c = Math.cos(time * g.speed + phase)
  // a slime wobbles like jelly instead of stepping
  const sq = p.kind === 'slime' ? c * g.squash : Math.abs(c) * g.squash
  p.body.position.y = Math.abs(s) * g.bob
  p.body.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5)
  p.body.rotation.z = s * g.sway
  if (scared) p.body.rotation.y = Math.sin(time * 18 + phase) * 0.12 // shiver
  else p.body.rotation.y = 0
  p.feet.forEach((f, i) => {
    f.position.y = (p.kind === 'brute' ? 0.09 : p.kind === 'golem' ? 0.15 : 0.1) + Math.max(0, (i % 2 ? s : -s)) * 0.08
  })
  p.arms.forEach((a, i) => {
    a.rotation.x = (i % 2 ? s : -s) * g.swing
  })
}

/** How each kind moves: step speed, squash, bob, side-to-side sway and arm swing. */
const GAIT: Record<MobKind, { speed: number; squash: number; bob: number; sway: number; swing: number }> = {
  blob: { speed: 8, squash: 0.07, bob: 0.07, sway: 0.08, swing: 0.6 },
  brute: { speed: 11, squash: 0.03, bob: 0.07, sway: 0.08, swing: 0.6 },
  boss: { speed: 5, squash: 0.07, bob: 0.04, sway: 0.04, swing: 0.6 },
  slime: { speed: 6, squash: 0.09, bob: 0, sway: 0.05, swing: 0 },
  golem: { speed: 4.5, squash: 0.015, bob: 0.05, sway: 0.05, swing: 0.45 },
}
