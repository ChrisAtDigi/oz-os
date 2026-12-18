import * as THREE from 'three'
import { CONFIG } from '../config'
import type { ThemeId } from '../sim/types'
import { addOutlines, boxGeometry, canvasTexture, flatMaterial, groundGeometry, lumpGeometry, prismGeometry } from './parts'
import { surface, type SurfaceId } from './surfaces'

/**
 * Scenery themes. Each is a palette for the sky, ground and road, and a
 * builder that lays out one stretch of scenery beside the road. The scene
 * keeps a strip of these stretches and builds new ones at the far end, so a
 * change of theme sweeps in from the horizon.
 */
export interface Theme {
  sky: number
  fog: number
  ground: number
  /** The road itself. */
  path: number
  /** The dashes between lanes. */
  line: number
  kerb: number
  /** The hand-drawn surface of the road, and of the ground beside it. */
  road: SurfaceId
  field: SurfaceId
  /** Lay one stretch of `SCENERY_PERIOD` metres into `parent`, from z = z0 running away to z0 - period. */
  build(parent: THREE.Group, z0: number): void
}

/** Scenery repeats every this many metres. */
export const SCENERY_PERIOD = 16

const ROAD_WIDTH = CONFIG.lanes * CONFIG.laneWidth
const EDGE = ROAD_WIDTH / 2 + 0.35

/**
 * Scenery is rebuilt every few seconds as it scrolls, so its materials are
 * made once per colour and shared. `disposeThemes` frees them.
 */
const materials = new Map<number, THREE.MeshToonMaterial>()
function shade(colour: number): THREE.MeshToonMaterial {
  let material = materials.get(colour)
  if (!material) {
    material = flatMaterial(colour)
    material.userData.shared = true
    materials.set(colour, material)
  }
  return material
}

/** The chain-link mesh: a diamond lattice drawn once on a canvas and repeated along the fence. */
let chainLink: THREE.MeshBasicMaterial | null = null
function chainLinkMaterial(): THREE.MeshBasicMaterial {
  if (!chainLink) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')!
    ctx.lineCap = 'round'
    const diamond = (colour: string, width: number) => {
      ctx.strokeStyle = colour
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(0, 32)
      ctx.lineTo(32, 0)
      ctx.lineTo(64, 32)
      ctx.lineTo(32, 64)
      ctx.closePath()
      ctx.stroke()
    }
    diamond('#1f1a24', 7)
    diamond('#b8bec8', 3)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    // One diamond every half metre along a stretch, three and a bit up the fence.
    texture.repeat.set(SCENERY_PERIOD / 0.5, 1.6 / 0.5)
    chainLink = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })
    chainLink.userData.shared = true
  }
  return chainLink
}

/**
 * Metres of road or ground one repeat of each surface covers. Scenery pieces
 * are a whole `SCENERY_PERIOD` long, so each of these divides it, and
 * neighbouring stretches join without a seam.
 */
export const SURFACE_METRES: Record<SurfaceId, number> = {
  cobbles: 3.6,
  tarmac: 4,
  flagstones: 2,
  tiles: 3.2,
  grass: 4,
  verge: 2,
  cracks: 6,
}

/** Each surface is drawn once; every use is a copy sharing the one drawing (and one upload to the GPU). */
const drawings = new Map<SurfaceId, THREE.CanvasTexture>()
const copies: THREE.Texture[] = []
function drawing(id: SurfaceId): THREE.CanvasTexture {
  let texture = drawings.get(id)
  if (!texture) {
    const art = surface(id, 1)
    texture = canvasTexture(art.size, (ctx) => art.draw(ctx))
    drawings.set(id, texture)
  }
  return texture
}
function copyOf(id: SurfaceId): THREE.Texture {
  const texture = drawing(id).clone()
  copies.push(texture)
  return texture
}

/**
 * A copy of a surface for one of the scene's long, still pieces (the road, the
 * ground), which the scene repeats and scrolls itself. One per use and surface.
 */
const scrolling = new Map<string, THREE.Texture>()
export function scrollingSurface(use: 'road' | 'field', id: SurfaceId): THREE.Texture {
  const key = `${use}:${id}`
  let texture = scrolling.get(key)
  if (!texture) {
    texture = copyOf(id)
    scrolling.set(key, texture)
  }
  return texture
}

/**
 * A cel-shaded material for scenery that rides a stretch, painted with a
 * surface repeated `across` times over its width and `along` times down its
 * length (negative `across` mirrors it). Shared like the plain colours.
 */
const surfaced = new Map<string, THREE.MeshToonMaterial>()
function painted(id: SurfaceId, colour: number, across: number, along: number, cut = false): THREE.MeshToonMaterial {
  const key = `${id}:${colour}:${across}:${along}`
  let material = surfaced.get(key)
  if (!material) {
    const map = copyOf(id)
    map.repeat.set(across, along)
    material = flatMaterial(colour)
    material.map = map
    // A torn edge is cut out, never blended, so it sorts like anything solid.
    if (cut) material.alphaTest = 0.5
    material.userData.shared = true
    surfaced.set(key, material)
  }
  return material
}

export function disposeThemes(): void {
  materials.forEach((material) => material.dispose())
  materials.clear()
  surfaced.forEach((material) => material.dispose())
  surfaced.clear()
  for (const texture of copies) texture.dispose()
  copies.length = 0
  scrolling.clear()
  drawings.forEach((texture) => texture.dispose())
  drawings.clear()
  chainLink?.map?.dispose()
  chainLink?.dispose()
  chainLink = null
}

/** A placer for one stretch: positions are measured from its near end, away from the camera. */
function placer(parent: THREE.Group, z0: number) {
  const put = (geometry: THREE.BufferGeometry, colour: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, shade(colour))
    mesh.position.set(x, y, z0 - z)
    parent.add(mesh)
    return mesh
  }
  const box = (w: number, h: number, d: number, colour: number, x: number, y: number, z: number) =>
    put(boxGeometry(w, h, d), colour, x, y, z)
  return { put, box }
}

/** How far out from its torn edge a verge runs. */
const VERGE_WIDTH = 1

/**
 * A strip of torn-edged grass down both sides of a stretch, its ragged lip
 * `inner` metres out from the middle of the road and facing it, at height `y`.
 */
function verge(parent: THREE.Group, z0: number, inner: number, y: number, colour: number): void {
  for (const side of [-1, 1]) {
    // The lip is drawn on the texture's left; mirror it on the left of the road so it always faces in.
    const material = painted('verge', colour, side, SCENERY_PERIOD / SURFACE_METRES.verge, true)
    const mesh = new THREE.Mesh(groundGeometry(VERGE_WIDTH, SCENERY_PERIOD), material)
    mesh.position.set(side * (inner + VERGE_WIDTH / 2), y, z0 - SCENERY_PERIOD / 2)
    mesh.userData.noOutline = true
    parent.add(mesh)
  }
}

const GARDEN = {
  bush: 0x4f9f4a,
  bushLight: 0x6fbd5a,
  bushDark: 0x356f39,
  grass: 0x86cf6c,
  fence: 0xf6f1e6,
  stem: 0x3f8f3f,
  petals: [0xff5d73, 0xffc83d, 0xffffff, 0xb07cff],
}

/** The garden path: picket fences, bushes and flowers. */
function buildGarden(parent: THREE.Group, z0: number): void {
  const { put, box } = placer(parent, z0)
  // Three tones: a dark lump low at the back, the mid body, and a light lump catching the sun.
  const bush = (x: number, z: number, size: number) => {
    put(lumpGeometry(0.7), GARDEN.bushDark, x - size * 0.45, size * 0.3, z - 0.35).scale.setScalar(size * 0.75)
    put(lumpGeometry(0.7), GARDEN.bush, x, size * 0.45, z).scale.setScalar(size)
    put(lumpGeometry(0.7), GARDEN.bushLight, x + size * 0.5, size * 0.3, z + 0.3).scale.setScalar(size * 0.65)
  }
  const flower = (x: number, z: number, colour: number) => {
    box(0.06, 0.5, 0.06, GARDEN.stem, x, 0.25, z)
    box(0.26, 0.2, 0.26, colour, x, 0.56, z)
  }
  // A picket fence down both sides: posts every 2m joined by a rail.
  for (const side of [-1, 1]) {
    const x = side * (EDGE + 2.6)
    for (let z = 0; z < SCENERY_PERIOD; z += 2) box(0.16, 0.9, 0.16, GARDEN.fence, x, 0.45, z)
    box(0.08, 0.12, SCENERY_PERIOD, GARDEN.fence, x, 0.62, SCENERY_PERIOD / 2 - 1)
  }
  verge(parent, z0, EDGE + 0.05, 0.155, GARDEN.grass)
  bush(-(EDGE + 1.3), 2.5, 1.1)
  bush(EDGE + 1.5, 9, 1.35)
  bush(-(EDGE + 1.6), 12.5, 0.9)
  const [red, yellow, white, purple] = GARDEN.petals
  flower(EDGE + 0.7, 1.5, red)
  flower(EDGE + 1.2, 2.2, yellow)
  flower(EDGE + 0.8, 4.4, white)
  flower(-(EDGE + 0.7), 6.5, purple)
  flower(-(EDGE + 1.3), 7.3, red)
  flower(-(EDGE + 0.6), 8.6, yellow)
  flower(EDGE + 0.9, 13.5, purple)
  flower(EDGE + 0.5, 14.6, white)
}

const STREET = {
  pavement: 0xd8d4cb,
  hedge: 0x3f8a46,
  hedgeTop: 0x5aa85a,
  hedgeDark: 0x2f6f37,
  hedgeLight: 0x6fbd5a,
  grass: 0x97c97a,
  pole: 0x4a4f5c,
  lamp: 0xffe27a,
  letterbox: 0x3d6fd6,
  letterboxSlot: 0x1f1a24,
  walls: [0xf2c6a0, 0xb9d7f0, 0xf4e3a1],
  roof: 0xc2564b,
  door: 0x6b4a33,
  window: 0x9fd3f0,
}

/** The suburban street: pavements, hedges, lamp posts, letterboxes and little houses behind. */
function buildStreet(parent: THREE.Group, z0: number): void {
  const { put, box } = placer(parent, z0)
  for (const side of [-1, 1]) {
    // Pavement: running-bond flagstones, two slabs across.
    const pavement = new THREE.Mesh(
      boxGeometry(1.8, 0.1, SCENERY_PERIOD),
      painted('flagstones', STREET.pavement, 1, SCENERY_PERIOD / SURFACE_METRES.flagstones)
    )
    pavement.position.set(side * (EDGE + 1.05), 0, z0 - SCENERY_PERIOD / 2)
    parent.add(pavement)
    // A hedge along the back of the pavement, with a gap for a front path: dark at its foot,
    // mid in the body, light along the top with a few lumps sprouting from it.
    const hx = side * (EDGE + 2.4)
    for (const [length, z] of [
      [6.5, 3.5],
      [5.5, 12.5],
    ]) {
      box(0.86, 0.2, length, STREET.hedgeDark, hx, 0.1, z)
      box(0.8, 0.9, length, STREET.hedge, hx, 0.45, z)
      box(0.84, 0.16, length, STREET.hedgeTop, hx, 0.94, z)
      put(lumpGeometry(0.32), STREET.hedgeLight, hx, 1.0, z - length * 0.25).scale.set(1, 0.6, 1.4)
      put(lumpGeometry(0.32), STREET.hedgeLight, hx, 1.0, z + length * 0.2).scale.set(1, 0.6, 1.2)
    }
  }
  // Grass beyond the pavement, its torn lip over the pavement's outer edge.
  verge(parent, z0, EDGE + 1.85, 0.06, STREET.grass)
  // Lamp posts, one each side, staggered.
  const lamp = (side: number, z: number) => {
    const x = side * (EDGE + 0.45)
    put(prismGeometry(0.07, 0.09, 3, 6), STREET.pole, x, 1.5, z)
    box(0.7, 0.08, 0.1, STREET.pole, x - side * 0.3, 2.95, z)
    box(0.3, 0.16, 0.24, STREET.lamp, x - side * 0.6, 2.86, z)
  }
  lamp(-1, 3)
  lamp(1, 11)
  // A letterbox on a post by the front path.
  const lx = EDGE + 1.6
  box(0.1, 0.8, 0.1, STREET.pole, lx, 0.4, 8.2)
  box(0.36, 0.3, 0.5, STREET.letterbox, lx, 0.9, 8.2)
  box(0.04, 0.05, 0.26, STREET.letterboxSlot, lx - 0.19, 0.95, 8.2)
  // A house set back on each side.
  const house = (side: number, z: number, wall: number) => {
    const x = side * (EDGE + 5.5)
    box(4, 2.4, 4, wall, x, 1.2, z)
    const roof = put(prismGeometry(0.01, 3.1, 1.6, 4), STREET.roof, x, 3.2, z)
    roof.rotation.y = Math.PI / 4
    box(0.1, 1.2, 0.7, STREET.door, x - side * 2, 0.6, z)
    box(0.1, 0.6, 0.7, STREET.window, x - side * 2, 1.5, z - 1.2)
    box(0.1, 0.6, 0.7, STREET.window, x - side * 2, 1.5, z + 1.2)
  }
  house(1, 8.5, STREET.walls[0])
  house(-1, 4, STREET.walls[1])
  house(-1, 13, STREET.walls[2])
}

const JUNK = {
  tyre: 0x2b2a30,
  hub: 0x8d97a6,
  post: 0x6b6f78,
  rust: 0xb0643a,
  rustDark: 0x7f4428,
  steel: 0x9aa3ad,
  paint: [0x5c8a86, 0xd9b44a, 0xc2564b],
  weeds: 0x7f9a4a,
}

/** The junkyard: a chain-link fence, stacks of old tyres and heaps of scrap beside a dirt road. */
function buildJunkyard(parent: THREE.Group, z0: number): void {
  const { put, box } = placer(parent, z0)
  // The fence down both sides: posts every 4m, a top rail, and the mesh between.
  for (const side of [-1, 1]) {
    const x = side * (EDGE + 3.2)
    for (let z = 0; z < SCENERY_PERIOD; z += 4) put(prismGeometry(0.06, 0.07, 1.8, 6), JUNK.post, x, 0.9, z)
    put(prismGeometry(0.04, 0.04, SCENERY_PERIOD, 6), JUNK.post, x, 1.78, SCENERY_PERIOD / 2).rotation.x = Math.PI / 2
    const mesh = new THREE.Mesh(boxGeometry(0.02, 1.6, SCENERY_PERIOD), chainLinkMaterial())
    mesh.position.set(x, 0.9, z0 - SCENERY_PERIOD / 2)
    parent.add(mesh)
  }
  // A stack of tyres: flat faceted rings with a pale hub showing through the top one.
  const tyres = (x: number, z: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const tyre = put(prismGeometry(0.46, 0.46, 0.26, 9), JUNK.tyre, x + (i % 2) * 0.06, 0.13 + i * 0.27, z)
      tyre.rotation.y = i * 0.4
    }
    put(prismGeometry(0.2, 0.2, 0.04, 9), JUNK.hub, x + ((count - 1) % 2) * 0.06, count * 0.27 + 0.01, z)
  }
  // A heap of scrap: tilted panels and a drum, with a weed or two.
  const scrap = (x: number, z: number, flip: number) => {
    box(1.4, 0.5, 1.1, JUNK.rustDark, x, 0.25, z).rotation.y = 0.3 * flip
    box(1.1, 0.12, 0.9, JUNK.paint[0], x - 0.2 * flip, 0.62, z + 0.1).rotation.set(0.25, 0.5, 0.35 * flip)
    box(0.9, 0.1, 0.6, JUNK.steel, x + 0.35 * flip, 0.78, z - 0.25).rotation.set(-0.3, 1.1, -0.2 * flip)
    const drum = put(prismGeometry(0.28, 0.28, 0.8, 8), JUNK.rust, x - 0.6 * flip, 0.28, z - 0.55)
    drum.rotation.set(Math.PI / 2, 0, 0.6 * flip)
    box(0.5, 0.45, 0.5, JUNK.paint[1], x + 0.55 * flip, 0.22, z + 0.55).rotation.y = 0.7
    put(lumpGeometry(0.22), JUNK.weeds, x - 0.75 * flip, 0.12, z + 0.6)
  }
  tyres(-(EDGE + 1.3), 2.5, 4)
  tyres(-(EDGE + 1.9), 3.4, 2)
  tyres(EDGE + 1.4, 11, 3)
  scrap(EDGE + 1.9, 5, 1)
  scrap(-(EDGE + 2), 10.5, -1)
  // A dented car door leaning on the fence, and a lost hubcap by the road.
  const door = box(1.3, 0.8, 0.1, JUNK.paint[2], EDGE + 2.9, 0.42, 14)
  door.rotation.set(0, Math.PI / 2, -0.25)
  put(prismGeometry(0.22, 0.24, 0.05, 8), JUNK.steel, -(EDGE + 0.8), 0.03, 7)
  put(lumpGeometry(0.2), JUNK.weeds, EDGE + 0.9, 0.1, 1.5)
  put(lumpGeometry(0.16), JUNK.weeds, -(EDGE + 0.7), 0.08, 13.5)
}

const SHOWROOM = {
  plinth: 0xffffff,
  plinthTop: 0xe4e8ee,
  tag: 0xffd23f,
  tagInk: 0x1f1a24,
  string: 0x6b6f78,
  walls: [0xffc7d6, 0xbfe6ff, 0xfff0b3],
  stripe: 0xff6f61,
  goods: [0x9fd3f0, 0xf2c6a0, 0xb07cff, 0x6fbd5a],
  dark: 0x2a2f3a,
}

/** The appliance showroom: a tiled floor, white display plinths with goods and price tags, bright walls. */
function buildShowroom(parent: THREE.Group, z0: number): void {
  const { box } = placer(parent, z0)
  for (const side of [-1, 1]) {
    // A bright wall at the back of each side, with a stripe along it.
    const wx = side * (EDGE + 5.2)
    box(0.3, 3.2, SCENERY_PERIOD, SHOWROOM.walls[side < 0 ? 0 : 1], wx, 1.6, SCENERY_PERIOD / 2)
    box(0.34, 0.3, SCENERY_PERIOD, SHOWROOM.stripe, wx, 1.1, SCENERY_PERIOD / 2)
  }
  /** A plinth with something on show and its price tag hanging off the front. */
  const plinth = (side: number, z: number, item: number) => {
    const x = side * (EDGE + 2.2)
    box(1.3, 0.7, 1.3, SHOWROOM.plinth, x, 0.35, z)
    box(1.4, 0.08, 1.4, SHOWROOM.plinthTop, x, 0.72, z)
    const colour = SHOWROOM.goods[item % SHOWROOM.goods.length]
    // The goods: a little boxy appliance of one kind or another, with a dark window.
    if (item % 2 === 0) {
      box(0.8, 0.5, 0.55, colour, x, 1.01, z)
      box(0.45, 0.32, 0.04, SHOWROOM.dark, x - 0.08, 1.01, z - 0.29)
    } else {
      box(0.5, 0.9, 0.5, colour, x, 1.21, z)
      box(0.52, 0.04, 0.04, SHOWROOM.dark, x, 1.35, z - 0.26)
    }
    // The tag: a yellow card on a string, with a line of "price" on it.
    const tx = x - side * 0.66
    box(0.02, 0.24, 0.02, SHOWROOM.string, tx, 0.62, z - 0.3)
    const tag = box(0.06, 0.32, 0.46, SHOWROOM.tag, tx, 0.4, z - 0.3)
    tag.rotation.x = 0.12
    box(0.07, 0.05, 0.3, SHOWROOM.tagInk, tx, 0.44, z - 0.3)
    box(0.07, 0.04, 0.18, SHOWROOM.tagInk, tx, 0.34, z - 0.36)
  }
  plinth(-1, 3, 0)
  plinth(1, 6, 1)
  plinth(-1, 10, 3)
  plinth(1, 13.5, 2)
}

const FACTORY = {
  stripe: 0xffc83d,
  stripeDark: 0x1f1a24,
  roller: 0x8d97a6,
  frame: 0x4a4f5c,
  pipe: [0x5c8a86, 0xc2564b, 0x9aa3ad],
  machine: 0x6b7280,
  machineDark: 0x3b3f4a,
  light: 0xff6f61,
  lamp: 0x6fbd5a,
}

/** The factory: conveyor edges of rollers, yellow-and-black warning stripes, pipes overhead and machines behind. */
function buildFactory(parent: THREE.Group, z0: number): void {
  const { put, box } = placer(parent, z0)
  for (const side of [-1, 1]) {
    // The conveyor's edge: a steel frame with rollers along it.
    const fx = side * (EDGE + 0.4)
    box(0.5, 0.18, SCENERY_PERIOD, SHOWROOM.dark, fx, 0.09, SCENERY_PERIOD / 2)
    for (let z = 0.5; z < SCENERY_PERIOD; z += 1) {
      put(prismGeometry(0.09, 0.09, 0.5, 6), FACTORY.roller, fx, 0.22, z).rotation.z = Math.PI / 2
    }
    // A strip of warning stripes on the floor beyond it.
    const sx = side * (EDGE + 1.1)
    for (let z = 0; z < SCENERY_PERIOD; z += 0.8) {
      const stripe = box(0.5, 0.04, 0.34, z % 1.6 < 0.8 ? FACTORY.stripe : FACTORY.stripeDark, sx, 0.02, z)
      stripe.rotation.y = 0.5
    }
    // Pipes along the side on legs, one fat and one thin.
    const px = side * (EDGE + 2.4)
    for (let z = 2; z < SCENERY_PERIOD; z += 6) box(0.14, 1.6, 0.14, FACTORY.frame, px, 0.8, z)
    put(prismGeometry(0.2, 0.2, SCENERY_PERIOD, 8), FACTORY.pipe[side < 0 ? 0 : 1], px, 1.6, SCENERY_PERIOD / 2).rotation.x =
      Math.PI / 2
    put(prismGeometry(0.09, 0.09, SCENERY_PERIOD, 6), FACTORY.pipe[2], px + side * 0.3, 1.25, SCENERY_PERIOD / 2).rotation.x =
      Math.PI / 2
  }
  /** A big machine behind the pipes: a block with a dark hatch, a blinking light and a chimney stack. */
  const machine = (side: number, z: number) => {
    const x = side * (EDGE + 4.6)
    box(2.4, 2.6, 3, FACTORY.machine, x, 1.3, z)
    box(0.06, 1, 1.2, FACTORY.machineDark, x - side * 1.21, 1, z)
    box(0.1, 0.22, 0.22, FACTORY.light, x - side * 1.22, 2.1, z - 0.9)
    box(0.1, 0.22, 0.22, FACTORY.lamp, x - side * 1.22, 2.1, z - 0.5)
    put(prismGeometry(0.26, 0.3, 1.6, 6), FACTORY.machineDark, x + side * 0.5, 3.4, z + 0.6)
    // Hazard stripes along its base.
    for (let i = 0; i < 4; i++) box(0.04, 0.24, 0.6, i % 2 ? FACTORY.stripeDark : FACTORY.stripe, x - side * 1.22, 0.14, z - 1.05 + i * 0.7)
  }
  machine(-1, 4)
  machine(1, 11)
}

export const THEMES: Record<ThemeId, Theme> = {
  garden: { sky: 0xa9def5, fog: 0xa9def5, ground: 0x86cf6c, path: 0xe6d3a8, line: 0xcbb480, kerb: 0xb9b3a6, road: 'cobbles', field: 'grass', build: buildGarden },
  street: { sky: 0xbfe0ee, fog: 0xbfe0ee, ground: 0x97c97a, path: 0x8e9099, line: 0xffd23f, kerb: 0xe4e0d6, road: 'tarmac', field: 'grass', build: buildStreet },
  junkyard: { sky: 0xe3d3ae, fog: 0xe3d3ae, ground: 0xa88d5f, path: 0x9a7b55, line: 0x7d6244, kerb: 0x6d5f4b, road: 'cracks', field: 'cracks', build: buildJunkyard },
  showroom: { sky: 0xf3e9f7, fog: 0xf3e9f7, ground: 0xe8ecf1, path: 0xfbfbf7, line: 0xc0c6d0, kerb: 0xb8c0cc, road: 'tiles', field: 'tiles', build: buildShowroom },
  factory: { sky: 0x8a93a3, fog: 0x8a93a3, ground: 0x4f545e, path: 0x3c4049, line: 0xffc83d, kerb: 0xffc83d, road: 'cracks', field: 'cracks', build: buildFactory },
}

/** The dark inside of a hole, its ink rim, and the far wall that faces the camera. */
const HOLE = { ink: 0x1f1a24, inside: 0x2e2433, wall: 0x4f4256, seam: 0xff8a2a }
const holeMaterials = new Map<number, THREE.MeshBasicMaterial>()
function holeFlat(colour: number): THREE.MeshBasicMaterial {
  let material = holeMaterials.get(colour)
  if (!material) {
    material = new THREE.MeshBasicMaterial({ color: colour })
    material.userData.shared = true
    holeMaterials.set(colour, material)
  }
  return material
}

/** How wide a hole is across its lane. */
const HOLE_WIDTH = CONFIG.laneWidth * 0.78

function holeRandom(seed: number): () => number {
  let s = seed * 9301 + 49297
  return () => (s = (s * 9301 + 49297) % 233280) / 233280
}

/** An outline as points (x across, y along the road away from the camera), lumpy unless `square`. */
function holeOutline(width: number, length: number, square: boolean, seed: number): THREE.Vector2[] {
  if (square) {
    const w = width / 2
    return [new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, length), new THREE.Vector2(-w, length)]
  }
  const rand = holeRandom(seed)
  // Jagged: every other point bites in, so the rim reads as broken rather than round.
  return Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2
    const wobble = i % 2 ? 0.76 + rand() * 0.1 : 0.92 + rand() * 0.1
    return new THREE.Vector2((Math.cos(angle) * width * wobble) / 2, length / 2 + (Math.sin(angle) * length * wobble) / 2)
  })
}

/** A flat shape on the road made from `points`, grown by `grow` from its centre. Owned by the hole. */
function flatShape(points: THREE.Vector2[], grow: number, colour: number, y: number): THREE.Mesh {
  const centre = points.reduce((sum, p) => sum.add(p), new THREE.Vector2()).divideScalar(points.length)
  const shape = new THREE.Shape(points.map((p) => p.clone().sub(centre).multiplyScalar(grow).add(centre)))
  const geometry = new THREE.ShapeGeometry(shape)
  geometry.userData.owned = true
  const mesh = new THREE.Mesh(geometry, holeFlat(colour))
  // Shapes are drawn in x, y; lying flat, y runs up the road (away from the camera, -z).
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  return mesh
}

/**
 * A hole in the road, dressed for `theme`: a dark recess with an ink rim and a
 * lighter far wall, plus the theme's touch. Its near edge is at z = 0 and it runs
 * `length` metres away from the camera. Free it with `disposeHole`.
 */
export function buildHole(theme: ThemeId, length: number, seed: number): THREE.Group {
  const group = new THREE.Group()
  const { put, box } = placer(group, 0)
  const square = theme === 'showroom' || theme === 'factory'
  const width = theme === 'factory' ? CONFIG.laneWidth * 0.96 : HOLE_WIDTH
  const outline = holeOutline(width, length, square, seed)
  group.add(flatShape(outline, 1.1, HOLE.ink, 0.035))
  // Junkyard craters and factory gaps glow along a seam inside the rim, like something hot below.
  if (theme === 'junkyard' || theme === 'factory') group.add(flatShape(outline, 1.05, HOLE.seam, 0.0375))
  group.add(flatShape(outline, 1, HOLE.inside, 0.04))
  if (!square) {
    // Short cracks radiating from the rim into the road: thin ink wedges from a few of the points that stick out.
    const rand = holeRandom(seed + 17)
    const middle = new THREE.Vector2(0, length / 2)
    outline.forEach((p, i) => {
      if (i % 2 || rand() < 0.45) return
      const out = p.clone().sub(middle).normalize()
      const across = new THREE.Vector2(-out.y, out.x).multiplyScalar(0.05)
      const reach = 0.22 + rand() * 0.25
      const bend = across.clone().multiplyScalar((rand() - 0.5) * 4)
      group.add(
        flatShape([p.clone().add(across), p.clone().sub(across), p.clone().addScaledVector(out, reach).add(bend)], 1, HOLE.ink, 0.036)
      )
    })
  }
  // The far wall: the inside face the camera looks down onto, a band across the back.
  const wall = outline.map((p) => new THREE.Vector2(p.x * 0.92, length - (length - p.y) * 0.28))
  group.add(flatShape(wall, 1, HOLE.wall, 0.045))

  if (theme === 'garden') {
    // A molehill: a heap of turned earth at the far side.
    for (const [x, y, z, r] of [
      [0, 0.18, length + 0.25, 0.42],
      [-0.4, 0.1, length + 0.05, 0.26],
      [0.42, 0.1, length + 0.1, 0.24],
    ]) put(lumpGeometry(r), 0x8a5a33, x, y, z).scale.set(1, 0.6, 1)
  } else if (theme === 'street') {
    // A pothole: broken tarmac round the edge.
    for (const [x, z, turn] of [
      [-0.7, 0.2, 0.4],
      [0.75, length - 0.1, -0.6],
      [0.2, length + 0.15, 0.2],
    ]) box(0.24, 0.06, 0.18, 0x6f7280, x, 0.03, z).rotation.y = turn
  } else if (theme === 'junkyard') {
    // A crater: a churned rim of earth all round.
    outline.forEach((p, i) => {
      if (i % 2) return
      put(lumpGeometry(0.2), i % 4 ? 0x7d6244 : 0x9a7b55, p.x * 1.15, 0.06, p.y + (p.y - length / 2) * 0.15).scale.set(1, 0.5, 1)
    })
  } else if (theme === 'showroom') {
    // An open trapdoor: the tiled lid stands up on its hinge at the far edge.
    const lid = box(width, 0.06, length * 0.7, 0xdfe4ea, 0, 0.3, length + 0.02)
    lid.rotation.x = -1.2
    box(0.16, 0.04, 0.16, 0xc0c6d0, 0, 0.32, length + 0.02)
  } else {
    // A gap in the conveyor: warning stripes along both edges.
    for (const z of [-0.05, length + 0.05]) {
      for (let i = 0; i < 6; i++) {
        box(width / 6, 0.05, 0.14, i % 2 ? 0x1f1a24 : 0xffc83d, -width / 2 + (i + 0.5) * (width / 6), 0.04, z)
      }
    }
  }
  addOutlines(group, 0.03)
  return group
}

/** Free what a hole owns. Its toon pieces share the theme's materials and geometry. */
export function disposeHole(group: THREE.Group): void {
  group.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (mesh.isMesh && mesh.geometry.userData.owned) mesh.geometry.dispose()
  })
}

export function disposeHoleMaterials(): void {
  holeMaterials.forEach((material) => material.dispose())
  holeMaterials.clear()
}
