import * as THREE from 'three'
import { CONFIG } from '../config'
import type { ThemeId } from '../sim/types'
import { boxGeometry, flatMaterial, lumpGeometry, prismGeometry } from './parts'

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

export function disposeThemes(): void {
  materials.forEach((material) => material.dispose())
  materials.clear()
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

const GARDEN = {
  bush: 0x4f9f4a,
  bushLight: 0x6fbd5a,
  fence: 0xf6f1e6,
  stem: 0x3f8f3f,
  petals: [0xff5d73, 0xffc83d, 0xffffff, 0xb07cff],
}

/** The garden path: picket fences, bushes and flowers. */
function buildGarden(parent: THREE.Group, z0: number): void {
  const { put, box } = placer(parent, z0)
  const bush = (x: number, z: number, size: number) => {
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
  slabLine: 0xbdb8ad,
  hedge: 0x3f8a46,
  hedgeTop: 0x5aa85a,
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
    // Pavement, with a joint between slabs every 2m.
    box(1.8, 0.1, SCENERY_PERIOD, STREET.pavement, side * (EDGE + 1.05), 0.0, SCENERY_PERIOD / 2)
    for (let z = 0; z < SCENERY_PERIOD; z += 2) box(1.8, 0.11, 0.06, STREET.slabLine, side * (EDGE + 1.05), 0.0, z)
    // A hedge along the back of the pavement, with a gap for a front path.
    const hx = side * (EDGE + 2.4)
    box(0.8, 0.9, 6.5, STREET.hedge, hx, 0.45, 3.5)
    box(0.84, 0.16, 6.5, STREET.hedgeTop, hx, 0.94, 3.5)
    box(0.8, 0.9, 5.5, STREET.hedge, hx, 0.45, 12.5)
    box(0.84, 0.16, 5.5, STREET.hedgeTop, hx, 0.94, 12.5)
  }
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

export const THEMES: Record<ThemeId, Theme> = {
  garden: { sky: 0xa9def5, fog: 0xa9def5, ground: 0x86cf6c, path: 0xe6d3a8, line: 0xcbb480, kerb: 0xb9b3a6, build: buildGarden },
  street: { sky: 0xbfe0ee, fog: 0xbfe0ee, ground: 0x97c97a, path: 0x8e9099, line: 0xffd23f, kerb: 0xe4e0d6, build: buildStreet },
  // Stand-ins until their stages are built: the street and garden in other light.
  junkyard: { sky: 0xd9cdb0, fog: 0xd9cdb0, ground: 0xa48b62, path: 0x8a7a62, line: 0xd8c79a, kerb: 0x7a6d5a, build: buildStreet },
  showroom: { sky: 0xeef1f6, fog: 0xeef1f6, ground: 0xdfe4ea, path: 0xf6f6f2, line: 0xc0c6d0, kerb: 0xb8c0cc, build: buildGarden },
  factory: { sky: 0x8a93a3, fog: 0x8a93a3, ground: 0x5b606b, path: 0x464b55, line: 0xffc83d, kerb: 0xffc83d, build: buildStreet },
}
