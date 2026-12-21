import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { T, TAU, WH } from '../config'
import { spreadFaces, wallFaces, type Face } from './decor'

/**
 * Set dressing: claw scratches, hanging vines, moss, icicles on the walls; grass, flowers,
 * dry grass, loose rocks and crystal clusters along their feet. Each floor theme gets its own mix.
 * Everything is instanced (one draw per kind), drawn in code, and holds still: nothing here animates.
 */

type DecalKind = 'scratch' | 'vine' | 'moss' | 'icicles'
type TuftKind = 'grass' | 'flowers' | 'dry'

/** How much of each thing a theme gets, per 100 floor cells. */
type Mix = Partial<Record<DecalKind | TuftKind | 'rocks' | 'crystals', number>>
const MIX: Record<string, Mix> = {
  stone: { scratch: 3, moss: 3, vine: 2, rocks: 8, grass: 4 },
  grove: { vine: 8, moss: 4, grass: 22, flowers: 9, rocks: 3, scratch: 1 },
  ice: { icicles: 9, crystals: 6, rocks: 3, scratch: 2 },
  lava: { scratch: 4, rocks: 10 },
  clay: { dry: 12, rocks: 8, scratch: 3 },
  // the padded room is kept tidy: only a few claw marks in the padding
  padded: { scratch: 4 },
}
const ROCK_COLOR: Record<string, number> = { stone: 0x8a8580, grove: 0x9a7448, ice: 0xb8cfe0, lava: 0x4a3430, clay: 0xb0824e }

/** Decal size on the wall (w, h), and where its middle sits: [low, high] for a random height. */
const DECAL: Record<DecalKind, { w: number; h: number; y: [number, number]; px: [number, number] }> = {
  scratch: { w: 0.8, h: 0.8, y: [0.6, 1.4], px: [128, 128] },
  vine: { w: 0.7, h: 1.5, y: [WH - 0.75, WH - 0.75], px: [128, 256] },
  moss: { w: 1.6, h: 0.6, y: [WH - 0.3, WH - 0.3], px: [256, 96] },
  icicles: { w: 1.8, h: 0.7, y: [WH - 0.35, WH - 0.35], px: [256, 100] },
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (g) {
    g.lineCap = g.lineJoin = 'round'
    draw(g)
  }
  const tx = new THREE.CanvasTexture(c)
  tx.colorSpace = THREE.SRGBColorSpace
  return tx
}

/** A seeded random, so the art is the same every time. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- the wall decals ----------

/** Four claw gouges: dark slivers with a pale lower lip, like the scratch sample. */
function drawScratch(g: CanvasRenderingContext2D) {
  for (let k = 0; k < 4; k++) {
    const x0 = 30 + k * 20
    const y0 = 14 + Math.abs(k - 1.5) * 6
    const x1 = x0 - 26
    const y1 = 112 - Math.abs(k - 1.5) * 8
    const sliver = (dx: number, dy: number, w: number, col: string) => {
      g.fillStyle = col
      g.beginPath()
      g.moveTo(x0 + dx, y0 + dy)
      g.quadraticCurveTo((x0 + x1) / 2 + w + dx, (y0 + y1) / 2 + dy, x1 + dx, y1 + dy)
      g.quadraticCurveTo((x0 + x1) / 2 - w * 0.2 + dx, (y0 + y1) / 2 + dy, x0 + dx, y0 + dy)
      g.fill()
    }
    sliver(2, 2, 9, 'rgba(255,248,230,0.35)')
    sliver(0, 0, 8, 'rgba(22,16,18,0.82)')
  }
}

/** A trailing vine with curls and paired leaves, hanging from the wall top. */
function drawVine(g: CanvasRenderingContext2D) {
  const r = rng(5)
  const stem = (x0: number, len: number, phase: number) => {
    const pts: [number, number][] = []
    for (let i = 0; i <= 24; i++) {
      const y = (i / 24) * len
      pts.push([x0 + Math.sin(y / 34 + phase) * 14, y])
    }
    g.strokeStyle = '#2f5a1c'
    g.lineWidth = 7
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
    g.strokeStyle = '#5c9a32'
    g.lineWidth = 3.5
    g.stroke()
    // a curl at the tip
    const [tx, ty] = pts[pts.length - 1]
    g.beginPath()
    g.arc(tx + 7, ty, 7, Math.PI, Math.PI * 2.6)
    g.stroke()
    // leaves on alternate sides
    for (let i = 2; i < 24; i += 3) {
      const [x, y] = pts[i]
      const side = i % 2 ? 1 : -1
      const lx = x + side * 13
      const ly = y + 4
      g.save()
      g.translate(lx, ly)
      g.rotate(side * (0.6 + r() * 0.4))
      g.fillStyle = '#2f5a1c'
      g.beginPath()
      g.ellipse(0, 0, 12, 7, 0, 0, TAU)
      g.fill()
      g.fillStyle = i % 4 ? '#6fb83e' : '#8ccf4a'
      g.beginPath()
      g.ellipse(-1, -1, 10, 5, 0, 0, TAU)
      g.fill()
      g.restore()
    }
  }
  stem(52, 236, 0)
  stem(92, 170, 2)
}

/** A cushion of moss over the wall top, dripping down in lobes. */
function drawMoss(g: CanvasRenderingContext2D) {
  const r = rng(9)
  const lobes = Array.from({ length: 9 }, (_, i) => ({ x: 14 + i * 29 + (r() - 0.5) * 10, d: 26 + r() * 50, w: 12 + r() * 10 }))
  const shape = (dy: number) => {
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(256, 0)
    g.lineTo(256, 22 + dy)
    for (let i = lobes.length - 1; i >= 0; i--) {
      const l = lobes[i]
      g.lineTo(l.x + l.w, 22 + dy)
      g.quadraticCurveTo(l.x + l.w, l.d + dy, l.x, l.d + dy + 4)
      g.quadraticCurveTo(l.x - l.w, l.d + dy, l.x - l.w, 22 + dy)
    }
    g.lineTo(0, 22 + dy)
    g.closePath()
    g.fill()
  }
  g.fillStyle = '#3f4a14'
  shape(4)
  g.fillStyle = '#7c8c26'
  shape(0)
  g.fillStyle = '#a0b03a'
  g.fillRect(0, 0, 256, 10)
  // light speckles
  g.fillStyle = '#c4d25a'
  for (let i = 0; i < 40; i++) {
    g.beginPath()
    g.arc(r() * 256, r() * 24, 1.5 + r() * 2, 0, TAU)
    g.fill()
  }
}

/** A snow lip along the wall top with icicles hanging from it. */
function drawIcicles(g: CanvasRenderingContext2D) {
  const r = rng(13)
  let x = 4
  while (x < 250) {
    const w = 10 + r() * 14
    const len = 26 + r() * 64
    const grad = g.createLinearGradient(0, 16, 0, 16 + len)
    grad.addColorStop(0, '#e8f8ff')
    grad.addColorStop(1, '#7cc8f0')
    g.fillStyle = grad
    g.beginPath()
    g.moveTo(x, 18)
    g.lineTo(x + w, 18)
    g.lineTo(x + w * 0.45, 18 + len)
    g.closePath()
    g.fill()
    g.fillStyle = 'rgba(255,255,255,0.8)'
    g.fillRect(x + w * 0.2, 20, 2.5, len * 0.5)
    x += w + r() * 6
  }
  g.fillStyle = '#9fd6f2'
  g.beginPath()
  g.roundRect(0, 6, 256, 20, 10)
  g.fill()
  g.fillStyle = '#f6fcff'
  g.beginPath()
  g.roundRect(0, 2, 256, 18, 9)
  g.fill()
}

// ---------- the floor tufts ----------

function blades(g: CanvasRenderingContext2D, n: number, seed: number, cols: [string, string, string]) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const bx = 64 + (r() - 0.5) * 50
    const h = 50 + r() * 64
    const lean = (r() - 0.5) * 70
    const w = 4 + r() * 4
    g.fillStyle = cols[i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2]
    g.beginPath()
    g.moveTo(bx - w, 128)
    g.quadraticCurveTo(bx - w * 0.5 + lean * 0.3, 128 - h * 0.5, bx + lean, 128 - h)
    g.quadraticCurveTo(bx + w * 0.5 + lean * 0.3, 128 - h * 0.5, bx + w, 128)
    g.closePath()
    g.fill()
  }
}

const drawGrass = (g: CanvasRenderingContext2D) => blades(g, 22, 21, ['#2f6a22', '#5fae32', '#9ad24a'])

function drawFlowers(g: CanvasRenderingContext2D) {
  blades(g, 16, 23, ['#2f6a22', '#4f9a2a', '#7cc23e'])
  for (const [x, y, s] of [
    [44, 46, 1],
    [84, 36, 1.15],
    [66, 64, 0.9],
  ]) {
    g.strokeStyle = '#3f7a26'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + (64 - x) * 0.3, 124)
    g.stroke()
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * TAU
      g.fillStyle = p % 2 ? '#ff8a1a' : '#ff9e2e'
      g.beginPath()
      g.ellipse(x + Math.cos(a) * 9 * s, y + Math.sin(a) * 9 * s, 7 * s, 4.5 * s, a, 0, TAU)
      g.fill()
    }
    g.fillStyle = '#ffd23a'
    g.beginPath()
    g.arc(x, y, 5 * s, 0, TAU)
    g.fill()
  }
}

const drawDry = (g: CanvasRenderingContext2D) => blades(g, 26, 29, ['#8a6224', '#c8962e', '#e8c058'])

/** Two crossed upright planes, so a tuft looks full from any side. */
function crossGeometry(w: number, h: number) {
  const a = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0)
  const b = a.clone().rotateY(Math.PI / 2)
  const g = mergeGeometries([a, b])
  a.dispose()
  b.dispose()
  if (!g) throw new Error('tuft geometry did not merge')
  return g
}

/** A small cluster of crystal spikes, merged into one shape. */
function crystalGeometry() {
  const r = rng(31)
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 5; i++) {
    const h = 0.25 + r() * 0.35 + (i === 0 ? 0.2 : 0)
    const c = new THREE.ConeGeometry(0.06 + r() * 0.04, h, 5).translate(0, h / 2, 0)
    c.rotateZ((r() - 0.5) * (i === 0 ? 0.2 : 0.9))
    c.rotateY(r() * TAU)
    c.translate(i === 0 ? 0 : (r() - 0.5) * 0.24, 0, i === 0 ? 0 : (r() - 0.5) * 0.24)
    parts.push(c.toNonIndexed())
    c.dispose()
  }
  const g = mergeGeometries(parts)
  for (const p of parts) p.dispose()
  if (!g) throw new Error('crystal geometry did not merge')
  g.computeVertexNormals()
  return g
}

export function createDressingKit() {
  const decalPainters: Record<DecalKind, (g: CanvasRenderingContext2D) => void> = {
    scratch: drawScratch,
    vine: drawVine,
    moss: drawMoss,
    icicles: drawIcicles,
  }
  const decalMats = {} as Record<DecalKind, THREE.MeshLambertMaterial>
  for (const k of Object.keys(decalPainters) as DecalKind[]) {
    const [w, h] = DECAL[k].px
    decalMats[k] = new THREE.MeshLambertMaterial({
      map: canvas(w, h, decalPainters[k]),
      transparent: true,
      alphaTest: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide, // some are mirrored
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  }
  // ice catches what little light there is
  decalMats.icicles.emissive.setHex(0xffffff)
  decalMats.icicles.emissiveMap = decalMats.icicles.map
  decalMats.icicles.emissiveIntensity = 0.45
  const tuftPainters: Record<TuftKind, (g: CanvasRenderingContext2D) => void> = { grass: drawGrass, flowers: drawFlowers, dry: drawDry }
  const tuftMats = {} as Record<TuftKind, THREE.MeshLambertMaterial>
  for (const k of Object.keys(tuftPainters) as TuftKind[])
    tuftMats[k] = new THREE.MeshLambertMaterial({ map: canvas(128, 128, tuftPainters[k]), alphaTest: 0.45, side: THREE.DoubleSide })

  const decalGeo = new THREE.PlaneGeometry(1, 1)
  const tuftGeo = crossGeometry(0.7, 0.62)
  const rockGeo = new THREE.DodecahedronGeometry(0.13, 0)
  const rockMat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true })
  const crystalGeo = crystalGeometry()
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xa6d2ff,
    emissive: 0x3a7aff,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.1,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  })

  return {
    decalMats,
    tuftMats,
    decalGeo,
    tuftGeo,
    rockGeo,
    rockMat,
    crystalGeo,
    crystalMat,
    dispose() {
      for (const m of [...Object.values(decalMats), ...Object.values(tuftMats)]) {
        m.map?.dispose()
        m.dispose()
      }
      for (const o of [decalGeo, tuftGeo, rockGeo, rockMat, crystalGeo, crystalMat]) o.dispose()
    },
  }
}

export type DressingKit = ReturnType<typeof createDressingKit>

const key = (f: Face) => `${f.tx},${f.ty},${f.dx},${f.dz}`

/** A spot on a wall face: `along` slides it sideways, `out` steps it away from the wall. */
function spot(f: Face, along: number, out: number) {
  // sideways along the wall is the step turned a quarter
  const sx = -f.dz
  const sz = f.dx
  return {
    x: f.tx * T + f.dx * (T / 2 - out) + sx * along,
    z: f.ty * T + f.dz * (T / 2 - out) + sz * along,
    yaw: Math.atan2(-f.dx, -f.dz),
  }
}

/**
 * Dress one level. `busy` holds wall faces already used (torches, lava), which stay bare;
 * `skip` holds cells to keep clear, such as the start and the portal.
 */
export function buildDressing(
  kit: DressingKit,
  plan: { grid: number[][]; n: number; themeId: string; skip: { tx: number; ty: number }[]; busy: Set<string>; rand?: () => number },
): THREE.Group {
  const root = new THREE.Group()
  root.name = 'dressing'
  const rand = plan.rand ?? Math.random
  const mix = MIX[plan.themeId] ?? {}
  const floors = plan.grid.reduce((a, row) => a + row.filter((v) => v === 0).length, 0)
  const count = (k: keyof Mix) => Math.round(((mix[k] ?? 0) * floors) / 100)
  const free = wallFaces(plan.grid, plan.n).filter(
    (f) => !plan.busy.has(key(f)) && !plan.skip.some((s) => s.tx === f.tx && s.ty === f.ty),
  )
  // a face holds one wall decal; floor things may share
  const take = (k: keyof Mix, gap: number) => {
    const picks = spreadFaces(
      free.filter((f) => !plan.busy.has(key(f))),
      count(k),
      gap,
    )
    for (const p of picks) plan.busy.add(key(p))
    return picks
  }
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const pos = new THREE.Vector3()
  const scl = new THREE.Vector3()

  // wall decals, each kind one instanced draw
  for (const k of ['scratch', 'vine', 'moss', 'icicles'] as DecalKind[]) {
    if (!mix[k]) continue
    const faces = take(k, k === 'scratch' ? 4 : 2)
    if (!faces.length) continue
    const d = DECAL[k]
    const im = new THREE.InstancedMesh(kit.decalGeo, kit.decalMats[k], faces.length)
    faces.forEach((f, i) => {
      const along = k === 'scratch' || k === 'vine' ? (rand() - 0.5) * (T - d.w - 0.3) : 0
      // a hair off the wall: an offset alone does nothing for a wall seen straight on
      const p = spot(f, along, 0.015 + i * 0.0005)
      pos.set(p.x, d.y[0] + rand() * (d.y[1] - d.y[0]), p.z)
      q.setFromAxisAngle(up, p.yaw)
      // mirror half of them so repeats are harder to spot
      scl.set(d.w * (rand() < 0.5 ? -1 : 1), d.h, 1)
      im.setMatrixAt(i, m4.compose(pos, q, scl))
    })
    im.frustumCulled = false
    // the walls are see-through-capable (X-Ray), so they sort with the see-through things: draw after them
    im.renderOrder = 2
    root.add(im)
  }

  // tufts at the feet of the walls, a few per chosen face
  for (const k of ['grass', 'flowers', 'dry'] as TuftKind[]) {
    const faces = spreadFaces(free, count(k), 1)
    if (!faces.length) continue
    const per = 2
    const im = new THREE.InstancedMesh(kit.tuftGeo, kit.tuftMats[k], faces.length * per)
    let i = 0
    for (const f of faces)
      for (let j = 0; j < per; j++) {
        const p = spot(f, (rand() - 0.5) * (T - 0.5), 0.18 + rand() * 0.12)
        pos.set(p.x, 0, p.z)
        q.setFromAxisAngle(up, rand() * TAU)
        const s = 0.8 + rand() * 0.5
        scl.set(s, s * (0.85 + rand() * 0.3), s)
        im.setMatrixAt(i++, m4.compose(pos, q, scl))
      }
    im.frustumCulled = false
    root.add(im)
  }

  // loose rocks: little heaps of two to four against a wall
  const heaps = spreadFaces(free, count('rocks'), 2)
  if (heaps.length) {
    kit.rockMat.color.setHex(ROCK_COLOR[plan.themeId] ?? 0x8a8580)
    const sizes = heaps.map(() => 2 + Math.floor(rand() * 3))
    const im = new THREE.InstancedMesh(kit.rockGeo, kit.rockMat, sizes.reduce((a, b) => a + b, 0))
    let i = 0
    heaps.forEach((f, h) => {
      const along = (rand() - 0.5) * (T - 0.6)
      for (let j = 0; j < sizes[h]; j++) {
        const p = spot(f, along + (rand() - 0.5) * 0.4, 0.14 + rand() * 0.22)
        const s = (j === 0 ? 1.3 : 0.6 + rand() * 0.6) * (0.9 + rand() * 0.3)
        pos.set(p.x, 0.07 * s, p.z)
        q.setFromEuler(new THREE.Euler(rand() * TAU, rand() * TAU, rand() * TAU))
        scl.set(s, s * 0.75, s)
        im.setMatrixAt(i++, m4.compose(pos, q, scl))
      }
    })
    im.frustumCulled = false
    root.add(im)
  }

  // crystal clusters in the corners of ice floors
  const crystals = spreadFaces(free, count('crystals'), 3)
  if (crystals.length) {
    const im = new THREE.InstancedMesh(kit.crystalGeo, kit.crystalMat, crystals.length)
    crystals.forEach((f, i) => {
      const p = spot(f, (rand() < 0.5 ? -1 : 1) * (T / 2 - 0.35), 0.3)
      pos.set(p.x, 0, p.z)
      q.setFromAxisAngle(up, rand() * TAU)
      const s = 0.9 + rand() * 0.6
      scl.set(s, s, s)
      im.setMatrixAt(i, m4.compose(pos, q, scl))
    })
    im.frustumCulled = false
    root.add(im)
  }

  return root
}
