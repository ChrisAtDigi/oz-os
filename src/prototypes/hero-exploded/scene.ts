import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/** The tunable numbers the scene needs. They live in CONFIG in ExplodedView.tsx. */
export interface RigConfig {
  layerGap: number
  tiltX: number
  tiltY: number
  spin: number
  fov: number
  maxPixelRatio: number
  wideShift: number
  narrowDrop: number
}

export interface Anchor {
  x: number
  y: number
}

export interface Rig {
  /** Fit the renderer and camera to the hero, in CSS pixels. */
  resize(width: number, height: number, narrow: boolean): void
  /**
   * Draw one frame. `explode` is 0 (assembled) to 1 (fully apart); `turn` is
   * 0 to 1 and rotates the phone a little. Updates `anchors`.
   */
  render(explode: number, turn: number): void
  /** Where each layer's label attaches, in CSS pixels from the hero's top left. */
  readonly anchors: Anchor[]
  dispose(): void
}

// Phone body, in scene units. Everything else is sized against these.
const BODY_W = 0.72
const BODY_H = 1.5
const LAYER_COUNT = 6

/** Where each layer sits along the depth axis when the phone is assembled. */
const REST_Z = [0.04, 0.024, 0, -0.008, -0.03, -0.052]

/** Label attachment for each layer: y in the layer's own space (top edge, bottom edge, alternating). */
const ANCHOR_Y = [0.74, -0.73, 0.75, -0.59, 0.71, -0.74]

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Trace a rounded rectangle centred on the origin. */
function roundedRect<T extends THREE.Path>(path: T, w: number, h: number, r: number): T {
  const x = -w / 2
  const y = -h / 2
  const rr = Math.min(r, w / 2, h / 2)
  path.moveTo(x + rr, y)
  path.lineTo(x + w - rr, y)
  path.absarc(x + w - rr, y + rr, rr, -Math.PI / 2, 0, false)
  path.lineTo(x + w, y + h - rr)
  path.absarc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2, false)
  path.lineTo(x + rr, y + h)
  path.absarc(x + rr, y + h - rr, rr, Math.PI / 2, Math.PI, false)
  path.lineTo(x, y + rr)
  path.absarc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5, false)
  return path
}

/** A rounded slab with softly bevelled edges, centred on the origin. */
function slab(w: number, h: number, r: number, depth: number, bevel: number, hole?: THREE.Path): THREE.ExtrudeGeometry {
  const shape = roundedRect(new THREE.Shape(), w - bevel * 2, h - bevel * 2, Math.max(0.001, r - bevel))
  if (hole) shape.holes.push(hole)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.0005, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 14,
  })
  geometry.center()
  return geometry
}

/** A flat rounded rectangle facing +z whose UVs run 0–1 across it. */
function face(w: number, h: number, r: number): THREE.ShapeGeometry {
  const geometry = new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), w, h, r), 14)
  const pos = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5)
  }
  uv.needsUpdate = true
  return geometry
}

function fillRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
  ctx.fill()
}

function canvasTexture(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture | null {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  paint(ctx, w, h)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** The lit screen: a warm-to-violet wallpaper with a few soft interface shapes. */
function paintScreen(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const base = ctx.createLinearGradient(0, 0, w * 0.6, h)
  base.addColorStop(0, '#ffb057')
  base.addColorStop(0.32, '#ff4f7b')
  base.addColorStop(0.66, '#7a3cff')
  base.addColorStop(1, '#101b5c')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)

  const blob = (cx: number, cy: number, r: number, colour: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, colour)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  ctx.globalCompositeOperation = 'screen'
  blob(w * 0.82, h * 0.2, w * 0.7, 'rgba(255, 226, 150, 0.75)')
  blob(w * 0.1, h * 0.58, w * 0.75, 'rgba(255, 70, 160, 0.55)')
  blob(w * 0.75, h * 0.88, w * 0.8, 'rgba(60, 150, 255, 0.6)')
  ctx.globalCompositeOperation = 'source-over'

  // Interface suggestion: a status pill, two cards, a row of round buttons.
  ctx.fillStyle = 'rgba(8, 8, 16, 0.85)'
  fillRoundRect(ctx, w * 0.36, h * 0.028, w * 0.28, h * 0.03, h * 0.015)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'
  fillRoundRect(ctx, w * 0.09, h * 0.13, w * 0.82, h * 0.17, w * 0.07)
  fillRoundRect(ctx, w * 0.09, h * 0.325, w * 0.39, h * 0.12, w * 0.07)
  fillRoundRect(ctx, w * 0.52, h * 0.325, w * 0.39, h * 0.12, w * 0.07)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  fillRoundRect(ctx, w * 0.15, h * 0.165, w * 0.36, h * 0.03, h * 0.015)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
  fillRoundRect(ctx, w * 0.15, h * 0.215, w * 0.56, h * 0.016, h * 0.008)
  fillRoundRect(ctx, w * 0.15, h * 0.245, w * 0.44, h * 0.016, h * 0.008)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)'
  fillRoundRect(ctx, w * 0.07, h * 0.86, w * 0.86, h * 0.1, w * 0.09)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.arc(w * (0.2 + i * 0.2), h * 0.91, w * 0.055, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** The printed wrap on the battery cell. */
function paintBatteryLabel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#2a2e36'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#f0a63a'
  ctx.fillRect(0, 0, w, h * 0.045)
  ctx.fillStyle = '#e9e6df'
  ctx.textBaseline = 'top'
  ctx.font = `600 ${Math.round(h * 0.06)}px system-ui, sans-serif`
  ctx.fillText('Li-ion polymer cell', w * 0.08, h * 0.1)
  ctx.font = `700 ${Math.round(h * 0.1)}px system-ui, sans-serif`
  ctx.fillText('4 820 mAh', w * 0.08, h * 0.19)
  ctx.fillStyle = 'rgba(233, 230, 223, 0.7)'
  ctx.font = `500 ${Math.round(h * 0.05)}px system-ui, sans-serif`
  ctx.fillText('3.87 V   18.6 Wh', w * 0.08, h * 0.32)
  // Fine print, drawn as bars.
  ctx.fillStyle = 'rgba(233, 230, 223, 0.28)'
  const widths = [0.84, 0.78, 0.82, 0.6, 0.8, 0.72, 0.44]
  widths.forEach((frac, i) => ctx.fillRect(w * 0.08, h * (0.46 + i * 0.04), w * frac, h * 0.012))
  // Handling symbols, as plain outlined boxes.
  ctx.strokeStyle = 'rgba(233, 230, 223, 0.6)'
  ctx.lineWidth = Math.max(2, w * 0.008)
  for (let i = 0; i < 4; i++) {
    const s = w * 0.13
    const x = w * 0.08 + i * (s + w * 0.05)
    ctx.strokeRect(x, h * 0.8, s, s)
    ctx.beginPath()
    if (i % 2 === 0) {
      ctx.moveTo(x + s * 0.2, h * 0.8 + s * 0.8)
      ctx.lineTo(x + s * 0.8, h * 0.8 + s * 0.2)
    } else {
      ctx.arc(x + s / 2, h * 0.8 + s / 2, s * 0.26, 0, Math.PI * 2)
    }
    ctx.stroke()
  }
}

/** Circuit-board solder mask with copper traces and gold pads. */
function paintBoard(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = mulberry32(51)
  ctx.fillStyle = '#0c3a2a'
  ctx.fillRect(0, 0, w, h)
  const sheen = ctx.createLinearGradient(0, 0, w, h)
  sheen.addColorStop(0, 'rgba(60, 190, 130, 0.16)')
  sheen.addColorStop(1, 'rgba(0, 20, 12, 0.3)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, w, h)

  const grid = w / 32
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let i = 0; i < 130; i++) {
    let x = Math.round(rand() * 32) * grid
    let y = Math.round(rand() * 64) * grid
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(62, 170, 118, 0.75)' : 'rgba(34, 120, 84, 0.9)'
    ctx.lineWidth = rand() > 0.8 ? 4 : 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    const segments = 2 + Math.floor(rand() * 3)
    for (let s = 0; s < segments; s++) {
      const len = (1 + Math.floor(rand() * 6)) * grid * (rand() > 0.5 ? 1 : -1)
      if (s % 2 === 0) y += len
      else x += len
      ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.fillStyle = '#d2ac55'
    ctx.beginPath()
    ctx.arc(x, y, 3.5, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Build the phone, lights and renderer inside `container`. Throws if WebGL is unavailable. */
export function createRig(container: HTMLElement, cfg: RigConfig): Rig {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  const textures: THREE.Texture[] = []
  let envTarget: THREE.WebGLRenderTarget | null = null
  const scene = new THREE.Scene()

  const disposeAll = () => {
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        geometries.add(object.geometry as THREE.BufferGeometry)
        const material = object.material as THREE.Material | THREE.Material[]
        if (Array.isArray(material)) material.forEach((m) => materials.add(m))
        else materials.add(material)
      }
    })
    geometries.forEach((g) => g.dispose())
    materials.forEach((m) => m.dispose())
    textures.forEach((t) => t.dispose())
    scene.environment = null
    envTarget?.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  try {
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    canvas.style.display = 'block'
    container.appendChild(canvas)

    // Reflections come from a small procedural studio room; no image files.
    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    envTarget = pmrem.fromScene(room, 0.04)
    room.dispose()
    pmrem.dispose()
    scene.environment = envTarget.texture
    scene.environmentIntensity = 0.85

    // Warm key from upper left, cool rim from behind right.
    const key = new THREE.DirectionalLight(0xfff0dc, 2.4)
    key.position.set(-3, 4, 5)
    const rim = new THREE.DirectionalLight(0x86b4ff, 1.8)
    rim.position.set(4, 2, -3)
    const under = new THREE.DirectionalLight(0xff8fb0, 0.5)
    under.position.set(1, -4, 2)
    scene.add(key, rim, under)

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    const track = (texture: THREE.CanvasTexture | null): THREE.CanvasTexture | null => {
      if (texture) {
        texture.anisotropy = maxAniso
        textures.push(texture)
      }
      return texture
    }
    const screenTex = track(canvasTexture(384, 800, paintScreen))
    const labelTex = track(canvasTexture(320, 480, paintBatteryLabel))
    const boardTex = track(canvasTexture(512, 1024, paintBoard))

    const phone = new THREE.Group()
    scene.add(phone)
    const layers: THREE.Group[] = []
    for (let i = 0; i < LAYER_COUNT; i++) {
      const group = new THREE.Group()
      layers.push(group)
      phone.add(group)
    }
    const add = (layer: number, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geometry, material)
      m.position.set(x, y, z)
      layers[layer].add(m)
      return m
    }

    // 0. Sapphire glass: a thin, clear, very glossy sheet.
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xd6ebff,
      metalness: 0,
      roughness: 0.03,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.3,
      envMapIntensity: 2.6,
      depthWrite: false,
    })
    add(0, slab(0.7, 1.48, 0.1, 0.012, 0.004), glass)

    // 1. OLED display: a black panel whose face glows with the wallpaper.
    const panel = new THREE.MeshStandardMaterial({ color: 0x050608, metalness: 0.2, roughness: 0.35 })
    add(1, slab(0.68, 1.46, 0.09, 0.02, 0.003), panel)
    const lit = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: screenTex ? 0xffffff : 0xff4f7b,
      emissiveMap: screenTex,
      emissiveIntensity: 1.15,
      metalness: 0,
      roughness: 0.22,
    })
    add(1, face(0.655, 1.435, 0.08), lit, 0, 0, 0.0106)

    // 2. Titanium frame: a hollow brushed-metal ring with three side buttons.
    const titanium = new THREE.MeshStandardMaterial({ color: 0xb1aca2, metalness: 1, roughness: 0.3 })
    const opening = roundedRect(new THREE.Path(), BODY_W - 0.062, BODY_H - 0.062, 0.086)
    add(2, slab(BODY_W, BODY_H, 0.116, 0.085, 0.006, opening), titanium)
    const button = (h: number) => new THREE.BoxGeometry(0.012, h, 0.03)
    add(2, button(0.17), titanium, BODY_W / 2 + 0.003, 0.2, 0)
    add(2, button(0.1), titanium, -BODY_W / 2 - 0.003, 0.33, 0)
    add(2, button(0.1), titanium, -BODY_W / 2 - 0.003, 0.2, 0)

    // 3. Battery: a dark cell with its printed wrap and a copper flex connector.
    const cell = new THREE.MeshStandardMaterial({ color: 0x16181d, metalness: 0.35, roughness: 0.5 })
    add(3, slab(0.5, 0.98, 0.035, 0.04, 0.005), cell, 0, -0.1, 0)
    const wrap = new THREE.MeshStandardMaterial({
      color: labelTex ? 0xffffff : 0x2a2e36,
      map: labelTex,
      metalness: 0,
      roughness: 0.8,
    })
    add(3, face(0.4, 0.6, 0.02), wrap, 0, -0.1, 0.0206)
    const copper = new THREE.MeshStandardMaterial({ color: 0xc27a3e, metalness: 0.9, roughness: 0.4 })
    add(3, new THREE.BoxGeometry(0.14, 0.07, 0.008), copper, 0.1, 0.42, 0)

    // 4. Logic board: green board, a shielded processor, memory, cameras, connectors.
    const boardZ = 0.007
    const mask = new THREE.MeshStandardMaterial({ color: 0x0c3a2a, metalness: 0.1, roughness: 0.55 })
    add(4, slab(0.64, 1.42, 0.07, 0.014, 0.002), mask)
    const traces = new THREE.MeshStandardMaterial({
      color: boardTex ? 0xffffff : 0x0f4632,
      map: boardTex,
      metalness: 0.25,
      roughness: 0.5,
    })
    add(4, face(0.62, 1.4, 0.06), traces, 0, 0, boardZ + 0.0004)
    const chip = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.3, roughness: 0.45 })
    const shield = new THREE.MeshStandardMaterial({ color: 0xaab0b8, metalness: 1, roughness: 0.34 })
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25a, metalness: 1, roughness: 0.3 })
    const lens = new THREE.MeshPhysicalMaterial({
      color: 0x0a1430,
      metalness: 0.4,
      roughness: 0.08,
      clearcoat: 1,
      envMapIntensity: 2,
    })
    const part = (material: THREE.Material, x: number, y: number, w: number, h: number, d: number) =>
      add(4, new THREE.BoxGeometry(w, h, d), material, x, y, boardZ + d / 2)
    part(shield, 0.13, 0.44, 0.26, 0.34, 0.02)
    part(chip, -0.16, 0.13, 0.17, 0.17, 0.014)
    part(chip, 0.06, 0.15, 0.11, 0.15, 0.012)
    part(chip, 0.21, 0.19, 0.06, 0.06, 0.01)
    part(chip, 0.21, 0.1, 0.06, 0.06, 0.01)
    part(gold, 0.0, -0.02, 0.15, 0.035, 0.012)
    part(gold, -0.2, -0.02, 0.07, 0.035, 0.012)
    part(shield, 0, -0.56, 0.34, 0.13, 0.022)
    part(chip, 0, -0.665, 0.13, 0.05, 0.02)
    for (let i = 0; i < 6; i++) part(gold, -0.24 + i * 0.03, 0.27, 0.014, 0.024, 0.008)
    const barrel = (r: number, d: number) => {
      const g = new THREE.CylinderGeometry(r, r, d, 36)
      g.rotateX(Math.PI / 2)
      return g
    }
    add(4, barrel(0.075, 0.03), shield, -0.17, 0.54, boardZ + 0.015)
    add(4, barrel(0.052, 0.032), lens, -0.17, 0.54, boardZ + 0.016)
    add(4, barrel(0.058, 0.03), shield, -0.17, 0.37, boardZ + 0.015)
    add(4, barrel(0.038, 0.032), lens, -0.17, 0.37, boardZ + 0.016)

    // 5. Ceramic back: matte off-white shell with a raised camera island.
    const ceramic = new THREE.MeshPhysicalMaterial({
      color: 0xece7df,
      metalness: 0,
      roughness: 0.72,
      sheen: 0.4,
      sheenRoughness: 0.6,
      sheenColor: 0xfff6ea,
    })
    add(5, slab(0.7, 1.48, 0.1, 0.03, 0.006), ceramic)
    add(5, slab(0.26, 0.4, 0.09, 0.03, 0.008), ceramic, -0.17, 0.455, -0.02)
    const port = new THREE.MeshStandardMaterial({ color: 0x08090c, metalness: 0.3, roughness: 0.3 })
    for (const [y, r] of [
      [0.54, 0.07],
      [0.37, 0.054],
    ] as const) {
      add(5, barrel(r, 0.004), port, -0.17, y, 0.0155)
      add(5, barrel(r + 0.012, 0.012), titanium, -0.17, y, -0.036)
      add(5, barrel(r, 0.014), lens, -0.17, y, -0.037)
    }

    const camera = new THREE.PerspectiveCamera(cfg.fov, 1, 0.1, 100)
    const anchors: Anchor[] = Array.from({ length: LAYER_COUNT }, () => ({ x: 0, y: 0 }))
    const scratch = new THREE.Vector3()
    const centre = (LAYER_COUNT - 1) / 2
    let cssWidth = 1
    let cssHeight = 1

    // Space the fully exploded phone needs, so the camera can stand back far enough.
    const spread = (LAYER_COUNT - 1) * cfg.layerGap
    const yawMax = Math.abs(cfg.tiltY) + Math.abs(cfg.spin) / 2
    const fitW = (spread * Math.sin(yawMax) + BODY_W * Math.cos(yawMax)) * 1.12 + 0.4
    const fitH = (BODY_H + spread * Math.cos(yawMax) * Math.sin(Math.abs(cfg.tiltX))) * 1.08

    return {
      anchors,
      resize(width, height, narrow) {
        cssWidth = Math.max(1, width)
        cssHeight = Math.max(1, height)
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio))
        renderer.setSize(cssWidth, cssHeight, true)
        const aspect = cssWidth / cssHeight
        const t = Math.tan(THREE.MathUtils.degToRad(cfg.fov) / 2)
        // Share of the hero the phone may fill; the rest is headline and labels.
        const shareW = narrow ? 0.9 : 0.58
        const shareH = narrow ? 0.46 : 0.6
        const distance = Math.max(fitH / (2 * t * shareH), fitW / (2 * t * aspect * shareW))
        camera.aspect = aspect
        camera.position.set(0, 0, distance)
        camera.lookAt(0, 0, 0)
        // Slide the picture without changing the viewpoint: right on wide heroes, down on narrow ones.
        const shiftX = narrow ? 0 : cfg.wideShift * cssWidth
        const shiftY = narrow ? cfg.narrowDrop * cssHeight : 0
        camera.setViewOffset(cssWidth, cssHeight, -shiftX, -shiftY, cssWidth, cssHeight)
        camera.updateProjectionMatrix()
      },
      render(explode, turn) {
        for (let i = 0; i < LAYER_COUNT; i++) {
          layers[i].position.z = REST_Z[i] + (centre - i) * cfg.layerGap * explode
        }
        phone.rotation.set(cfg.tiltX, cfg.tiltY + cfg.spin * (turn - 0.5), 0)
        renderer.render(scene, camera)
        for (let i = 0; i < LAYER_COUNT; i++) {
          scratch.set(0, ANCHOR_Y[i], 0)
          layers[i].localToWorld(scratch).project(camera)
          anchors[i].x = (scratch.x * 0.5 + 0.5) * cssWidth
          anchors[i].y = (-scratch.y * 0.5 + 0.5) * cssHeight
        }
      },
      dispose: disposeAll,
    }
  } catch (error) {
    disposeAll()
    throw error
  }
}
