import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { addOutlines, flatMaterial } from '../../appliance-defiance/render/parts'
import { onTwos } from '../../appliance-defiance/render/timing'
import { wadeStep } from '../sim/wild'
import { squeezePull, wadeAlpha } from './pointer'
import type { Cell, Dir, GameState } from '../sim/types'

/**
 * The Classic snake: chunky dark blocks joined by short links, tapering to
 * the tail, and a rounded head with two big light eyes and a forked tongue.
 * It jumps a whole cell each tick; only its face is animated, on twos.
 */

export const SNAKE_COLOURS = {
  body: 0x34452a,
  head: 0x24301a,
  eye: 0xeef3c4,
  pupil: 0x1a2312,
}

/** How a snake is drawn: its colours, and whether it glides between cells and glows (Wild). */
export interface SnakeLook {
  body: number
  head: number
  eye: number
  pupil: number
  /** Light of its own, so it reads in the dark (0 for none). */
  emissive: number
  /** Glide smoothly between cells instead of jumping a cell a tick. */
  glide: boolean
  /** A warm glow card under the head and smaller ones along the body, drawn with this texture. */
  glow: THREE.Texture | null
}

/** The Classic snake: dark LCD blocks, jumping a cell a tick, no glow. */
export const CLASSIC_LOOK: SnakeLook = { ...SNAKE_COLOURS, emissive: 0, glide: false, glow: null }

/** The warm glow under the Wild snake. */
const GLOW = { colour: 0xffb347, head: 0.75, body: 0.32, bodySize: 1.7, headBase: 1.8, headPerCell: 0.6 }

/** Drawings a second for the face, as the rest of the house look. */
const FPS = 12
const SEGMENT = { size: 0.8, height: 0.5 }
const LINK = { size: 0.5, height: 0.34 }
const HEAD = { size: 0.94, height: 0.62, radius: 0.16 }
/** How the last few segments shrink, tail last. */
const TAPER = [0.68, 0.8, 0.9]
const OUTLINE = 0.035
const TONGUE = { every: 1.5, everyReduced: 2.4, out: 0.25 }
const BLINK = { every: 3.3, length: 2 / FPS }
/** How long the head swells after a gulp. */
const GULP = 0.25

/** The head's turn about y for each direction; it is built facing up the board (-z). */
const YAW: Record<Dir, number> = { up: 0, left: Math.PI / 2, down: Math.PI, right: -Math.PI / 2 }

export interface SnakeModel {
  group: THREE.Group
  /** Make room for a snake of up to `capacity` segments on a `w` by `h` board. */
  resize(w: number, h: number): void
  /**
   * Pose the snake. `gulpAge` is seconds since it last ate (Infinity if not lately);
   * `alpha` is how far into the next tick we are (0 to 1), for gliding.
   * `squeeze` (Wild): the crack the snake is going down, `k` of the way (0 to 1);
   * the segments are pulled into it head first, stretching thin.
   */
  update(state: GameState, now: number, reduced: boolean, gulpAge: number, alpha?: number, squeeze?: { x: number; y: number; k: number }): void
  /** Where the head is drawn now, in cells (between cells while it glides). */
  head: { x: number; y: number }
  dispose(): void
}

/** How big segment `i` of `n` is drawn (0 is the head, which is not tapered). */
export function segmentScale(i: number, n: number): number {
  const fromTail = n - 1 - i
  return i > 0 && fromTail < TAPER.length ? TAPER[fromTail] : 1
}

export function createSnake(look: SnakeLook = CLASSIC_LOOK): SnakeModel {
  const group = new THREE.Group()
  const geometries: THREE.BufferGeometry[] = []
  const own = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g)
  const bodyMaterial = flatMaterial(look.body)
  const headMaterial = flatMaterial(look.head)
  const eyeMaterial = flatMaterial(look.eye)
  const pupilMaterial = flatMaterial(look.pupil)
  if (look.emissive) {
    bodyMaterial.emissive.setHex(look.emissive)
    headMaterial.emissive.setHex(look.emissive)
  }
  // The instanced body's ink hull is its own; the head's parts use the shared ink through addOutlines.
  const hullMaterial = new THREE.MeshBasicMaterial({ color: 0x1f1a24, side: THREE.BackSide })
  const glowMaterial = new THREE.MeshBasicMaterial({
    map: look.glow,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const materials = [bodyMaterial, headMaterial, eyeMaterial, pupilMaterial, hullMaterial, glowMaterial]
  const glowGeometry = own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))

  const segmentGeometry = own(new THREE.BoxGeometry(SEGMENT.size, SEGMENT.height, SEGMENT.size).translate(0, SEGMENT.height / 2, 0))
  const hullGeometry = own(
    new THREE.BoxGeometry(SEGMENT.size + OUTLINE * 2, SEGMENT.height + OUTLINE * 2, SEGMENT.size + OUTLINE * 2).translate(
      0,
      SEGMENT.height / 2,
      0
    )
  )
  const linkGeometry = own(new THREE.BoxGeometry(LINK.size, LINK.height, LINK.size).translate(0, LINK.height / 2, 0))

  // The head, built facing -z, its origin on the board at the cell's centre.
  const head = new THREE.Group()
  group.add(head)
  const skull = new THREE.Mesh(own(new RoundedBoxGeometry(HEAD.size, HEAD.height, HEAD.size, 2, HEAD.radius)), headMaterial)
  skull.position.y = HEAD.height / 2
  head.add(skull)

  const eyeGeometry = own(new THREE.BoxGeometry(0.3, 0.16, 0.3))
  const pupilGeometry = own(new THREE.BoxGeometry(0.14, 0.04, 0.14))
  const crossGeometry = own(new THREE.BoxGeometry(0.3, 0.04, 0.07))
  const eyes: THREE.Group[] = []
  const pupils: THREE.Mesh[] = []
  const crosses: THREE.Group[] = []
  for (const side of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(side * 0.22, HEAD.height, -0.14)
    const white = new THREE.Mesh(eyeGeometry, eyeMaterial)
    white.position.y = 0.04
    eye.add(white)
    const pupil = new THREE.Mesh(pupilGeometry, pupilMaterial)
    pupil.position.set(side * 0.03, 0.13, -0.06)
    eye.add(pupil)
    pupils.push(pupil)
    // An x for each eye, shown after a crash.
    const cross = new THREE.Group()
    cross.position.y = 0.13
    for (const turn of [-1, 1]) {
      const bar = new THREE.Mesh(crossGeometry, pupilMaterial)
      bar.rotation.y = (turn * Math.PI) / 4
      cross.add(bar)
    }
    eye.add(cross)
    crosses.push(cross)
    head.add(eye)
    eyes.push(eye)
  }

  // A forked tongue, flicked out now and then from the front of the head.
  const tongue = new THREE.Group()
  tongue.position.set(0, 0.16, -HEAD.size / 2)
  const stem = new THREE.Mesh(own(new THREE.BoxGeometry(0.07, 0.04, 0.3).translate(0, 0, -0.15)), headMaterial)
  tongue.add(stem)
  for (const side of [-1, 1]) {
    const prong = new THREE.Mesh(own(new THREE.BoxGeometry(0.05, 0.04, 0.16).translate(0, 0, -0.08)), headMaterial)
    prong.position.z = -0.28
    prong.rotation.y = side * 0.5
    tongue.add(prong)
  }
  head.add(tongue)
  addOutlines(head)

  let body: THREE.InstancedMesh | null = null
  let hull: THREE.InstancedMesh | null = null
  let links: THREE.InstancedMesh | null = null
  let glows: THREE.InstancedMesh | null = null
  let boardW = 0
  let boardH = 0
  const matrix = new THREE.Matrix4()
  const scale = new THREE.Vector3()
  const spot = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const glowColour = new THREE.Color()
  const drawnHead = { x: 0, y: 0 }

  // Gliding (Wild): where each segment was at the last tick and is now, and where it is drawn.
  let prevX = new Float32Array(0)
  let prevY = new Float32Array(0)
  let curX = new Float32Array(0)
  let curY = new Float32Array(0)
  let posX = new Float32Array(0)
  let posY = new Float32Array(0)
  /** How thin each segment is drawn (1 = full), for the squeeze. */
  let thin = new Float32Array(0)
  let prevN = 0
  let curN = 0
  let seenState: GameState | null = null
  let seenTicks = -1
  let prevYaw = 0
  let curYaw = 0

  const place = (c: Cell, target: THREE.Vector3) => target.set(c.x - (boardW - 1) / 2, 0, c.y - (boardH - 1) / 2)

  function drop() {
    for (const mesh of [body, hull, links, glows]) if (mesh) (group.remove(mesh), mesh.dispose())
    body = hull = links = glows = null
  }

  /** Remember where the snake stands at each tick, so it can be drawn gliding from the last tick's cells. */
  function track(state: GameState) {
    const cells = state.snake
    const n = Math.min(cells.length, curX.length)
    const fresh = state !== seenState
    if (!fresh && state.ticks === seenTicks) return
    if (!fresh && state.wild?.slowTick) {
      // A held tick in a puddle: the move into it is still being drawn.
      seenTicks = state.ticks
      return
    }
    if (fresh) {
      curYaw = YAW[state.dir]
    } else {
      ;[prevX, curX] = [curX, prevX]
      ;[prevY, curY] = [curY, prevY]
      prevN = curN
    }
    prevYaw = curYaw
    curYaw = YAW[state.dir]
    for (let i = 0; i < n; i++) {
      curX[i] = cells[i].x
      curY[i] = cells[i].y
    }
    curN = n
    if (fresh) {
      prevX.set(curX)
      prevY.set(curY)
      prevN = n
      prevYaw = curYaw
    }
    seenState = state
    seenTicks = state.ticks
  }

  /** The shortest turn from angle `a` to `b`, `k` of the way. */
  function turnToward(a: number, b: number, k: number) {
    let d = (b - a) % (Math.PI * 2)
    if (d > Math.PI) d -= Math.PI * 2
    if (d < -Math.PI) d += Math.PI * 2
    return a + d * k
  }

  return {
    group,

    resize(w, h) {
      drop()
      boardW = w
      boardH = h
      const capacity = w * h
      prevX = new Float32Array(capacity)
      prevY = new Float32Array(capacity)
      curX = new Float32Array(capacity)
      curY = new Float32Array(capacity)
      posX = new Float32Array(capacity)
      posY = new Float32Array(capacity)
      thin = new Float32Array(capacity).fill(1)
      seenState = null
      body = new THREE.InstancedMesh(segmentGeometry, bodyMaterial, capacity)
      hull = new THREE.InstancedMesh(hullGeometry, hullMaterial, capacity)
      // The ink hull moves with the body: one set of matrices for both.
      hull.instanceMatrix = body.instanceMatrix
      links = new THREE.InstancedMesh(linkGeometry, bodyMaterial, capacity)
      if (look.glow) {
        glows = new THREE.InstancedMesh(glowGeometry, glowMaterial, capacity)
        glows.renderOrder = 2
      }
      for (const mesh of [body, hull, links, glows]) {
        if (!mesh) continue
        mesh.count = 0
        // The snake roams the whole board; its bounds are never needed for culling.
        mesh.frustumCulled = false
        group.add(mesh)
      }
    },

    head: drawnHead,

    update(state, now, reduced, gulpAge, tickAlpha = 1, squeeze) {
      if (!body || !hull || !links) return
      // Wading, one move is drawn over two ticks.
      const alpha = look.glide ? wadeAlpha(tickAlpha, wadeStep(state)) : tickAlpha
      const cells = state.snake
      const n = Math.min(cells.length, posX.length)
      const t = onTwos(now, FPS)

      // Where each segment is drawn: on its cell, or (gliding) between last tick's cell and this one's.
      if (look.glide) {
        track(state)
        const k = Math.min(1, Math.max(0, alpha))
        for (let i = 0; i < n; i++) {
          const fx = i < prevN ? prevX[i] : cells[i].x
          const fy = i < prevN ? prevY[i] : cells[i].y
          posX[i] = fx + (cells[i].x - fx) * k
          posY[i] = fy + (cells[i].y - fy) * k
        }
      } else {
        for (let i = 0; i < n; i++) {
          posX[i] = cells[i].x
          posY[i] = cells[i].y
        }
      }
      // The squeeze: each segment slides into the crack, head first, narrowing as it goes.
      for (let i = 0; i < n; i++) {
        const t = squeeze ? squeezePull(i, n, squeeze.k) : 0
        if (squeeze) {
          posX[i] += (squeeze.x - posX[i]) * t
          posY[i] += (squeeze.y - posY[i]) * t
        }
        thin[i] = 1 - 0.85 * t
      }
      const ox = (boardW - 1) / 2
      const oy = (boardH - 1) / 2

      // Segments 1..n-1; the head is its own model.
      body.count = hull.count = Math.max(0, n - 1)
      for (let i = 1; i < n; i++) {
        const s = segmentScale(i, n)
        spot.set(posX[i] - ox, 0, posY[i] - oy)
        matrix.compose(spot, quat, scale.set(s * thin[i], s * (0.4 + 0.6 * thin[i]), s * thin[i]))
        body.setMatrixAt(i - 1, matrix)
      }
      body.instanceMatrix.needsUpdate = true

      // A short link between each pair of neighbouring cells, so the blocks read as one snake.
      links.count = Math.max(0, n - 1)
      for (let i = 1; i < n; i++) {
        const s = segmentScale(i, n) * thin[i]
        spot.set((posX[i - 1] + posX[i]) / 2 - ox, 0, (posY[i - 1] + posY[i]) / 2 - oy)
        matrix.compose(spot, quat, scale.set(s, s, s))
        links.setMatrixAt(i - 1, matrix)
      }
      links.instanceMatrix.needsUpdate = true

      drawnHead.x = n > 0 ? posX[0] : 0
      drawnHead.y = n > 0 ? posY[0] : 0
      head.position.set(drawnHead.x - ox, 0, drawnHead.y - oy)
      // Gliding, the head swings round through the first part of the tick.
      head.rotation.y = look.glide ? turnToward(prevYaw, curYaw, Math.min(1, alpha * 2.5)) : YAW[state.dir]

      // A warm glow under the head, sized by its light, and smaller ones along the body.
      if (glows) {
        glows.count = n
        const w = state.wild
        const headSize = GLOW.headBase + GLOW.headPerCell * (w ? w.glow : 3)
        for (let i = 0; i < n; i++) {
          const size = (i === 0 ? headSize : GLOW.bodySize * segmentScale(i, n)) * thin[i]
          spot.set(posX[i] - ox, 0.04, posY[i] - oy)
          matrix.compose(spot, quat, scale.set(size, 1, size))
          glows.setMatrixAt(i, matrix)
          glowColour.setHex(GLOW.colour).multiplyScalar(i === 0 ? GLOW.head : GLOW.body)
          glows.setColorAt(i, glowColour)
        }
        glows.instanceMatrix.needsUpdate = true
        if (glows.instanceColor) glows.instanceColor.needsUpdate = true
      }

      const dead = state.over === 'wall' || state.over === 'self' || state.over === 'hearts'
      // A gulp swells the head for a moment, in two drawings.
      const swell = gulpAge < GULP ? (gulpAge < GULP / 2 ? 1.18 : 1.08) : 1
      const hk = n > 0 ? thin[0] : 1
      head.scale.set(swell * hk, swell * (reduced ? 1 : 1.05) * (0.4 + 0.6 * hk), swell * hk)

      const blinking = !dead && t % BLINK.every < BLINK.length
      for (let i = 0; i < 2; i++) {
        eyes[i].scale.y = blinking ? 0.25 : 1
        pupils[i].visible = !dead && !blinking
        crosses[i].visible = dead
      }

      // The tongue: out for a few drawings, then back in.
      const every = reduced ? TONGUE.everyReduced : TONGUE.every
      const phase = t % every
      const out = !dead && phase < TONGUE.out
      tongue.visible = out
      if (out) tongue.scale.z = phase < TONGUE.out / 3 ? 0.6 : phase < (TONGUE.out * 2) / 3 ? 1 : 0.8
    },

    dispose() {
      drop()
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
