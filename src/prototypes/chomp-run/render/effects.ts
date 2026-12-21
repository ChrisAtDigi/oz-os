import * as THREE from 'three'
import { DOOR } from './doorway'

/**
 * Hand-drawn 2D effects laid over the 3D maze: flat cards that face the camera
 * and play a few drawings in sequence, a dozen a second, like traditional
 * effects animation over a 3D film. Every drawing is made here in code when
 * the game opens, so there are no image files.
 *
 * The look follows cel-shaded effects animation: flat tones with a lit side and
 * a shaded side, soft glows, and no outlines.
 *
 *  - pop: a coin collected. A cyan energy flash that rings out and crackles away.
 *  - boom: a fireball hit. A white flash, a fire billow, then smoke that breaks apart.
 *  - poof: a mob munched. Grey smoke bursting up from the floor and curling apart.
 *  - zap: lightning. Crackling bolts from a point, for a shield or shell hit.
 *  - sparkle: a power-up picked up. A glowing ring and stars, tinted the power-up's colour.
 *  - flame: the fireball itself, a round orb of fire with molten patches swirling inside.
 *  - portal: the stairwell doorway. A glowing magenta gateway filling the stone arch, looping for the whole level.
 */
export type EffectKind = 'pop' | 'boom' | 'poof' | 'zap' | 'sparkle'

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

/** A jagged bolt from (x0,y0) to (x1,y1), drawn as a soft glow, a coloured body and a white core. */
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
  glowing(g, glow, 0.05, () => stroke(glow, width + 0.012))
  stroke('#ffffff', width * 0.45)
}

/** Run `draw` with a soft glow of `color` around everything it paints. */
function glowing(g: CanvasRenderingContext2D, color: string, blur: number, draw: () => void) {
  g.save()
  g.shadowColor = color
  g.shadowBlur = blur * g.canvas.width
  draw()
  g.restore()
}

/**
 * A cel-shaded billow with no outline, the way the reference explosions and
 * smoke are painted: a dark shade showing low and right, the body, and a lit
 * cap up and to the left. Fractions of the canvas.
 */
function billow(g: CanvasRenderingContext2D, puffs: Puff[], shade: string, body: string, light: string) {
  const w = g.canvas.width
  const pass = (fill: string, dx: number, dy: number, k: number) => {
    g.fillStyle = fill
    g.beginPath()
    for (const p of puffs) {
      const r = Math.max(0, p.r * k) * w
      const cx = (p.x + dx * p.r) * w
      const cy = (p.y + dy * p.r) * w
      g.moveTo(cx + r, cy)
      g.arc(cx, cy, r, 0, Math.PI * 2)
    }
    g.fill()
  }
  pass(shade, 0.06, 0.08, 1)
  pass(body, -0.07, -0.09, 0.86)
  pass(light, -0.24, -0.3, 0.5)
}

/** Bite holes out of what is drawn, so smoke breaks up as it fades. `k` is how far gone it is, 0..1. */
function breakUp(g: CanvasRenderingContext2D, k: number, seed: number, cx = 0.5, cy = 0.5, spread = 0.36) {
  const w = g.canvas.width
  const r = wobble(seed)
  g.save()
  g.globalCompositeOperation = 'destination-out'
  g.beginPath()
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2
    const d = r() * spread
    const rad = (0.03 + r() * 0.07) * (0.4 + k * 1.4) * w
    const x = (cx + Math.cos(a) * d) * w
    const y = (cy + Math.sin(a) * d) * w
    g.moveTo(x + rad, y)
    g.arc(x, y, rad, 0, Math.PI * 2)
  }
  g.fill()
  g.restore()
}

/** A spiky star with no outline (a flash). */
function star(g: CanvasRenderingContext2D, cx: number, cy: number, points: number, inner: number, outer: number, fill: string, seed: number) {
  const w = g.canvas.width
  const r = wobble(seed)
  g.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2
    const rad = (i % 2 ? inner : outer * (0.6 + r() * 0.6)) * w
    const x = cx * w + Math.cos(a) * rad
    const y = cy * w + Math.sin(a) * rad
    if (i) g.lineTo(x, y)
    else g.moveTo(x, y)
  }
  g.closePath()
  g.fillStyle = fill
  g.fill()
}

/** A thin pointed shard from radius r0 outward along angle `a`. */
function spike(g: CanvasRenderingContext2D, cx: number, cy: number, a: number, r0: number, len: number, width: number) {
  const w = g.canvas.width
  const bx = cx + Math.cos(a) * r0
  const by = cy + Math.sin(a) * r0
  const nx = -Math.sin(a) * width
  const ny = Math.cos(a) * width
  g.beginPath()
  g.moveTo((bx + nx) * w, (by + ny) * w)
  g.lineTo((cx + Math.cos(a) * (r0 + len)) * w, (cy + Math.sin(a) * (r0 + len)) * w)
  g.lineTo((bx - nx) * w, (by - ny) * w)
  g.closePath()
  g.fill()
}

/** A crackling jagged arc round (cx, cy), like electricity tracing a ring. */
function crackle(g: CanvasRenderingContext2D, cx: number, cy: number, rad: number, a0: number, a1: number, seed: number, width: number) {
  const w = g.canvas.width
  const r = wobble(seed)
  const steps = Math.max(3, Math.round((a1 - a0) * 6))
  g.beginPath()
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps
    const rr = rad + (r() - 0.5) * 0.05
    const x = (cx + Math.cos(a) * rr) * w
    const y = (cy + Math.sin(a) * rr) * w
    if (i) g.lineTo(x, y)
    else g.moveTo(x, y)
  }
  g.lineWidth = width * w
  g.lineJoin = 'miter'
  g.lineCap = 'round'
  g.stroke()
}

/** Bright specks scattered round a ring. */
function specks(g: CanvasRenderingContext2D, n: number, r0: number, r1: number, size: number, fill: string, seed: number) {
  const w = g.canvas.width
  const r = wobble(seed)
  g.fillStyle = fill
  g.beginPath()
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2
    const d = r0 + r() * (r1 - r0)
    const s = size * (0.5 + r()) * w
    const x = (0.5 + Math.cos(a) * d) * w
    const y = (0.5 + Math.sin(a) * d) * w
    g.moveTo(x + s, y)
    g.arc(x, y, s, 0, Math.PI * 2)
  }
  g.fill()
}

const CYAN = '#7ff3ff'
const CYAN_GLOW = '#2fd8ff'

const SPECS: Record<EffectKind, Spec> = {
  pop: {
    // a coin collected: an energy flash that rings out and crackles away
    px: 192,
    size: 1.5,
    frames: 6,
    draw: (g, f) => {
      const c = 0.5
      g.fillStyle = CYAN
      g.strokeStyle = CYAN
      if (f === 0) {
        glowing(g, CYAN_GLOW, 0.12, () => {
          g.fillStyle = '#c8fbff'
          g.beginPath()
          g.arc(96, 96, 0.13 * 192, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = CYAN
          spike(g, c, c, -2.3, 0.08, 0.34, 0.035)
          spike(g, c, c, 0.05, 0.08, 0.22, 0.03)
          spike(g, c, c, 1.9, 0.08, 0.1, 0.02)
        })
        g.fillStyle = '#ffffff'
        g.beginPath()
        g.arc(96, 96, 0.075 * 192, 0, Math.PI * 2)
        g.fill()
        return
      }
      if (f === 1) {
        glowing(g, CYAN_GLOW, 0.08, () => {
          g.lineWidth = 0.035 * 192
          g.beginPath()
          g.arc(96, 96, 0.27 * 192, 0, Math.PI * 2)
          g.stroke()
          for (let i = 0; i < 9; i++) spike(g, c, c, (i / 9) * Math.PI * 2 + 0.3, 0.27, 0.05 + (i % 3) * 0.045, 0.022)
        })
        return
      }
      if (f === 2) {
        glowing(g, CYAN_GLOW, 0.06, () => {
          g.strokeStyle = '#e8fdff'
          for (let i = 0; i < 5; i++) crackle(g, c, c, 0.33, (i / 5) * Math.PI * 2, (i / 5) * Math.PI * 2 + 0.85, 300 + i, 0.014)
          g.fillStyle = CYAN
          for (let i = 0; i < 7; i++) spike(g, c, c, (i / 7) * Math.PI * 2 + 0.6, 0.38, 0.07, 0.018)
          specks(g, 10, 0.2, 0.45, 0.009, CYAN, 31)
        })
        return
      }
      if (f === 3) {
        glowing(g, CYAN_GLOW, 0.04, () => {
          g.strokeStyle = '#e8fdff'
          for (let i = 0; i < 3; i++) crackle(g, c, c, 0.37, (i / 3) * Math.PI * 2 + 0.5, (i / 3) * Math.PI * 2 + 1.1, 320 + i, 0.01)
          specks(g, 12, 0.3, 0.48, 0.008, CYAN, 41)
        })
        return
      }
      g.globalAlpha = f === 4 ? 0.7 : 0.35
      g.strokeStyle = '#d8fbff'
      crackle(g, c, c, 0.4, 2.2, 2.7, 340 + f, 0.008)
      specks(g, 8, 0.36, 0.5, 0.007, CYAN, 51 + f)
      g.globalAlpha = 1
    },
  },
  boom: {
    // a fireball hit: a white flash, a fire billow that darkens to smoke and breaks apart
    px: 256,
    size: 2.8,
    frames: 10,
    draw: (g, f) => {
      if (f === 0) {
        glowing(g, '#ffe680', 0.1, () => star(g, 0.5, 0.55, 9, 0.06, 0.3, '#fff8d8', 3))
        star(g, 0.5, 0.55, 6, 0.04, 0.12, '#ffffff', 5)
        return
      }
      const r = wobble(40 + f)
      const k = (f - 1) / 8 // 0..1 over the rest of the effect
      const tones: [string, string, string][] = [
        ['#ff9a1a', '#ffd23a', '#fff6b0'],
        ['#e0461a', '#ff8a1a', '#ffd23a'],
        ['#c22a1a', '#ff6a1a', '#ffb03a'],
        ['#7a1a14', '#c8361a', '#ff7a2a'],
        ['#3e2420', '#6e3a26', '#a2582e'],
        ['#2e2426', '#4a3a36', '#6a5248'],
        ['#2a2428', '#403638', '#5a4a46'],
        ['#2a2628', '#3a3436', '#4e4644'],
        ['#2a2628', '#36302f', '#46403e'],
      ]
      const [shade, body, light] = tones[f - 1]
      const grow = Math.min(1, k * 2.4)
      const puffs: Puff[] = []
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + r() * 0.5
        const d = 0.06 + grow * 0.16 + k * 0.05
        puffs.push({ x: 0.5 + Math.cos(a) * d, y: 0.56 + Math.sin(a) * d * 0.8 - k * 0.14, r: (0.1 + grow * 0.1 - k * 0.07) * (0.8 + r() * 0.4) })
      }
      puffs.push({ x: 0.5, y: 0.55 - k * 0.14, r: 0.12 + grow * 0.1 - k * 0.08 })
      if (f >= 7) g.globalAlpha = 1 - (f - 6) * 0.25
      billow(g, puffs, shade, body, light)
      if (f >= 5) breakUp(g, (f - 4) / 5, 90 + f, 0.5, 0.5 - k * 0.14, 0.32)
      g.globalAlpha = 1
      // embers flying out while it's hot
      if (f < 5)
        glowing(g, '#ffb02a', 0.03, () => {
          g.fillStyle = '#ffe07a'
          for (let i = 0; i < 7; i++) spike(g, 0.5, 0.55, (i / 7) * Math.PI * 2 + 0.4, 0.22 + k * 0.5, 0.06, 0.012)
        })
    },
  },
  poof: {
    // a mob munched: grey smoke bursting up from the floor, curling apart
    px: 256,
    size: 2.2,
    frames: 8,
    draw: (g, f) => {
      const shade = '#45454e'
      const body = '#6c6c78'
      const light = '#9898a6'
      if (f === 0) {
        // petals fanning up from the floor
        const w = g.canvas.width
        for (const [a, len] of [[-2.4, 0.16], [-1.9, 0.2], [-1.57, 0.14], [-1.2, 0.2], [-0.7, 0.16]] as const) {
          for (const [fill, k] of [[shade, 1], [body, 0.7]] as const) {
            g.save()
            g.translate(0.5 * w, 0.66 * w)
            g.rotate(a + Math.PI / 2)
            g.fillStyle = fill
            g.beginPath()
            g.ellipse(0, -len * 0.5 * w, 0.05 * k * w, len * 0.5 * k * w, 0, 0, Math.PI * 2)
            g.fill()
            g.restore()
          }
        }
        return
      }
      const r = wobble(70 + f)
      const k = (f - 1) / 6
      const puffs: Puff[] = []
      const n = 7
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.4
        const d = 0.08 + k * 0.2
        puffs.push({ x: 0.5 + Math.cos(a) * d * 1.2, y: 0.58 + Math.sin(a) * d * 0.6 - k * 0.12, r: (0.1 + (1 - Math.abs(k - 0.3)) * 0.04 - k * 0.05) * (0.75 + r() * 0.5) })
      }
      if (f < 4) puffs.push({ x: 0.46, y: 0.56 - k * 0.12, r: 0.14 - k * 0.04 })
      if (f >= 5) g.globalAlpha = 1 - (f - 4) * 0.25
      billow(g, puffs, shade, body, light)
      if (f >= 3) breakUp(g, (f - 2) / 5, 140 + f, 0.5, 0.58 - k * 0.12, 0.3)
      g.globalAlpha = 1
    },
  },
  zap: {
    px: 256,
    size: 2.2,
    frames: 7,
    draw: (g, f) => {
      const n = f < 2 ? 6 : f < 5 ? 5 : 3
      const reach = f < 2 ? 0.42 : 0.46 - (f - 2) * 0.03
      if (f >= 5) g.globalAlpha = 0.6
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + f * 0.9
        bolt(g, 0.5, 0.5, 0.5 + Math.cos(a) * reach, 0.5 + Math.sin(a) * reach, 100 + f * 13 + i, f < 4 ? 0.03 : 0.02, '#5fe3ff')
      }
      g.globalAlpha = 1
      if (f < 4)
        glowing(g, '#5fe3ff', 0.08, () => {
          g.fillStyle = '#d8fbff'
          g.beginPath()
          g.arc(128, 128, 26 - f * 5, 0, Math.PI * 2)
          g.fill()
        })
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
      const lw = (0.05 - k * 0.04) * 256
      glowing(g, '#ffffff', 0.05, () => {
        if (lw > 1) {
          g.lineWidth = lw
          g.strokeStyle = '#ffffff'
          g.beginPath()
          g.arc(128, 128, ring * 256, 0, Math.PI * 2)
          g.stroke()
        }
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 - Math.PI / 2 + k * 0.6
          const d = 0.1 + k * 0.34
          const s = 0.13 * (1 - k * 0.75)
          if (s > 0.015) twinkle(g, 0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, s, i % 2 ? '#ffffff' : '#ececec', false)
        }
        if (f < 3) twinkle(g, 0.5, 0.5, 0.28 - f * 0.07, '#ffffff', false)
      })
    },
  },
}

const FLAME_FRAMES = 8

/**
 * One frame of the fireball: a round orb of fire with a pale-yellow glowing
 * shell, molten orange patches swirling inside it, and a small flame flicking
 * off the top. The patches turn a full cycle over the loop so the frames join up.
 */
function drawFlame(g: CanvasRenderingContext2D, f: number) {
  const w = g.canvas.width
  const c = w / 2
  const t = (f / FLAME_FRAMES) * Math.PI * 2
  const R = w * 0.3
  const edge = (a: number) => R * (1 + 0.06 * Math.sin(a * 5 + t) + 0.04 * Math.sin(a * 3 - t * 2))
  // the orange glow round it
  const halo = g.createRadialGradient(c, c, R * 0.6, c, c, w * 0.5)
  halo.addColorStop(0, 'rgba(255,150,40,0.65)')
  halo.addColorStop(1, 'rgba(255,70,10,0)')
  g.fillStyle = halo
  g.fillRect(0, 0, w, w)
  // the shell, with its lumpy edge and a flick of flame on top
  g.fillStyle = '#fff0a0'
  g.beginPath()
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2
    const rr = edge(a)
    const x = c + Math.cos(a) * rr
    const y = c + Math.sin(a) * rr
    if (i) g.lineTo(x, y)
    else g.moveTo(x, y)
  }
  g.closePath()
  g.fill()
  const lean = Math.sin(t) * 0.35
  g.beginPath()
  g.moveTo(c - R * 0.28, c - R * 0.86)
  g.quadraticCurveTo(c + Math.sin(lean) * R * 0.3, c - R * 1.55, c + Math.sin(lean) * R * 0.75, c - R * (1.35 + 0.1 * Math.cos(t * 2)))
  g.quadraticCurveTo(c + R * 0.2, c - R * 1.05, c + R * 0.3, c - R * 0.86)
  g.closePath()
  g.fill()
  // molten patches swirling inside
  g.save()
  g.beginPath()
  g.arc(c, c, R * 0.74, 0, Math.PI * 2)
  g.clip()
  g.fillStyle = '#ff8a1a'
  for (let k = 0; k < 3; k++) {
    const a0 = t + (k / 3) * Math.PI * 2
    const d = R * (0.2 + 0.1 * Math.sin(t * 2 + k))
    const px = c + Math.cos(a0) * d
    const py = c + Math.sin(a0) * d
    const pr = R * (0.44 + 0.07 * Math.sin(t + k * 2))
    g.beginPath()
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const rr = pr * (1 + 0.25 * Math.sin(a * 3 + t * 2 + k))
      const x = px + Math.cos(a) * rr
      const y = py + Math.sin(a) * rr * 0.85
      if (i) g.lineTo(x, y)
      else g.moveTo(x, y)
    }
    g.closePath()
    g.fill()
  }
  g.fillStyle = '#e8561a'
  g.beginPath()
  g.arc(c + Math.cos(t + 1) * R * 0.15, c + Math.sin(t + 1) * R * 0.15, R * 0.16, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

const PORTAL_FRAMES = 8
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

/**
 * One frame of the doorway's portal, after the magenta gateway reference: a
 * hot-pink body that brightens to a glowing rim, dark plum holes drifting
 * through it, and white four-point sparkles flaring and fading. Every motion
 * completes a whole cycle over the loop so the frames join up.
 */
function drawPortal(g: CanvasRenderingContext2D, f: number) {
  const w = g.canvas.width
  const h = g.canvas.height
  const t = (f / PORTAL_FRAMES) * Math.PI * 2
  g.save()
  archPath(g, 0)
  g.clip()
  // the body: deeper in the middle, brighter towards the edges
  const bg = g.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, h * 0.62)
  bg.addColorStop(0, '#b0108e')
  bg.addColorStop(0.6, '#e02cc0')
  bg.addColorStop(1, '#ff7fe6')
  g.fillStyle = bg
  g.fillRect(0, 0, w, h)
  // dark holes drifting in slow loops, each with a soft pink edge
  const holes: [number, number, number, number][] = [
    [0.3, 0.32, 0.13, 0],
    [0.68, 0.3, 0.1, 1.3],
    [0.5, 0.52, 0.15, 2.4],
    [0.25, 0.68, 0.12, 3.6],
    [0.74, 0.66, 0.13, 4.5],
    [0.5, 0.86, 0.11, 5.4],
  ]
  const blob = (x: number, y: number, r: number, ph: number) => {
    g.beginPath()
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2
      const rr = r * (1 + 0.22 * Math.sin(a * 3 + ph + t) + 0.12 * Math.sin(a * 5 - ph))
      const px = x + Math.cos(a) * rr
      const py = y + Math.sin(a) * rr * 0.9
      if (i) g.lineTo(px, py)
      else g.moveTo(px, py)
    }
    g.closePath()
    g.fill()
  }
  for (const [hx, hy, hr, ph] of holes) {
    const x = (hx + Math.cos(t + ph) * 0.05) * w
    const y = hy * h + Math.sin(t + ph) * 0.04 * w
    const r = hr * w * (1 + 0.15 * Math.sin(t * 2 + ph))
    g.fillStyle = 'rgba(255,150,235,0.3)'
    blob(x, y, r * 1.28, ph)
    g.fillStyle = 'rgba(58,10,60,0.82)'
    blob(x, y, r, ph)
  }
  // pale streaks swirling across, like light through the gateway
  g.strokeStyle = 'rgba(255,205,250,0.4)'
  g.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    const a0 = t + (i / 3) * Math.PI * 2
    g.lineWidth = w * (0.05 - i * 0.012)
    g.beginPath()
    g.ellipse(w / 2, h * 0.55, w * (0.26 + i * 0.07), h * (0.2 + i * 0.05), i * 0.7, a0, a0 + 1.4)
    g.stroke()
  }
  // the bright inner rim glow
  g.lineJoin = 'round'
  glowing(g, '#ff9cf0', 0.08, () => {
    archPath(g, w * 0.03)
    g.lineWidth = w * 0.07
    g.strokeStyle = 'rgba(255,150,240,0.8)'
    g.stroke()
  })
  g.restore()
  // sparkles flaring in turn
  glowing(g, '#ffffff', 0.03, () => {
    for (let i = 0; i < 7; i++) {
      const life = (Math.sin(t + (i / 7) * Math.PI * 2) + 1) / 2
      if (life < 0.25) continue
      const x = 0.18 + ((i * 0.37) % 0.64)
      const y = (0.22 + ((i * 0.53) % 0.68)) * (h / w)
      twinkle(g, x, y, 0.025 + life * 0.05, '#ffffff', false)
    }
  })
  // a bright rim line just inside the stones
  archPath(g, w * 0.012)
  g.lineWidth = w * 0.025
  g.strokeStyle = '#ffd0f6'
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
  /** A looping flame card for a fireball to carry; hand it back with `dropFlame` when the fireball is gone. */
  flame(): THREE.Sprite
  dropFlame(sprite: THREE.Sprite): void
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
  const flameFrames = Array.from({ length: FLAME_FRAMES }, (_, f) => frameTex(128, (g) => drawFlame(g, f)))
  const flames = new Set<THREE.Sprite>()
  const spareFlames: THREE.Sprite[] = []
  let flameAge = 0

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

    flame() {
      const sprite = spareFlames.pop() ?? newSprite()
      sprite.material.map = flameFrames[0]
      sprite.material.needsUpdate = true
      sprite.scale.set(1.1, 1.1, 1)
      sprite.position.set(0, 0, 0)
      sprite.renderOrder = 9
      flames.add(sprite)
      return sprite
    },

    dropFlame(sprite) {
      if (!flames.delete(sprite)) return
      sprite.removeFromParent()
      spareFlames.push(sprite)
    },

    update(dt) {
      if (flames.size && !reduced) {
        flameAge += dt
        const map = flameFrames[Math.floor(flameAge * FPS * 1.25) % FLAME_FRAMES]
        for (const f of flames)
          if (f.material.map !== map) {
            f.material.map = map
            f.material.needsUpdate = true
          }
      }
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
      for (const f of [...flames, ...spareFlames]) f.material.dispose()
      flames.clear()
      spareFlames.length = 0
      for (const t of flameFrames) t.dispose()
    },
  }
}
