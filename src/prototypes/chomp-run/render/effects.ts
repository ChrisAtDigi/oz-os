import * as THREE from 'three'
import { DOOR } from './doorway'

/**
 * Hand-drawn 2D effects laid over the 3D maze: flat cards that face the camera
 * and play a few drawings in sequence, a dozen a second, like traditional
 * effects animation over a 3D film. Every drawing is made here in code when
 * the game opens, so there are no image files.
 *
 *  - boom: a fireball hit. A white flash, an orange blast, then smoke.
 *  - poof: a mob munched. A puff of cloud with stars flying out.
 *  - zap: lightning. Crackling bolts from a point, for a shield or shell hit.
 *  - sparkle: a power-up picked up. A ring and stars, tinted the power-up's colour.
 *  - portal: the stairwell doorway. A swirling green gateway filling the stone arch, looping for the whole level.
 */
export type EffectKind = 'boom' | 'poof' | 'zap' | 'sparkle'

const FPS = 12
const INK = '#1a1424'

interface Spec {
  px: number
  /** World size of the card. */
  size: number
  frames: number
  draw: (g: CanvasRenderingContext2D, f: number, n: number) => void
}

/** A fixed random sequence so each drawing is the same every time. */
function wobble(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

type Puff = { x: number; y: number; r: number }

/** A cartoon cloud: circles with an ink outline, a shade tone and a lit tone up and to the left. Fractions of the canvas. */
function cloud(g: CanvasRenderingContext2D, puffs: Puff[], light: string, shade: string, line = 0.035) {
  const w = g.canvas.width
  const pass = (fill: string, grow: number, dx: number, dy: number, k: number) => {
    g.fillStyle = fill
    g.beginPath()
    for (const p of puffs) {
      const r = Math.max(0, p.r * k + grow) * w
      const cx = (p.x + dx * p.r) * w
      const cy = (p.y + dy * p.r) * w
      g.moveTo(cx + r, cy)
      g.arc(cx, cy, r, 0, Math.PI * 2)
    }
    g.fill()
  }
  pass(INK, line, 0, 0, 1)
  pass(shade, 0, 0, 0, 1)
  pass(light, 0, -0.16, -0.2, 0.74)
}

/** A spiky star burst with an ink outline. */
function burst(g: CanvasRenderingContext2D, cx: number, cy: number, points: number, inner: number, outer: number, fill: string, seed: number, line = 0.03) {
  const w = g.canvas.width
  const r = wobble(seed)
  const path = () => {
    g.beginPath()
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2
      const rad = (i % 2 ? inner : outer * (0.8 + r() * 0.35)) * w
      const x = cx * w + Math.cos(a) * rad
      const y = cy * w + Math.sin(a) * rad
      if (i) g.lineTo(x, y)
      else g.moveTo(x, y)
    }
    g.closePath()
  }
  g.lineJoin = 'round'
  path()
  g.lineWidth = line * w * 2
  g.strokeStyle = INK
  g.stroke()
  path()
  g.fillStyle = fill
  g.fill()
}

/** A small four-point twinkle. */
function twinkle(g: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string, ink = true) {
  const w = g.canvas.width
  const path = () => {
    g.beginPath()
    g.moveTo(x * w, (y - s) * w)
    g.quadraticCurveTo(x * w, y * w, (x + s) * w, y * w)
    g.quadraticCurveTo(x * w, y * w, x * w, (y + s) * w)
    g.quadraticCurveTo(x * w, y * w, (x - s) * w, y * w)
    g.quadraticCurveTo(x * w, y * w, x * w, (y - s) * w)
    g.closePath()
  }
  if (ink) {
    path()
    g.lineWidth = w * 0.022
    g.strokeStyle = INK
    g.stroke()
  }
  path()
  g.fillStyle = fill
  g.fill()
}

/** A jagged bolt from (x0,y0) to (x1,y1), drawn as ink, glow and a white core. */
function bolt(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, seed: number, width: number, glow: string) {
  const w = g.canvas.width
  const r = wobble(seed)
  const pts: [number, number][] = [[x0, y0]]
  const steps = 6
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    const nx = -(y1 - y0)
    const ny = x1 - x0
    const off = (r() - 0.5) * 0.35
    pts.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off])
  }
  pts.push([x1, y1])
  const stroke = (col: string, lw: number) => {
    g.strokeStyle = col
    g.lineWidth = lw * w
    g.lineJoin = 'miter'
    g.lineCap = 'round'
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * w) : g.moveTo(x * w, y * w)))
    g.stroke()
  }
  stroke(INK, width + 0.03)
  stroke(glow, width + 0.012)
  stroke('#ffffff', width * 0.45)
}

const SPECS: Record<EffectKind, Spec> = {
  boom: {
    px: 256,
    size: 2.6,
    frames: 10,
    draw: (g, f) => {
      if (f === 0) {
        burst(g, 0.5, 0.5, 10, 0.1, 0.32, '#fffbe0', 3)
        return
      }
      if (f === 1) {
        burst(g, 0.5, 0.5, 12, 0.16, 0.44, '#ffe14a', 5)
        burst(g, 0.5, 0.5, 8, 0.08, 0.2, '#ffffff', 7, 0.015)
        return
      }
      const r = wobble(40 + f)
      const k = (f - 2) / 7 // 0..1 over the rest of the effect
      const puffs: Puff[] = []
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + r() * 0.4
        const d = 0.12 + k * 0.18
        puffs.push({ x: 0.5 + Math.cos(a) * d, y: 0.52 + Math.sin(a) * d - k * 0.12, r: (0.2 - k * 0.12) * (0.8 + r() * 0.4) })
      }
      puffs.push({ x: 0.5, y: 0.5 - k * 0.12, r: 0.24 - k * 0.15 })
      // flame tongues behind the blast while it's hot
      if (f < 5) burst(g, 0.5, 0.5, 9, 0.24, 0.47 - (f - 2) * 0.04, f < 4 ? '#ff5a1a' : '#d8401a', 11 + f)
      if (f < 5) cloud(g, puffs, '#ffd23a', '#ff7a1a')
      else if (f < 7) cloud(g, puffs, '#c9b8b0', '#7a6660')
      else cloud(g, puffs, '#8f8796', '#5a5260', 0.025)
      // flying debris specks for the first beats
      if (f < 6)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3
          const d = 0.24 + k * 0.32
          g.fillStyle = INK
          g.fillRect((0.5 + Math.cos(a) * d) * 256 - 5, (0.5 + Math.sin(a) * d) * 256 - 5, 10, 10)
          g.fillStyle = '#ffb02a'
          g.fillRect((0.5 + Math.cos(a) * d) * 256 - 3, (0.5 + Math.sin(a) * d) * 256 - 3, 6, 6)
        }
    },
  },
  poof: {
    px: 256,
    size: 2,
    frames: 8,
    draw: (g, f) => {
      const k = f / 7
      const r = wobble(70 + f)
      const puffs: Puff[] = []
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const d = 0.06 + k * 0.24
        puffs.push({ x: 0.5 + Math.cos(a) * d, y: 0.55 + Math.sin(a) * d * 0.7 - k * 0.06, r: (0.13 - k * 0.085) * (0.85 + r() * 0.3) })
      }
      if (f < 2) puffs.push({ x: 0.5, y: 0.55, r: 0.16 })
      cloud(g, puffs, '#ffffff', '#c6bdd8')
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2
        const d = 0.18 + k * 0.28
        const s = 0.07 * (1 - k * 0.7)
        if (s > 0.01) twinkle(g, 0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, s, '#ffd23a')
      }
    },
  },
  zap: {
    px: 256,
    size: 2.2,
    frames: 7,
    draw: (g, f) => {
      const n = f < 2 ? 6 : f < 5 ? 5 : 3
      const reach = f < 2 ? 0.42 : 0.46 - (f - 2) * 0.03
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + f * 0.9
        bolt(g, 0.5, 0.5, 0.5 + Math.cos(a) * reach, 0.5 + Math.sin(a) * reach, 100 + f * 13 + i, f < 4 ? 0.03 : 0.02, '#5fe3ff')
      }
      if (f < 4) {
        g.fillStyle = INK
        g.beginPath()
        g.arc(128, 128, 30 - f * 4, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#d8fbff'
        g.beginPath()
        g.arc(128, 128, 24 - f * 4, 0, Math.PI * 2)
        g.fill()
      }
    },
  },
  sparkle: {
    // drawn pale so the card's colour tints it to the power-up's own
    px: 256,
    size: 2,
    frames: 9,
    draw: (g, f) => {
      const k = f / 8
      const ring = 0.12 + k * 0.3
      g.lineWidth = (0.07 - k * 0.055) * 256
      if (g.lineWidth > 1) {
        g.strokeStyle = INK
        g.beginPath()
        g.arc(128, 128, ring * 256, 0, Math.PI * 2)
        g.stroke()
        g.lineWidth *= 0.55
        g.strokeStyle = '#ffffff'
        g.stroke()
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 - Math.PI / 2 + k * 0.6
        const d = 0.1 + k * 0.34
        const s = 0.13 * (1 - k * 0.75)
        if (s > 0.015) twinkle(g, 0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, s, i % 2 ? '#ffffff' : '#e8e8e8')
      }
      if (f < 3) twinkle(g, 0.5, 0.5, 0.28 - f * 0.07, '#ffffff')
    },
  },
}

const PORTAL_FRAMES = 8
const PORTAL_ARMS = 4
/** The portal card: as wide as the doorway's opening, from the threshold to the top of the arch. */
const PORTAL_W = DOOR.halfWidth * 2 + 0.06
const PORTAL_BASE = 0.16
const PORTAL_H = DOOR.top + 0.03 - PORTAL_BASE

/** The arch-shaped opening of the doorway, in canvas pixels. */
function archPath(g: CanvasRenderingContext2D, inset: number) {
  const w = g.canvas.width
  const h = g.canvas.height
  const r = w / 2 - inset
  g.beginPath()
  g.moveTo(inset, h)
  g.lineTo(inset, w / 2)
  g.arc(w / 2, w / 2, r, Math.PI, 0)
  g.lineTo(w - inset, h)
  g.closePath()
}

/** One frame of the doorway's portal: a deep green swirl turning inward, glowing at the eye, with motes. */
function drawPortal(g: CanvasRenderingContext2D, f: number) {
  const w = g.canvas.width
  const h = g.canvas.height
  const cx = w / 2
  const cy = h * 0.5
  g.save()
  archPath(g, 0)
  g.clip()
  const bg = g.createRadialGradient(cx, cy, 0, cx, cy, h * 0.62)
  bg.addColorStop(0, '#e6fff4')
  bg.addColorStop(0.16, '#57f0b4')
  bg.addColorStop(0.45, '#0f7a5e')
  bg.addColorStop(1, '#042019')
  g.fillStyle = bg
  g.fillRect(0, 0, w, h)
  // spiral arms, alternately green and cyan; a quarter turn per loop so the frames join up
  const turn = (f / PORTAL_FRAMES) * ((Math.PI * 2) / PORTAL_ARMS)
  const reach = h * 0.62
  for (let arm = 0; arm < PORTAL_ARMS; arm++) {
    const base = (arm / PORTAL_ARMS) * Math.PI * 2 + turn
    const path = () => {
      g.beginPath()
      for (let i = 0; i <= 32; i++) {
        const t = i / 32
        const a = base + t * Math.PI * 1.8
        const rr = reach * (1 - t) ** 1.25
        const x = cx + Math.cos(a) * rr
        const y = cy + Math.sin(a) * rr
        if (i) g.lineTo(x, y)
        else g.moveTo(x, y)
      }
    }
    g.lineCap = 'round'
    g.lineJoin = 'round'
    path()
    g.lineWidth = w * 0.13
    g.strokeStyle = 'rgba(4,32,25,0.55)'
    g.stroke()
    path()
    g.lineWidth = w * 0.075
    g.strokeStyle = arm % 2 ? '#38e6ff' : '#2fe08a'
    g.stroke()
    path()
    g.lineWidth = w * 0.026
    g.strokeStyle = '#dcfff0'
    g.stroke()
  }
  // the bright eye
  const eye = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.16)
  eye.addColorStop(0, 'rgba(255,255,255,1)')
  eye.addColorStop(0.5, 'rgba(220,255,240,0.8)')
  eye.addColorStop(1, 'rgba(120,255,200,0)')
  g.fillStyle = eye
  g.beginPath()
  g.arc(cx, cy, w * 0.16, 0, Math.PI * 2)
  g.fill()
  // motes drifting inward round the swirl
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 - turn * 1.5
    const rad = 0.3 + ((i * 3) % 5) * 0.03
    twinkle(g, 0.5 + Math.cos(a) * rad, cy / w + Math.sin(a) * rad * 1.15, 0.03, '#e6fff4', false)
  }
  g.restore()
  // an ink rim just inside the stones
  archPath(g, w * 0.012)
  g.lineWidth = w * 0.03
  g.strokeStyle = INK
  g.stroke()
}

function frameTex(px: number, draw: (g: CanvasRenderingContext2D) => void, tall = px) {
  const c = document.createElement('canvas')
  c.width = px
  c.height = tall
  const g = c.getContext('2d')
  if (g) draw(g)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export interface Effects {
  /** Play `kind` once at a point; `tint` colours the sparkle. */
  spawn(kind: EffectKind, x: number, y: number, z: number, scale?: number, tint?: string): void
  /** Fill the stairwell doorway standing at (x, z), facing `yaw`, with the looping portal (replacing any earlier one). */
  portal(x: number, z: number, yaw: number): void
  update(dt: number): void
  clear(): void
  setReduced(on: boolean): void
  dispose(): void
}

interface Live {
  kind: EffectKind
  sprite: THREE.Sprite
  age: number
}

export function createEffects(scene: THREE.Scene): Effects {
  const frames = Object.fromEntries(
    (Object.keys(SPECS) as EffectKind[]).map((k) => {
      const s = SPECS[k]
      return [k, Array.from({ length: s.frames }, (_, f) => frameTex(s.px, (g) => s.draw(g, f, s.frames)))]
    }),
  ) as Record<EffectKind, THREE.CanvasTexture[]>
  const portalFrames = Array.from({ length: PORTAL_FRAMES }, (_, f) =>
    frameTex(256, (g) => drawPortal(g, f), Math.round((256 * PORTAL_H) / PORTAL_W)),
  )

  const live: Live[] = []
  const spare: THREE.Sprite[] = []
  let reduced = false
  let portalCard: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null
  let portalAge = 0

  const newSprite = () =>
    new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: true, fog: false }))

  const release = (e: Live) => {
    scene.remove(e.sprite)
    spare.push(e.sprite)
  }

  /** Under reduced motion, one still drawing shows briefly instead of the sequence. */
  const HOLD = 0.35

  return {
    spawn(kind, x, y, z, scale = 1, tint) {
      const sprite = spare.pop() ?? newSprite()
      const s = SPECS[kind]
      const mat = sprite.material
      mat.map = frames[kind][reduced ? Math.floor(s.frames / 3) : 0]
      mat.color.set(tint ?? '#ffffff')
      mat.needsUpdate = true
      sprite.renderOrder = 10
      sprite.position.set(x, y, z)
      sprite.scale.set(s.size * scale, s.size * scale, 1)
      scene.add(sprite)
      live.push({ kind, sprite, age: 0 })
    },

    portal(x, z, yaw) {
      if (!portalCard) {
        const geo = new THREE.PlaneGeometry(PORTAL_W, PORTAL_H)
        geo.translate(0, PORTAL_BASE + PORTAL_H / 2, 0)
        portalCard = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }))
        portalCard.renderOrder = 4
      }
      portalCard.material.map = portalFrames[0]
      portalCard.material.needsUpdate = true
      portalCard.position.set(x, 0, z)
      portalCard.rotation.y = yaw
      scene.add(portalCard)
      portalAge = 0
    },

    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const e = live[i]
        e.age += dt
        const s = SPECS[e.kind]
        if (reduced) {
          if (e.age > HOLD) {
            release(e)
            live.splice(i, 1)
          }
          continue
        }
        const f = Math.floor(e.age * FPS + 1e-9)
        if (f >= s.frames) {
          release(e)
          live.splice(i, 1)
          continue
        }
        const map = frames[e.kind][f]
        if (e.sprite.material.map !== map) {
          e.sprite.material.map = map
          e.sprite.material.needsUpdate = true
        }
      }
      if (portalCard && !reduced) {
        portalAge += dt
        const map = portalFrames[Math.floor(portalAge * FPS) % PORTAL_FRAMES]
        if (portalCard.material.map !== map) {
          portalCard.material.map = map
          portalCard.material.needsUpdate = true
        }
      }
    },

    clear() {
      for (const e of live) release(e)
      live.length = 0
      if (portalCard) scene.remove(portalCard)
    },

    setReduced(on) {
      reduced = on
    },

    dispose() {
      for (const e of live) e.sprite.material.dispose()
      for (const s of spare) s.material.dispose()
      portalCard?.material.dispose()
      portalCard?.geometry.dispose()
      live.length = 0
      spare.length = 0
      for (const list of Object.values(frames)) for (const t of list) t.dispose()
      for (const t of portalFrames) t.dispose()
    },
  }
}
