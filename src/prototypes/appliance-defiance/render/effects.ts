import * as THREE from 'three'
import { effectFrame } from './timing'

/**
 * Hand-drawn 2D effects placed in the 3D world: flat cards that always face
 * the camera and play a few drawings in sequence, a dozen a second, like a
 * traditionally animated effect laid over a 3D film. Every drawing is made
 * here in code, at start-up, so there are no image files.
 */

export type EffectKind = 'impact' | 'boom' | 'blast' | 'steam' | 'dust' | 'skid' | 'fall' | 'splash' | 'pop' | 'smear' | 'smoothie'

/** Drawings per second. Matches the characters, who also move on twos. */
const FPS = 12
const INK = '#1f1a24'

interface Spec {
  /** Canvas size of one drawing, in pixels. */
  px: number
  /** World size of the card, in metres. */
  size: number
  draw: (ctx: CanvasRenderingContext2D, frame: number, frames: number) => void
  frames: number
  /** Ground effects stay where they were made and slide away with the road. */
  grounded: boolean
}

/** A fixed pseudo-random sequence, so every drawing is the same each time the game loads. */
function wobble(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

interface Puff {
  x: number
  y: number
  r: number
}

/**
 * A cartoon cloud: a cluster of circles with an ink outline, a shadow tone
 * and a lit tone set up and to the left. All coordinates are fractions of
 * the canvas.
 */
function cloud(ctx: CanvasRenderingContext2D, puffs: Puff[], light: string, shade: string, line = 0.035) {
  const w = ctx.canvas.width
  const pass = (fill: string, grow: number, dx: number, dy: number, shrink: number) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    for (const p of puffs) {
      const r = Math.max(0, p.r * shrink + grow) * w
      ctx.moveTo((p.x + dx * p.r) * w + r, (p.y + dy * p.r) * w)
      ctx.arc((p.x + dx * p.r) * w, (p.y + dy * p.r) * w, r, 0, Math.PI * 2)
    }
    ctx.fill()
  }
  pass(INK, line, 0, 0, 1)
  pass(shade, 0, 0, 0, 1)
  pass(light, 0, -0.16, -0.2, 0.78)
}

/** A spiky star: `points` spikes between radius `inner` and `outer`, in canvas fractions. */
function star(ctx: CanvasRenderingContext2D, points: number, inner: number, outer: number, fill: string, seed: number, line = 0.03) {
  const w = ctx.canvas.width
  const rand = wobble(seed)
  const path = new Path2D()
  for (let i = 0; i < points * 2; i++) {
    const angle = (i / (points * 2)) * Math.PI * 2 + rand() * 0.18
    const r = (i % 2 === 0 ? outer * (0.7 + rand() * 0.3) : inner) * w
    const x = w / 2 + Math.cos(angle) * r
    const y = w / 2 + Math.sin(angle) * r
    if (i === 0) path.moveTo(x, y)
    else path.lineTo(x, y)
  }
  path.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = line * w
  ctx.strokeStyle = INK
  ctx.stroke(path)
  ctx.fillStyle = fill
  ctx.fill(path)
}

const SPECS: Record<EffectKind, Spec> = {
  // A dart landing: a white star that pops open into a broken ring of spikes.
  impact: {
    px: 128,
    size: 1.7,
    frames: 4,
    grounded: false,
    draw(ctx, f) {
      if (f < 2) {
        star(ctx, 8, 0.1 + f * 0.05, 0.3 + f * 0.12, f === 0 ? '#fffbe6' : '#ffe066', 11)
        return
      }
      // The ring breaks up: short spikes flying outward.
      const w = ctx.canvas.width
      const rand = wobble(29)
      const r0 = (0.28 + (f - 2) * 0.1) * w
      ctx.lineCap = 'round'
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + rand() * 0.3
        const len = (0.12 - (f - 2) * 0.05) * w
        const x0 = w / 2 + Math.cos(angle) * r0
        const y0 = w / 2 + Math.sin(angle) * r0
        const x1 = x0 + Math.cos(angle) * len
        const y1 = y0 + Math.sin(angle) * len
        ctx.strokeStyle = INK
        ctx.lineWidth = 0.075 * w
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()
        ctx.strokeStyle = '#ffe066'
        ctx.lineWidth = 0.04 * w
        ctx.stroke()
      }
    },
  },

  // A toaster done for: a white flash, a yellow fireball, grey smoke rolling over it, then the smoke drifting apart.
  boom: {
    px: 256,
    size: 4.4,
    frames: 9,
    grounded: false,
    draw(ctx, f) {
      const rand = wobble(7)
      const ring = (count: number, spread: number, r: number, jitter: number): Puff[] =>
        Array.from({ length: count }, (_, i) => {
          const angle = (i / count) * Math.PI * 2 + rand() * 0.5
          const d = spread * (0.75 + rand() * 0.25)
          return { x: 0.5 + Math.cos(angle) * d, y: 0.52 + Math.sin(angle) * d * 0.85, r: r * (1 - jitter + rand() * jitter) }
        })
      if (f === 0) {
        star(ctx, 4, 0.05, 0.42, '#fffbe6', 3, 0.02)
        return
      }
      const fire = Math.max(0, Math.min(1, (6 - f) / 4))
      const smoke = Math.max(0, Math.min(1, (f - 2) / 3))
      if (fire > 0) {
        const grow = 0.6 + Math.min(1, f / 3) * 0.4
        const flames = [{ x: 0.5, y: 0.52, r: 0.2 * grow }, ...ring(9, 0.2 * grow, 0.11 * grow, 0.4)]
        cloud(ctx, flames.map((p) => ({ ...p, r: p.r * (0.55 + fire * 0.45) })), '#ffe066', '#ffb020')
        if (f < 3) star(ctx, 6, 0.12, 0.46 * grow, 'rgba(255,251,230,0.95)', 5 + f, 0.015)
      }
      if (smoke > 0) {
        // Smoke grows over the fire, then breaks into separate puffs that drift outward.
        const apart = Math.max(0, f - 5) * 0.07
        const puffs = ring(7, 0.12 + smoke * 0.08 + apart, 0.09 + smoke * 0.06, 0.3).map((p) => ({
          x: 0.5 + (p.x - 0.5) * (1 + apart * 2.5),
          y: 0.5 + (p.y - 0.52) * (1 + apart * 2.5) - apart * 0.2,
          r: p.r * (f >= 7 ? 0.7 - (f - 7) * 0.2 : 1),
        }))
        if (f < 6) puffs.push({ x: 0.5, y: 0.5, r: 0.1 + smoke * 0.08 })
        cloud(ctx, puffs, '#e3e1e6', '#a9a6b0')
      }
    },
  },

  // A kettle going off: the boom, bigger, with a white ring of steam rolling out low around it.
  blast: {
    px: 320,
    size: 7.2,
    frames: 10,
    grounded: false,
    draw(ctx, f, frames) {
      const w = ctx.canvas.width
      // The steam ring sits behind the fireball, squashed so it reads as lying on the road.
      if (f >= 1 && f < 9) {
        const t = Math.min(1, f / 6)
        // Fading puffs get smaller and so does their ink, so they never shrink to dark dots.
        const fade = f < 7 ? 1 : 1 - (f - 6) * 0.3
        const rand = wobble(41)
        const radius = 0.22 + t * 0.24
        const puffs: Puff[] = Array.from({ length: 14 }, (_, i) => {
          const angle = (i / 14) * Math.PI * 2 + rand() * 0.2
          return {
            x: 0.5 + Math.cos(angle) * radius,
            y: 0.6 + Math.sin(angle) * radius * 0.42,
            r: (0.05 + rand() * 0.025) * fade * (0.7 + t * 0.5),
          }
        })
        cloud(ctx, puffs, '#ffffff', '#cfe3ec', 0.022 * fade)
      }
      // The fireball and smoke, as the toaster's boom, drawn smaller in the middle of this larger card.
      const inner = document.createElement('canvas')
      inner.width = inner.height = Math.round(w * 0.66)
      SPECS.boom.draw(inner.getContext('2d')!, Math.min(f, SPECS.boom.frames - 1), frames)
      ctx.drawImage(inner, (w - inner.width) / 2, (w - inner.width) / 2 - w * 0.06)
    },
  },

  // A puff of steam from an angry kettle's spout: a small curl that rises and thins.
  steam: {
    px: 96,
    size: 0.75,
    frames: 4,
    grounded: false,
    draw(ctx, f) {
      const lift = f * 0.08
      const grow = [0.6, 1, 1, 0.7][f]
      const puffs: Puff[] = [
        { x: 0.45, y: 0.66 - lift, r: 0.15 * grow },
        { x: 0.6, y: 0.56 - lift, r: 0.12 * grow },
        { x: 0.48, y: 0.46 - lift, r: f < 3 ? 0.1 * grow : 0.06 },
      ]
      cloud(ctx, puffs, '#ffffff', '#cfe3ec', 0.03)
    },
  },

  // A foot coming down: a small curl of dust that puffs up and breaks into specks.
  dust: {
    px: 128,
    size: 0.9,
    frames: 5,
    grounded: true,
    draw(ctx, f) {
      const grow = [0.5, 0.85, 1, 0.85, 0.55][f]
      const lift = f * 0.04
      const puffs: Puff[] =
        f < 3
          ? [
              { x: 0.42, y: 0.7 - lift, r: 0.14 * grow },
              { x: 0.58, y: 0.66 - lift, r: 0.11 * grow },
              { x: 0.5, y: 0.58 - lift, r: 0.1 * grow },
            ]
          : [
              { x: 0.34, y: 0.6 - lift, r: 0.07 * grow },
              { x: 0.6, y: 0.54 - lift, r: 0.08 * grow },
              { x: 0.48, y: 0.44 - lift, r: 0.05 * grow },
            ]
      cloud(ctx, puffs, '#f6ecd0', '#d3c19a', 0.03)
    },
  },

  // Sarge dropping into a hole: dust puffs out of it and little stars wheel round where he went in.
  fall: {
    px: 192,
    size: 2.4,
    frames: 8,
    grounded: true,
    draw(ctx, f) {
      const t = (f + 1) / 8
      const fade = f < 5 ? 1 : 1 - (f - 4) * 0.25
      const rand = wobble(53)
      const puffs: Puff[] = Array.from({ length: 7 }, (_, i) => {
        const angle = (i / 7) * Math.PI * 2 + rand() * 0.4
        const d = 0.12 + t * 0.26
        return { x: 0.5 + Math.cos(angle) * d, y: 0.66 + Math.sin(angle) * d * 0.4, r: (0.06 + rand() * 0.03) * fade }
      })
      cloud(ctx, puffs, '#f6ecd0', '#d3c19a', 0.025 * fade)
      if (f < 2) return
      // Three stars on a tilted circle, each drawn a step further round.
      const w = ctx.canvas.width
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2 + f * 0.9
        const x = 0.5 + Math.cos(angle) * 0.22
        const y = 0.36 + Math.sin(angle) * 0.07
        ctx.save()
        ctx.translate((x - 0.5) * w, (y - 0.5) * w)
        star(ctx, 5, 0.025, 0.065, '#ffe066', 60 + i, 0.012)
        ctx.restore()
      }
    },
  },

  // The water stream striking something: a fan of droplets thrown up and out, falling away.
  splash: {
    px: 128,
    size: 1.3,
    frames: 4,
    grounded: false,
    draw(ctx, f) {
      const w = ctx.canvas.width
      const rand = wobble(71)
      const t = (f + 1) / 4
      for (let i = 0; i < 7; i++) {
        // Up and outward, in an arc that sags as the drawings go on.
        const angle = -Math.PI / 2 + (i / 6 - 0.5) * 2.4 + (rand() - 0.5) * 0.2
        const d = (0.12 + t * 0.26) * (0.8 + rand() * 0.3)
        const x = 0.5 + Math.cos(angle) * d
        const y = 0.6 + Math.sin(angle) * d + t * t * 0.18
        const r = (0.055 - f * 0.01) * (0.8 + rand() * 0.4)
        // A teardrop: a circle with a point trailing back towards the middle.
        const back = Math.atan2(0.6 - y, 0.5 - x)
        for (const [fill, grow] of [
          [INK, 0.018],
          ['#9fe3ff', 0],
        ] as const) {
          ctx.fillStyle = fill
          ctx.beginPath()
          ctx.arc(x * w, y * w, (r + grow) * w, back + Math.PI / 2, back - Math.PI / 2)
          ctx.lineTo((x + Math.cos(back) * (r * 2.2 + grow)) * w, (y + Math.sin(back) * (r * 2.2 + grow)) * w)
          ctx.closePath()
          ctx.fill()
        }
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc((x - r * 0.3) * w, (y - r * 0.3) * w, r * 0.3 * w, 0, Math.PI * 2)
        ctx.fill()
      }
      if (f === 0) star(ctx, 6, 0.06, 0.18, '#e6f8ff', 73, 0.02)
    },
  },

  // The blender's spray: a pink burst of smoothie, gobbets flung up and splatting down.
  smoothie: {
    px: 192,
    size: 2.2,
    frames: 7,
    grounded: true,
    draw(ctx, f) {
      const rand = wobble(101 + (f % 2))
      const t = (f + 1) / 7
      const fade = f < 5 ? 1 : 1 - (f - 4) * 0.3
      // A splat on the road that spreads, and gobbets thrown up above it.
      const splat: Puff[] = Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + rand() * 0.5
        const d = 0.1 + t * 0.2
        return { x: 0.5 + Math.cos(a) * d, y: 0.74 + Math.sin(a) * d * 0.3, r: (0.06 + rand() * 0.04) * fade }
      })
      cloud(ctx, splat, '#ffb3d6', '#ff6fa8', 0.025 * fade)
      if (f > 5) return
      const gobs: Puff[] = Array.from({ length: 5 }, (_, i) => {
        const a = -Math.PI / 2 + (i / 4 - 0.5) * 1.8 + (rand() - 0.5) * 0.3
        const d = 0.12 + t * 0.34
        return { x: 0.5 + Math.cos(a) * d, y: 0.66 + Math.sin(a) * d + t * t * 0.3, r: (0.05 + rand() * 0.03) * fade }
      })
      cloud(ctx, gobs, '#ffc4e0', '#ff6fa8', 0.022)
    },
  },

  // The shield bubble used up: the bubble's ring breaks into curved shards flying outward.
  pop: {
    px: 192,
    size: 3,
    frames: 5,
    grounded: false,
    draw(ctx, f) {
      const w = ctx.canvas.width
      const rand = wobble(83)
      if (f === 0) {
        // The whole bubble, bright, an instant before it goes.
        ctx.lineWidth = 0.05 * w
        ctx.strokeStyle = INK
        ctx.beginPath()
        ctx.arc(w / 2, w / 2, 0.36 * w, 0, Math.PI * 2)
        ctx.stroke()
        ctx.lineWidth = 0.028 * w
        ctx.strokeStyle = '#d9ccff'
        ctx.stroke()
        star(ctx, 8, 0.12, 0.3, 'rgba(255,255,255,0.9)', 85, 0.015)
        return
      }
      const r = (0.36 + f * 0.06) * w
      const arc = 0.5 - f * 0.07
      ctx.lineCap = 'round'
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + rand() * 0.4
        for (const [colour, width] of [
          [INK, 0.05],
          ['#d9ccff', 0.026],
        ] as const) {
          ctx.strokeStyle = colour
          ctx.lineWidth = width * w * (1 - f * 0.12)
          ctx.beginPath()
          ctx.arc(w / 2, w / 2, r, a, a + arc)
          ctx.stroke()
        }
      }
    },
  },

  // A dash: speed lines streaking back towards where Sarge rolled from, thinning out.
  smear: {
    px: 256,
    size: 3,
    frames: 4,
    grounded: true,
    draw(ctx, f) {
      const w = ctx.canvas.width
      const rand = wobble(97)
      // Drawn heading right; flipped for a dash to the left. Lines start at the right and run back left.
      const fade = 1 - f * 0.22
      ctx.lineCap = 'round'
      for (let i = 0; i < 6; i++) {
        const y = (0.3 + i * 0.08 + rand() * 0.03) * w
        const right = (0.8 - f * 0.06 - rand() * 0.08) * w
        const length = (0.35 + rand() * 0.3) * fade * w
        for (const [colour, width] of [
          [INK, 0.04],
          ['#ffffff', 0.02],
        ] as const) {
          ctx.strokeStyle = colour
          ctx.lineWidth = width * w * fade
          ctx.beginPath()
          ctx.moveTo(right, y)
          ctx.lineTo(right - length, y)
          ctx.stroke()
        }
      }
      if (f < 2) {
        const puffs: Puff[] = [
          { x: 0.2, y: 0.72, r: 0.07 * fade },
          { x: 0.3, y: 0.7, r: 0.09 * fade },
          { x: 0.4, y: 0.73, r: 0.06 * fade },
        ]
        cloud(ctx, puffs, '#f6ecd0', '#d3c19a', 0.02)
      }
    },
  },

  // A sharp lane change: a low sweep of dust thrown out sideways.
  skid: {
    px: 192,
    size: 1.8,
    frames: 6,
    grounded: true,
    draw(ctx, f) {
      const t = (f + 1) / 6
      const fade = f < 4 ? 1 : 1 - (f - 3) * 0.3
      const puffs: Puff[] = Array.from({ length: 5 }, (_, i) => ({
        x: 0.25 + i * 0.12 * (0.6 + t),
        y: 0.68 - Math.sin((i / 4) * Math.PI) * 0.12 * t,
        r: (0.05 + i * 0.018) * fade * (0.6 + t * 0.6),
      }))
      cloud(ctx, puffs, '#f6ecd0', '#d3c19a', 0.025)
    },
  },
}

function drawFrames(spec: Spec): THREE.CanvasTexture[] {
  return Array.from({ length: spec.frames }, (_, frame) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = spec.px
    const ctx = canvas.getContext('2d')!
    spec.draw(ctx, frame, spec.frames)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
  })
}

interface Live {
  kind: EffectKind
  sprite: THREE.Sprite
  age: number
}

export interface Effects {
  /** Start an effect at a world position. `scale` multiplies its usual size; `flip` mirrors it. */
  spawn(kind: EffectKind, x: number, y: number, z: number, scale?: number, flip?: boolean): void
  /** Advance every effect by `dt` seconds; grounded ones slide `scroll` metres towards the camera. */
  update(dt: number, scroll: number): void
  /** Remove every effect, for a new game. */
  clear(): void
  dispose(): void
}

export function createEffects(scene: THREE.Scene): Effects {
  const frames = Object.fromEntries(
    (Object.keys(SPECS) as EffectKind[]).map((kind) => [kind, drawFrames(SPECS[kind])])
  ) as Record<EffectKind, THREE.CanvasTexture[]>

  const live: Live[] = []
  const spare: THREE.Sprite[] = []

  const release = (effect: Live) => {
    scene.remove(effect.sprite)
    spare.push(effect.sprite)
  }

  return {
    spawn(kind, x, y, z, scale = 1, flip = false) {
      const sprite =
        spare.pop() ??
        new THREE.Sprite(
          // Effects draw over the 3D world, as if laid on top of the film.
          new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false })
        )
      const spec = SPECS[kind]
      sprite.material.map = frames[kind][0]
      sprite.material.needsUpdate = true
      sprite.renderOrder = 10
      sprite.position.set(x, y, z)
      sprite.scale.set(spec.size * scale * (flip ? -1 : 1), spec.size * scale, 1)
      scene.add(sprite)
      live.push({ kind, sprite, age: 0 })
    },

    update(dt, scroll) {
      for (let i = live.length - 1; i >= 0; i--) {
        const effect = live[i]
        effect.age += dt
        const frame = effectFrame(effect.age, FPS, SPECS[effect.kind].frames)
        if (frame === null) {
          release(effect)
          live.splice(i, 1)
          continue
        }
        const map = frames[effect.kind][frame]
        if (effect.sprite.material.map !== map) {
          effect.sprite.material.map = map
          effect.sprite.material.needsUpdate = true
        }
        if (SPECS[effect.kind].grounded) effect.sprite.position.z += scroll
      }
    },

    clear() {
      for (const effect of live) release(effect)
      live.length = 0
    },

    dispose() {
      for (const effect of live) effect.sprite.material.dispose()
      for (const sprite of spare) sprite.material.dispose()
      live.length = 0
      spare.length = 0
      for (const list of Object.values(frames)) for (const texture of list) texture.dispose()
    },
  }
}

/**
 * Speed streaks for a projectile in flight: three tapering white lines with
 * an ink edge, running the length of a tall card. The card lies along the road
 * behind the projectile, its narrow end (the top of the drawing) furthest back.
 */
export function trailTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.lineCap = 'round'
  const streak = (x: number, top: number, width: number) => {
    for (const [colour, grow] of [
      [INK, 5],
      ['#ffffff', 0],
    ] as const) {
      ctx.fillStyle = colour
      ctx.beginPath()
      ctx.moveTo(x, top - grow)
      ctx.lineTo(x + width / 2 + grow / 2, 250 + grow / 2)
      ctx.lineTo(x - width / 2 - grow / 2, 250 + grow / 2)
      ctx.closePath()
      ctx.fill()
    }
  }
  streak(16, 90, 8)
  streak(32, 20, 12)
  streak(48, 120, 7)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * The outline of Sarge's shield bubble as seen from anywhere: an ink ring with
 * a pale rim and a white glint, on a card that always faces the camera, round
 * the faceted bubble itself.
 */
export function bubbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const c = 128
  ctx.lineWidth = 12
  ctx.strokeStyle = INK
  ctx.beginPath()
  ctx.arc(c, c, 118, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 6
  ctx.strokeStyle = '#d9ccff'
  ctx.beginPath()
  ctx.arc(c, c, 112, 0, Math.PI * 2)
  ctx.stroke()
  // A glint up and to the left, where the sun is.
  ctx.lineCap = 'round'
  ctx.lineWidth = 12
  ctx.strokeStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(c, c, 88, Math.PI * 1.08, Math.PI * 1.38)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(c - 50, c - 72, 7, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * A strip laid down a lane, drawn once and repeated along it: the blender's
 * smoothie (pink, with lumps and ink edges) or its warning (yellow and black
 * hazard stripes). One repeat covers 2m of road.
 */
export function laneStripTexture(kind: 'smoothie' | 'warning'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  if (kind === 'warning') {
    ctx.fillStyle = '#ffd23f'
    ctx.fillRect(0, 0, 64, 128)
    ctx.fillStyle = INK
    for (let y = -64; y < 160; y += 40) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(64, y + 32)
      ctx.lineTo(64, y + 52)
      ctx.lineTo(0, y + 20)
      ctx.closePath()
      ctx.fill()
    }
  } else {
    ctx.fillStyle = '#ff8fc0'
    ctx.fillRect(0, 0, 64, 128)
    const rand = wobble(113)
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 3 ? '#ffc4e0' : '#e85a96'
      ctx.beginPath()
      ctx.arc(8 + rand() * 48, rand() * 128, 4 + rand() * 6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // Ink down both long edges.
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, 5, 128)
  ctx.fillRect(59, 0, 5, 128)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}
