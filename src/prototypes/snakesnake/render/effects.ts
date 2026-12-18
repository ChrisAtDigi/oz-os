import * as THREE from 'three'
import { effectFrame } from '../../appliance-defiance/render/timing'

/**
 * Hand-drawn effects on flat cards that face the camera, played a dozen
 * drawings a second: a gulp puff where the snake eats, a bonk star where
 * it crashes or bumps, a "snip" where it bites itself (Wild) and sparkles
 * where the crack opens and a "pop!" puff where the snake comes out in a
 * deeper cave (Wild). Every drawing is made here in code when the
 * game opens.
 */

export type EffectKind = 'gulp' | 'bonk' | 'snip' | 'sparkle' | 'pop'

const FPS = 12
const PX = 128
const INK = '#1f1a24'
const PALE = '#eef3c4'
const LCD = '#c8d65a'
const GOLD = '#ffd27a'

interface Spec {
  frames: number
  /** World size of the card, in cells, and under reduced motion. */
  size: number
  sizeReduced: number
  /** Whether the last drawing stays up while the game is over (the bonk star). */
  holds: boolean
  /** How many of each kind can play at once. */
  pool: number
  draw(ctx: CanvasRenderingContext2D, frame: number, frames: number): void
}

/** A fixed pseudo-random sequence, so the drawings are the same every time. */
function wobble(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

function outlined(ctx: CanvasRenderingContext2D, path: Path2D, fill: string, line: number) {
  ctx.lineJoin = 'round'
  ctx.lineWidth = line
  ctx.strokeStyle = INK
  ctx.stroke(path)
  ctx.fillStyle = fill
  ctx.fill(path)
}

/** A ring of little puffs flying out from the middle and shrinking away. */
function drawGulp(ctx: CanvasRenderingContext2D, frame: number, frames: number) {
  const w = ctx.canvas.width
  const c = w / 2
  const k = frame / (frames - 1)
  const rand = wobble(7 + frame)
  const path = new Path2D()
  const puffs = 7
  for (let i = 0; i < puffs; i++) {
    const angle = (i / puffs) * Math.PI * 2 + 0.3
    const dist = (0.12 + 0.24 * k) * w
    const r = (0.1 - 0.065 * k + rand() * 0.015) * w
    const x = c + Math.cos(angle) * dist
    const y = c + Math.sin(angle) * dist * 0.8
    path.moveTo(x + r, y)
    path.arc(x, y, r, 0, Math.PI * 2)
  }
  if (frame === 0) {
    path.moveTo(c + 0.13 * w, c)
    path.arc(c, c, 0.13 * w, 0, Math.PI * 2)
  }
  outlined(ctx, path, PALE, 0.035 * w)
}

/** A spiky star that bursts out and then sits, wobbling only as it is drawn. */
function drawBonk(ctx: CanvasRenderingContext2D, frame: number, frames: number) {
  const w = ctx.canvas.width
  const c = w / 2
  const last = frame === frames - 1
  const grow = [0.6, 1.08, 0.94, 1, 0.97, 0.92][frame] ?? 0.92
  const rand = wobble(31 + frame)
  const points = 8
  const path = new Path2D()
  for (let i = 0; i < points * 2; i++) {
    const angle = (i / (points * 2)) * Math.PI * 2 + rand() * 0.12 + frame * 0.05
    const r = (i % 2 === 0 ? 0.42 * (0.82 + rand() * 0.18) : 0.2) * grow * w
    const x = c + Math.cos(angle) * r
    const y = c + Math.sin(angle) * r
    if (i === 0) path.moveTo(x, y)
    else path.lineTo(x, y)
  }
  path.closePath()
  outlined(ctx, path, PALE, 0.04 * w)
  // A smaller inner star in the board's own colour.
  const inner = new Path2D()
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2
    const r = (i % 2 === 0 ? 0.16 : 0.08) * grow * w
    const x = c + Math.cos(angle) * r
    const y = c + Math.sin(angle) * r
    if (i === 0) inner.moveTo(x, y)
    else inner.lineTo(x, y)
  }
  inner.closePath()
  ctx.fillStyle = LCD
  ctx.fill(inner)
  // Two short spark strokes, gone once the star has settled.
  if (!last && frame > 0) {
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.035 * w
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (const a of [-0.7, 2.3]) {
      const r0 = 0.44 * w
      const r1 = (0.5 + frame * 0.02) * w
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0)
      ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1)
    }
    ctx.stroke()
  }
}

/** Two blades closing on the bitten spot, then a little burst of tail-dust. */
function drawSnip(ctx: CanvasRenderingContext2D, frame: number, frames: number) {
  const w = ctx.canvas.width
  const c = w / 2
  const open = [0.55, 0.32, 0.08, 0.04, 0.04][frame] ?? 0.04
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(c, c)
    ctx.rotate(side * open - Math.PI / 4)
    const blade = new Path2D()
    blade.moveTo(-0.06 * w, 0)
    blade.quadraticCurveTo(0.12 * w, -0.07 * w * side, 0.4 * w, 0)
    blade.quadraticCurveTo(0.12 * w, 0.03 * w * side, -0.06 * w, 0)
    blade.closePath()
    outlined(ctx, blade, PALE, 0.03 * w)
    // The handle ring.
    const ring = new Path2D()
    ring.arc(-0.16 * w, 0.04 * w * side, 0.08 * w, 0, Math.PI * 2)
    ctx.lineWidth = 0.035 * w
    ctx.strokeStyle = INK
    ctx.stroke(ring)
    ctx.restore()
  }
  // Once shut, short strokes fly off the cut.
  if (frame >= 2) {
    const k = (frame - 1) / (frames - 1)
    ctx.strokeStyle = PALE
    ctx.lineWidth = 0.03 * w
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (const a of [0.4, 1.9, 3.3, 4.8]) {
      const r0 = (0.18 + 0.12 * k) * w
      const r1 = (0.26 + 0.16 * k) * w
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0)
      ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1)
    }
    ctx.stroke()
  }
}

/** Four-pointed sparkles popping round the opened crack and fading out. */
function drawSparkle(ctx: CanvasRenderingContext2D, frame: number, frames: number) {
  const w = ctx.canvas.width
  const rand = wobble(53)
  const k = frame / (frames - 1)
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2
    const dist = (0.12 + rand() * 0.26) * w * (0.6 + 0.6 * k)
    const x = w / 2 + Math.cos(a) * dist
    const y = w / 2 + Math.sin(a) * dist
    // Each one has its moment: small, big, small.
    const life = Math.sin(Math.min(1, Math.max(0, k * 1.4 - i * 0.07)) * Math.PI)
    const r = (0.05 + rand() * 0.05) * w * life
    if (r < 1) continue
    const star = new Path2D()
    for (let p = 0; p < 8; p++) {
      const ang = (p / 8) * Math.PI * 2
      const rr = p % 2 === 0 ? r : r * 0.3
      const px = x + Math.cos(ang) * rr
      const py = y + Math.sin(ang) * rr
      if (p === 0) star.moveTo(px, py)
      else star.lineTo(px, py)
    }
    star.closePath()
    outlined(ctx, star, GOLD, 0.02 * w)
  }
}

/** The snake popping out below: a ring of fat puffs bursting outwards, with speed strokes between them. */
function drawPop(ctx: CanvasRenderingContext2D, frame: number, frames: number) {
  const w = ctx.canvas.width
  const c = w / 2
  const k = frame / (frames - 1)
  const rand = wobble(71 + frame)
  const puffs = new Path2D()
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + 0.2
    const dist = (0.1 + 0.28 * k) * w
    const r = (0.085 - 0.06 * k + rand() * 0.02) * w
    const x = c + Math.cos(angle) * dist
    const y = c + Math.sin(angle) * dist * 0.85
    puffs.moveTo(x + r, y)
    puffs.arc(x, y, r, 0, Math.PI * 2)
  }
  if (frame < 2) {
    const r = (0.2 - 0.06 * frame) * w
    puffs.moveTo(c + r, c)
    puffs.arc(c, c, r, 0, Math.PI * 2)
  }
  outlined(ctx, puffs, GOLD, 0.03 * w)
  if (frame > 0 && frame < frames - 1) {
    ctx.strokeStyle = PALE
    ctx.lineWidth = 0.028 * w
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI * 2 + 0.2
      const r0 = (0.2 + 0.2 * k) * w
      const r1 = (0.3 + 0.18 * k) * w
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0 * 0.85)
      ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1 * 0.85)
    }
    ctx.stroke()
  }
}

const SPECS: Record<EffectKind, Spec> = {
  gulp: { frames: 4, size: 2.1, sizeReduced: 1.6, holds: false, pool: 3, draw: drawGulp },
  bonk: { frames: 6, size: 1.7, sizeReduced: 1.4, holds: true, pool: 1, draw: drawBonk },
  snip: { frames: 5, size: 1.8, sizeReduced: 1.4, holds: false, pool: 1, draw: drawSnip },
  sparkle: { frames: 8, size: 3.4, sizeReduced: 2.6, holds: false, pool: 1, draw: drawSparkle },
  pop: { frames: 6, size: 3.2, sizeReduced: 2.2, holds: false, pool: 1, draw: drawPop },
}

interface Live {
  sprite: THREE.Sprite
  kind: EffectKind
  born: number
  reduced: boolean
}

export interface Effects {
  group: THREE.Group
  /** Start an effect at a point in the world. */
  spawn(kind: EffectKind, at: THREE.Vector3, now: number, reduced: boolean): void
  /** Show the right drawing of each effect. `holding`: the game is over, so the bonk star stays. */
  update(now: number, holding: boolean): void
  /** Whether any effect is still changing, so the picture needs redrawing even when the game is not. */
  playing(now: number): boolean
  clear(): void
  dispose(): void
}

export function createEffects(): Effects {
  const group = new THREE.Group()
  const textures = {} as Record<EffectKind, THREE.CanvasTexture[]>
  const pools = {} as Record<EffectKind, Live[]>
  const materials: THREE.SpriteMaterial[] = []

  for (const kind of Object.keys(SPECS) as EffectKind[]) {
    const spec = SPECS[kind]
    textures[kind] = []
    for (let f = 0; f < spec.frames; f++) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = PX
      spec.draw(canvas.getContext('2d')!, f, spec.frames)
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      textures[kind].push(texture)
    }
    pools[kind] = []
    for (let i = 0; i < spec.pool; i++) {
      // Drawn over everything, so a star at the wall is never hidden by it.
      const material = new THREE.SpriteMaterial({ map: textures[kind][0], depthTest: false, depthWrite: false })
      materials.push(material)
      const sprite = new THREE.Sprite(material)
      sprite.renderOrder = 10
      sprite.visible = false
      group.add(sprite)
      pools[kind].push({ sprite, kind, born: -Infinity, reduced: false })
    }
  }

  /** The drawing an effect shows now, or null once it has played (and is not held). */
  function frameOf(live: Live, now: number, holding: boolean): number | null {
    if (live.born === -Infinity) return null
    const spec = SPECS[live.kind]
    let frame = effectFrame(now - live.born, FPS, spec.frames)
    if (frame === null && spec.holds && holding) frame = spec.frames - 1
    // Under reduced motion the star skips its burst and just appears, settled.
    if (frame !== null && live.kind === 'bonk' && live.reduced) frame = spec.frames - 1
    return frame
  }

  return {
    group,

    spawn(kind, at, now, reduced) {
      // Reuse the oldest card of this kind.
      const live = pools[kind].reduce((a, b) => (b.born < a.born ? b : a))
      live.born = now
      live.reduced = reduced
      live.sprite.position.copy(at)
      live.sprite.scale.setScalar(reduced ? SPECS[kind].sizeReduced : SPECS[kind].size)
    },

    update(now, holding) {
      for (const kind of Object.keys(pools) as EffectKind[])
        for (const live of pools[kind]) {
          const frame = frameOf(live, now, holding)
          live.sprite.visible = frame !== null
          if (frame !== null) live.sprite.material.map = textures[kind][frame]
        }
    },

    playing(now) {
      for (const kind of Object.keys(pools) as EffectKind[])
        for (const live of pools[kind]) if (effectFrame(now - live.born, FPS, SPECS[kind].frames) !== null) return true
      return false
    },

    clear() {
      for (const kind of Object.keys(pools) as EffectKind[])
        for (const live of pools[kind]) {
          live.born = -Infinity
          live.sprite.visible = false
        }
    },

    dispose() {
      for (const kind of Object.keys(textures) as EffectKind[]) for (const t of textures[kind]) t.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
