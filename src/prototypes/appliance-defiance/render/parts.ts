import * as THREE from 'three'

/**
 * Building blocks for the low-poly cast. Every character is assembled from
 * these, so a new character is a short recipe of parts.
 *
 * Geometries are shared through a cache (many toasters, one set of boxes).
 * Materials belong to whoever made them, so one character can flash white
 * without the others doing the same.
 */

const geometries = new Map<string, THREE.BufferGeometry>()

function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geometry = geometries.get(key)
  if (!geometry) {
    geometry = make()
    geometries.set(key, geometry)
  }
  return geometry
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

export function flatMaterial(colour: number): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color: colour, flatShading: true })
}

/** A flat-shaded box with its origin at its centre. */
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

/** Every Lambert material under `root`, for flashing a whole character. */
export function lambertMaterials(root: THREE.Object3D): THREE.MeshLambertMaterial[] {
  const found = new Set<THREE.MeshLambertMaterial>()
  root.traverse((child) => {
    const material = (child as THREE.Mesh).material
    if (material instanceof THREE.MeshLambertMaterial) found.add(material)
  })
  return [...found]
}

/** Dispose the materials under `root`. Geometries are shared; see `disposeGeometries`. */
export function disposeAll(root: THREE.Object3D): void {
  root.traverse((child) => {
    const material = (child as THREE.Mesh).material
    if (Array.isArray(material)) material.forEach((m) => m.dispose())
    else if (material) material.dispose()
  })
}

/** Dispose every shared geometry. Call once, when the scene is torn down. */
export function disposeGeometries(): void {
  geometries.forEach((geometry) => geometry.dispose())
  geometries.clear()
}
