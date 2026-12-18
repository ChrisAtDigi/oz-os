import * as THREE from 'three'

/**
 * Building blocks for the low-poly cast. Every character is assembled from
 * these, so a new character is a short recipe of parts.
 *
 * The look is cel-shaded: light falls in a few hard bands instead of a smooth
 * gradient, and characters carry a dark ink outline, as in recent films that
 * mix 3D models with a hand-drawn finish.
 *
 * Geometries are shared through a cache (many toasters, one set of boxes).
 * Materials belong to whoever made them, so one character can flash white
 * without the others doing the same. Anything shared is marked so
 * `disposeAll` leaves it for `disposeShared`.
 */

/** Brightness of each band of light, darkest first. */
const LIGHT_BANDS = [110, 190, 255]
/** Ink outline thickness, in metres. */
const OUTLINE = 0.035
const INK = 0x1f1a24

const geometries = new Map<string, THREE.BufferGeometry>()
let bands: THREE.DataTexture | null = null
let ink: THREE.MeshBasicMaterial | null = null

function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geometry = geometries.get(key)
  if (!geometry) {
    geometry = make()
    geometry.computeBoundingBox()
    geometries.set(key, geometry)
  }
  return geometry
}

function lightBands(): THREE.DataTexture {
  if (!bands) {
    bands = new THREE.DataTexture(new Uint8Array(LIGHT_BANDS), LIGHT_BANDS.length, 1, THREE.RedFormat)
    // Nearest filtering is what makes the bands hard-edged.
    bands.minFilter = THREE.NearestFilter
    bands.magFilter = THREE.NearestFilter
    bands.generateMipmaps = false
    bands.needsUpdate = true
  }
  return bands
}

function inkMaterial(): THREE.MeshBasicMaterial {
  if (!ink) {
    // The hull trick: draw only the back faces of a slightly larger copy, in ink.
    ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })
    ink.userData.shared = true
  }
  return ink
}

export function boxGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  return cached(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d))
}

/** A cylinder with few sides, so its facets show. Its axis is y. */
export function prismGeometry(radiusTop: number, radiusBottom: number, height: number, sides: number): THREE.BufferGeometry {
  return cached(
    `prism:${radiusTop}:${radiusBottom}:${height}:${sides}`,
    () => new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides)
  )
}

/** A faceted lump, for bushes. */
export function lumpGeometry(radius: number): THREE.BufferGeometry {
  return cached(`lump:${radius}`, () => new THREE.IcosahedronGeometry(radius, 0))
}

/** A flat rectangle lying on the ground, `w` across and `d` along the road, facing up. */
export function groundGeometry(w: number, d: number): THREE.BufferGeometry {
  return cached(`ground:${w}:${d}`, () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2))
}

/** Anisotropic filtering at most this strong: enough for a road seen at a slant, cheap on phones. */
const MAX_ANISOTROPY = 4

/**
 * A texture drawn once in code on a `size` x `size` canvas (a power of two, so
 * it mipmaps and repeats), wrapping both ways. Whoever makes it disposes it.
 */
export function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = MAX_ANISOTROPY
  return texture
}

/** A cel-shaded material: flat facets, lit in hard bands. */
export function flatMaterial(colour: number): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color: colour, gradientMap: lightBands() })
}

/** A cel-shaded box with its origin at its centre. */
export function block(w: number, h: number, d: number, colour: number): THREE.Mesh {
  return new THREE.Mesh(boxGeometry(w, h, d), flatMaterial(colour))
}

/**
 * A box hanging from a pivot at its top, so rotating the returned group
 * swings it like an arm or a leg. The box is `group.children[0]`.
 */
export function limb(w: number, h: number, d: number, colour: number): THREE.Group {
  const group = new THREE.Group()
  const mesh = block(w, h, d, colour)
  mesh.position.y = -h / 2
  group.add(mesh)
  return group
}

/**
 * Give every cel-shaded mesh under `root` an ink outline of the same
 * thickness whatever its size. Call once, after the model is built.
 */
export function addOutlines(root: THREE.Object3D, thickness = OUTLINE): void {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    const mesh = child as THREE.Mesh
    // Flat ground pieces (a verge with a torn edge) are inked in their texture instead.
    if (mesh.isMesh && mesh.material instanceof THREE.MeshToonMaterial && !mesh.userData.noOutline) meshes.push(mesh)
  })
  const size = new THREE.Vector3()
  for (const mesh of meshes) {
    const box = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox!)
    box.getSize(size)
    const hull = new THREE.Mesh(mesh.geometry, inkMaterial())
    hull.scale.set(
      (size.x + thickness * 2) / Math.max(size.x, 1e-3),
      (size.y + thickness * 2) / Math.max(size.y, 1e-3),
      (size.z + thickness * 2) / Math.max(size.z, 1e-3)
    )
    hull.userData.outline = true
    mesh.add(hull)
  }
}

/** A soft dark disc that sits just above the road in place of a real shadow. */
export function blobShadow(radius: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    cached('shadow', () => new THREE.CircleGeometry(1, 20)),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false })
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.setScalar(radius)
  mesh.position.y = 0.02
  return mesh
}

/** Every cel-shaded material under `root`, for flashing a whole character. */
export function shadedMaterials(root: THREE.Object3D): THREE.MeshToonMaterial[] {
  const found = new Set<THREE.MeshToonMaterial>()
  root.traverse((child) => {
    const material = (child as THREE.Mesh).material
    if (material instanceof THREE.MeshToonMaterial) found.add(material)
  })
  return [...found]
}

/** Dispose the materials under `root` that it owns. Shared ones are left for `disposeShared`. */
export function disposeAll(root: THREE.Object3D): void {
  root.traverse((child) => {
    const material = (child as THREE.Mesh).material
    const list = Array.isArray(material) ? material : material ? [material] : []
    for (const m of list) if (!m.userData.shared) m.dispose()
  })
}

/** Dispose every shared geometry, the light bands and the ink. Call once, when the scene is torn down. */
export function disposeShared(): void {
  geometries.forEach((geometry) => geometry.dispose())
  geometries.clear()
  bands?.dispose()
  bands = null
  ink?.dispose()
  ink = null
}
