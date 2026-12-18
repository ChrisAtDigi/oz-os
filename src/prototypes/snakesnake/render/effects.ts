import * as THREE from 'three'
import { effectFrame } from '../../appliance-defiance/render/timing'

/**
 * Hand-drawn effects on flat cards that face the camera, played a dozen
 * drawings a second: a gulp puff where the snake eats and a bonk star where
 * it crashes. Every drawing is made here in code when the game opens.
 */

export type EffectKind = 'gulp' | 'bonk'

const FPS = 12
const PX = 128
const INK = '#1f1a24'
const PALE = '#eef3c4'
const LCD = '#c8d65a'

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

const SPECS: Record<EffectKind, Spec> = {
  gulp: { frames: 4, size: 2.1, sizeReduced: 1.6, holds: false, pool: 3, draw: drawGulp },
  bonk: { frames: 6, size: 1.7, sizeReduced: 1.4, holds: true, pool: 1, draw: drawBonk },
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
