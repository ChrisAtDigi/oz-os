import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { T, TAU, WH } from '../config'

/**
 * Wall dressing: iron torch sconces with looping cel-shaded flames, and on the lava
 * floors, molten streams trickling down the walls into small pools.
 * No real lights: each torch paints its own glow on the wall and floor, so phones stay smooth.
 */

type Palette = 'fire' | 'frost' | 'ghost'

const FLAME: Record<Palette, { tones: [string, string, string, string]; glow: number }> = {
  fire: { tones: ['#d8361a', '#ff7a1a', '#ffc93a', '#fff4c4'], glow: 0xff8a3a },
  frost: { tones: ['#1f6fd6', '#3fb4ff', '#a8e8ff', '#f2fdff'], glow: 0x5ac8ff },
  ghost: { tones: ['#169a3c', '#3fe06a', '#b4ff8a', '#f4ffe0'], glow: 0x5aff7a },
}
const FRAMES = 8
const FW = 64
const FH = 128
/** Flame sprites in each palette run on this many offsets, so neighbours never flicker in step. */
const PHASES = 3

const LAVA_W = 128
const LAVA_H = 256

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (g) draw(g)
  const tx = new THREE.CanvasTexture(c)
  tx.colorSpace = THREE.SRGBColorSpace
  return tx
}

/** One tongue of flame: a round base drawn up into a swaying tip. */
function tongue(g: CanvasRenderingContext2D, cx: number, base: number, r: number, h: number, sway: number) {
  const tipX = cx + sway
  const tipY = base - h
  g.beginPath()
  g.moveTo(cx - r, base - r)
  g.quadraticCurveTo(cx - r * 0.7 + sway * 0.35, base - h * 0.58, tipX, tipY)
  g.quadraticCurveTo(cx + r * 0.7 + sway * 0.35, base - h * 0.58, cx + r, base - r)
  g.arc(cx, base - r, r, 0, Math.PI)
  g.closePath()
  g.fill()
}

/** One looping frame of a torch flame: four flat tones, no ink, like the effect samples. */
function drawFlame(g: CanvasRenderingContext2D, f: number, tones: readonly string[], glow: number) {
  const ph = (f / FRAMES) * TAU
  const cx = FW / 2
  const base = FH - 14
  const glowCss = `#${glow.toString(16).padStart(6, '0')}`
  // tone 0 carries the halo and two side flicks
  g.save()
  g.shadowColor = glowCss
  g.shadowBlur = 14
  g.fillStyle = tones[0]
  tongue(g, cx, base, 23, 86 + Math.sin(ph) * 9, Math.sin(ph * 2) * 7)
  tongue(g, cx - 13, base - 8, 9, 50 + Math.sin(ph + 2) * 8, -7 + Math.sin(ph * 2 + 1) * 4)
  tongue(g, cx + 13, base - 8, 9, 46 + Math.sin(ph + 4) * 8, 7 + Math.sin(ph * 2 + 3) * 4)
  g.restore()
  g.fillStyle = tones[1]
  tongue(g, cx, base, 18, 66 + Math.sin(ph + 1) * 8, Math.sin(ph * 2 + 0.8) * 6)
  g.fillStyle = tones[2]
  tongue(g, cx, base + 1, 12.5, 46 + Math.sin(ph + 2.2) * 6, Math.sin(ph * 2 + 1.6) * 4)
  g.fillStyle = tones[3]
  tongue(g, cx, base + 1, 7, 26 + Math.sin(ph + 3) * 4, Math.sin(ph * 2 + 2.4) * 2)
  // two embers drift up and fade over the loop
  for (let e = 0; e < 2; e++) {
    const k = (f / FRAMES + e * 0.5) % 1
    g.globalAlpha = 1 - k
    g.fillStyle = tones[2]
    g.beginPath()
    g.arc(cx + Math.sin(ph + e * 3) * 10 + (e ? 6 : -6), base - 60 - k * 46, 2.4 - k * 1.2, 0, TAU)
    g.fill()
  }
  g.globalAlpha = 1
}

function flameAtlas(p: Palette) {
  const { tones, glow } = FLAME[p]
  const tx = canvas(FW * FRAMES, FH, (g) => {
    for (let f = 0; f < FRAMES; f++) {
      g.save()
      g.translate(f * FW, 0)
      g.beginPath()
      g.rect(1, 1, FW - 2, FH - 2)
      g.clip()
      drawFlame(g, f, tones, glow)
      g.restore()
    }
  })
  tx.repeat.set(1 / FRAMES, 1)
  return tx
}

/** The wall torches' looping fire, for anything else that burns (the Flaming Sword). `FLAME_FRAMES` frames across. */
export const torchFlameAtlas = () => flameAtlas('fire')
export const FLAME_FRAMES = FRAMES
export const TORCH_GLOW = FLAME.fire.glow

/** A soft round glow, tinted by its material. */
function glowTex() {
  return canvas(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(0.35, 'rgba(255,255,255,0.45)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 64, 64)
  })
}

/** Molten streams that tile top to bottom, so scrolling the texture makes them run. */
function lavaTex() {
  const tx = canvas(LAVA_W, LAVA_H, (g) => {
    const streams = [
      { x: 38, a: 6, k: 1, w: 20, b: 5, k2: 2, p: 0.3 },
      { x: 70, a: 8, k: 2, w: 26, b: 6, k2: 1, p: 1.9 },
      { x: 99, a: 5, k: 1, w: 15, b: 4, k2: 3, p: 4.1 },
    ]
    const layers: [string, number][] = [
      ['#5c1206', 1.25],
      ['#d23a12', 1],
      ['#ff8a1a', 0.62],
      ['#ffe27a', 0.24],
    ]
    for (const [col, s] of layers) {
      g.fillStyle = col
      for (const st of streams)
        for (let y = 0; y < LAVA_H; y++) {
          const v = (y / LAVA_H) * TAU
          const cx = st.x + Math.sin(v * st.k + st.p) * st.a
          const w = (st.w + Math.sin(v * st.k2 + st.p * 2) * st.b) * s
          g.fillRect(cx - w / 2, y, w, 1)
        }
    }
    // bright drops ride the streams and move with them
    g.fillStyle = '#fff3b0'
    for (const st of streams)
      for (let d = 0; d < 3; d++) {
        const y = ((d + st.p / 2) / 3) * LAVA_H
        const v = (y / LAVA_H) * TAU
        const cx = st.x + Math.sin(v * st.k + st.p) * st.a
        g.beginPath()
        g.ellipse(cx, y % LAVA_H, 3.4, 8, 0, 0, TAU)
        g.fill()
      }
  })
  tx.wrapS = THREE.ClampToEdgeWrapping
  tx.wrapT = THREE.RepeatWrapping
  return tx
}

/** The puddle a stream feeds: a lumpy molten blob with a dark crust rim. */
function poolTex() {
  return canvas(128, 128, (g) => {
    const blob = (r: number, col: string) => {
      g.fillStyle = col
      g.beginPath()
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * TAU
        const rr = r * (1 + Math.sin(a * 3 + 1) * 0.08 + Math.sin(a * 5) * 0.05)
        const x = 64 + Math.cos(a) * rr
        const y = 64 + Math.sin(a) * rr
        if (i) g.lineTo(x, y)
        else g.moveTo(x, y)
      }
      g.fill()
    }
    blob(60, '#4a0f05')
    blob(52, '#d23a12')
    blob(38, '#ff8a1a')
    blob(20, '#ffe27a')
    g.fillStyle = '#5c1206'
    for (const [x, y, r] of [
      [44, 50, 6],
      [82, 74, 5],
      [70, 40, 4],
    ])
      g.beginPath(), g.ellipse(x, y, r, r * 0.7, 0.4, 0, TAU), g.fill()
  })
}

/** An iron wall plate, a bracket and a cup, drawn on the wall face with +z pointing into the room. */
function sconceGeometry() {
  const plate = new THREE.BoxGeometry(0.17, 0.3, 0.04).translate(0, 0, 0.02)
  const arm = new THREE.BoxGeometry(0.05, 0.05, 0.22).rotateX(0.5).translate(0, -0.06, 0.1)
  const cup = new THREE.CylinderGeometry(0.1, 0.05, 0.12, 8, 1, true).translate(0, 0.04, 0.2)
  const rim = new THREE.TorusGeometry(0.1, 0.018, 6, 12).rotateX(Math.PI / 2).translate(0, 0.1, 0.2)
  const parts = [plate, arm, cup, rim]
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()))
  for (const p of parts) p.dispose()
  if (!g) throw new Error('sconce geometry did not merge')
  return g
}

/** Where a torch's flame sits, from the sconce origin on the wall. */
const FLAME_AT = new THREE.Vector3(0, 0.08, 0.2)
const TORCH_Y = 1.45

export function createDecorKit() {
  const palettes: Palette[] = ['fire', 'frost', 'ghost']
  const atlases = new Map<Palette, THREE.CanvasTexture>()
  const flameMats = new Map<Palette, THREE.SpriteMaterial[]>()
  const glowMats = new Map<Palette, THREE.MeshBasicMaterial>()
  const glow = glowTex()
  for (const p of palettes) {
    const atlas = flameAtlas(p)
    atlases.set(p, atlas)
    flameMats.set(
      p,
      Array.from({ length: PHASES }, (_, j) => {
        const map = j ? atlas.clone() : atlas
        map.offset.x = (j * 3) / FRAMES
        return new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })
      }),
    )
    glowMats.set(
      p,
      new THREE.MeshBasicMaterial({
        map: glow,
        color: FLAME[p].glow,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    )
  }
  const sconceGeo = sconceGeometry()
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b3538, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide })
  const wallGlowGeo = new THREE.PlaneGeometry(1.3, 1.3)
  const floorGlowGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)

  const lava = lavaTex()
  const lavaMat = new THREE.MeshBasicMaterial({ map: lava, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const lavaGlowMat = new THREE.MeshBasicMaterial({
    map: glow,
    color: 0xff5a1a,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  const pool = poolTex()
  const poolMat = new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const dripGeo = new THREE.PlaneGeometry(0.8, WH).translate(0, WH / 2, 0)
  const dripGlowGeo = new THREE.PlaneGeometry(1.5, WH).translate(0, WH / 2, 0)
  const poolGeo = new THREE.PlaneGeometry(1.1, 0.8).rotateX(-Math.PI / 2)

  let clock = 0

  return {
    palettes,
    flameMats,
    glowMats,
    sconceGeo,
    ironMat,
    wallGlowGeo,
    floorGlowGeo,
    lavaMat,
    lavaGlowMat,
    poolMat,
    dripGeo,
    dripGlowGeo,
    poolGeo,
    /** Step the flames and the lava. Reduced motion holds a still frame. */
    update(dt: number, reduced: boolean) {
      if (reduced) return
      clock += dt
      const frame = Math.floor(clock * 11)
      for (const mats of flameMats.values())
        mats.forEach((m, j) => {
          if (m.map) m.map.offset.x = ((frame + j * 3) % FRAMES) / FRAMES
        })
      const flick = 0.5 + Math.sin(clock * 9) * 0.04 + Math.sin(clock * 23) * 0.03
      for (const m of glowMats.values()) m.opacity = flick
      lava.offset.y = (lava.offset.y + dt * 0.18) % 1
      lavaGlowMat.opacity = 0.45 + Math.sin(clock * 2.2) * 0.08
    },
    dispose() {
      for (const mats of flameMats.values())
        for (const m of mats) {
          m.map?.dispose()
          m.dispose()
        }
      for (const m of glowMats.values()) m.dispose()
      for (const t of atlases.values()) t.dispose()
      for (const o of [glow, sconceGeo, ironMat, wallGlowGeo, floorGlowGeo, lava, lavaMat, lavaGlowMat, pool, poolMat, dripGeo, dripGlowGeo, poolGeo])
        o.dispose()
    },
  }
}

export type DecorKit = ReturnType<typeof createDecorKit>

type Cell = { tx: number; ty: number }
/** A wall face seen from a floor cell: the cell, and the step (dx, dz) towards the wall. */
export type Face = Cell & { dx: number; dz: number }

export interface DecorPlan {
  grid: number[][]
  n: number
  themeId: string
  /** Cells to keep bare: the start and the portal. */
  skip: Cell[]
  /** The portal door, for the two green torches on its pillars. */
  door: { x: number; z: number; yaw: number }
}

const STEPS: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]

function shuffled<X>(a: X[]): X[] {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

/** Every wall face a floor cell looks at. */
export function wallFaces(grid: number[][], n: number): Face[] {
  const out: Face[] = []
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (grid[y][x] !== 0) continue
      for (const [dx, dz] of STEPS) if (grid[y + dz]?.[x + dx] === 1) out.push({ tx: x, ty: y, dx, dz })
    }
  return out
}

/** Pick up to `count` faces at least `gap` cells from each other and from anything in `taken`. */
export function spreadFaces(faces: Face[], count: number, gap: number, taken: Cell[] = []): Face[] {
  const pick: Face[] = []
  const far = (c: Cell) => [...taken, ...pick].every((o) => Math.max(Math.abs(o.tx - c.tx), Math.abs(o.ty - c.ty)) >= gap)
  for (const f of shuffled(faces)) {
    if (pick.length >= count) break
    if (far(f)) pick.push(f)
  }
  return pick
}

/** Place a thing on a wall face: on the wall plane, turned to face the floor cell. */
function onFace(o: THREE.Object3D, f: Face, out: number, y: number) {
  o.position.set(f.tx * T + f.dx * (T / 2 - out), y, f.ty * T + f.dz * (T / 2 - out))
  o.rotation.y = Math.atan2(-f.dx, -f.dz)
}

/** Build one level's torches and lava drips. Shared kit resources stay with the kit. */
export function buildDecor(kit: DecorKit, plan: DecorPlan): THREE.Group {
  const root = new THREE.Group()
  root.name = 'decor'
  const { grid, n, themeId, skip, door } = plan
  const faces = wallFaces(grid, n).filter((f) => !skip.some((s) => s.tx === f.tx && s.ty === f.ty))
  const floorCount = grid.reduce((a, row) => a + row.filter((v) => v === 0).length, 0)
  const palette: Palette = themeId === 'ice' ? 'frost' : 'fire'

  const torches = spreadFaces(faces, Math.max(3, Math.round(floorCount / 12)), 4, skip)
  const lavaOn = themeId === 'lava'
  const drips = lavaOn ? spreadFaces(faces, Math.max(3, Math.round(floorCount / 10)), 3, [...skip, ...torches]) : []

  const sconces = new THREE.InstancedMesh(kit.sconceGeo, kit.ironMat, torches.length + 2)
  sconces.frustumCulled = false
  root.add(sconces)
  let si = 0

  const addTorch = (place: (o: THREE.Object3D) => void, p: Palette, k: number, floorGlow: boolean) => {
    const holder = new THREE.Group()
    place(holder)
    holder.updateMatrix()
    sconces.setMatrixAt(si++, holder.matrix)
    const mats = kit.flameMats.get(p)!
    const flame = new THREE.Sprite(mats[k % mats.length])
    flame.center.set(0.5, 0.1)
    flame.scale.set(0.42, 0.84, 1)
    flame.position.copy(FLAME_AT)
    flame.renderOrder = 3
    const wallGlow = new THREE.Mesh(kit.wallGlowGeo, kit.glowMats.get(p)!)
    wallGlow.position.set(0, FLAME_AT.y + 0.12, 0.012)
    holder.add(flame, wallGlow)
    if (floorGlow) {
      const fg = new THREE.Mesh(kit.floorGlowGeo, kit.glowMats.get(p)!)
      fg.position.set(0, 0.012 - holder.position.y, 0.75)
      holder.add(fg)
    }
    root.add(holder)
  }

  torches.forEach((f, k) => addTorch((o) => onFace(o, f, 0, TORCH_Y), palette, k, true))

  // two green torches on the portal door's pillars, facing the corridor like the door does
  const pillar = 0.9
  for (const side of [-1, 1])
    addTorch(
      (o) => {
        const sx = Math.cos(door.yaw) * side * pillar
        const sz = -Math.sin(door.yaw) * side * pillar
        o.position.set(door.x + sx + Math.sin(door.yaw) * 0.3, 0.78, door.z + sz + Math.cos(door.yaw) * 0.3)
        o.rotation.y = door.yaw
      },
      'ghost',
      side + 1,
      false,
    )
  sconces.count = si
  sconces.instanceMatrix.needsUpdate = true

  for (const f of drips) {
    const g = new THREE.Group()
    onFace(g, f, 0, 0)
    const glow = new THREE.Mesh(kit.dripGlowGeo, kit.lavaGlowMat)
    glow.position.z = 0.01
    const drip = new THREE.Mesh(kit.dripGeo, kit.lavaMat)
    drip.position.z = 0.02
    drip.scale.x = 0.8 + Math.random() * 0.5
    const pool = new THREE.Mesh(kit.poolGeo, kit.poolMat)
    pool.position.set((Math.random() - 0.5) * 0.15, 0.014, 0.34)
    pool.rotation.y = (Math.random() - 0.5) * 0.4
    g.add(glow, drip, pool)
    root.add(g)
  }
  // the faces used here stay bare of other dressing
  root.userData.busy = new Set([...torches, ...drips].map((f) => `${f.tx},${f.ty},${f.dx},${f.dz}`))
  return root
}
