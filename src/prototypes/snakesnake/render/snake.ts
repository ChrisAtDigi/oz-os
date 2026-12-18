import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { addOutlines, flatMaterial } from '../../appliance-defiance/render/parts'
import { onTwos } from '../../appliance-defiance/render/timing'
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
  /** Pose the snake. `gulpAge` is seconds since it last ate (Infinity if not lately). */
  update(state: GameState, now: number, reduced: boolean, gulpAge: number): void
  dispose(): void
}

/** How big segment `i` of `n` is drawn (0 is the head, which is not tapered). */
export function segmentScale(i: number, n: number): number {
  const fromTail = n - 1 - i
  return i > 0 && fromTail < TAPER.length ? TAPER[fromTail] : 1
}

export function createSnake(): SnakeModel {
  const group = new THREE.Group()
  const geometries: THREE.BufferGeometry[] = []
  const own = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g)
  const bodyMaterial = flatMaterial(SNAKE_COLOURS.body)
  const headMaterial = flatMaterial(SNAKE_COLOURS.head)
  const eyeMaterial = flatMaterial(SNAKE_COLOURS.eye)
  const pupilMaterial = flatMaterial(SNAKE_COLOURS.pupil)
  // The instanced body's ink hull is its own; the head's parts use the shared ink through addOutlines.
  const hullMaterial = new THREE.MeshBasicMaterial({ color: 0x1f1a24, side: THREE.BackSide })
  const materials = [bodyMaterial, headMaterial, eyeMaterial, pupilMaterial, hullMaterial]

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
  let boardW = 0
  let boardH = 0
  const matrix = new THREE.Matrix4()
  const scale = new THREE.Vector3()
  const spot = new THREE.Vector3()
  const quat = new THREE.Quaternion()

  const place = (c: Cell, target: THREE.Vector3) => target.set(c.x - (boardW - 1) / 2, 0, c.y - (boardH - 1) / 2)

  function drop() {
    for (const mesh of [body, hull, links]) if (mesh) (group.remove(mesh), mesh.dispose())
    body = hull = links = null
  }

  return {
    group,

    resize(w, h) {
      drop()
      boardW = w
      boardH = h
      const capacity = w * h
      body = new THREE.InstancedMesh(segmentGeometry, bodyMaterial, capacity)
      hull = new THREE.InstancedMesh(hullGeometry, hullMaterial, capacity)
      // The ink hull moves with the body: one set of matrices for both.
      hull.instanceMatrix = body.instanceMatrix
      links = new THREE.InstancedMesh(linkGeometry, bodyMaterial, capacity)
      for (const mesh of [body, hull, links]) {
        mesh.count = 0
        // The snake roams the whole board; its bounds are never needed for culling.
        mesh.frustumCulled = false
        group.add(mesh)
      }
    },

    update(state, now, reduced, gulpAge) {
      if (!body || !hull || !links) return
      const cells = state.snake
      const n = cells.length
      const t = onTwos(now, FPS)

      // Segments 1..n-1; the head is its own model.
      body.count = hull.count = Math.max(0, n - 1)
      for (let i = 1; i < n; i++) {
        const s = segmentScale(i, n)
        place(cells[i], spot)
        matrix.compose(spot, quat, scale.set(s, s, s))
        body.setMatrixAt(i - 1, matrix)
      }
      body.instanceMatrix.needsUpdate = true

      // A short link between each pair of neighbouring cells, so the blocks read as one snake.
      links.count = Math.max(0, n - 1)
      for (let i = 1; i < n; i++) {
        const a = cells[i - 1]
        const b = cells[i]
        const s = segmentScale(i, n)
        spot.set((a.x + b.x) / 2 - (boardW - 1) / 2, 0, (a.y + b.y) / 2 - (boardH - 1) / 2)
        matrix.compose(spot, quat, scale.set(s, s, s))
        links.setMatrixAt(i - 1, matrix)
      }
      links.instanceMatrix.needsUpdate = true

      place(cells[0], head.position)
      head.rotation.y = YAW[state.dir]

      const dead = state.over === 'wall' || state.over === 'self'
      // A gulp swells the head for a moment, in two drawings.
      const swell = gulpAge < GULP ? (gulpAge < GULP / 2 ? 1.18 : 1.08) : 1
      head.scale.set(swell, swell * (reduced ? 1 : 1.05), swell)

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
