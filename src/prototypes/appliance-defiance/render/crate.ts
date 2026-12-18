import * as THREE from 'three'
import type { UpgradeKind } from '../sim/types'
import { addOutlines, block, shadedMaterials } from './parts'

/** A crate's colour says what is inside before it is opened. Kinds not yet on the road fall back to `PLAIN_CRATE`. */
export const CRATE_COLOURS: Partial<Record<UpgradeKind, number>> = {
  rapid: 0xff9f1c,
  double: 0x3b82f6,
  buddy: 0x5bb450,
  health: 0xff4d6d,
}
export const PLAIN_CRATE = 0xb08a5a

export function crateColour(kind: UpgradeKind): number {
  return CRATE_COLOURS[kind] ?? PLAIN_CRATE
}

const TRIM = 0x3a2c22
const ICON = 0xffffff
const SKIN = 0xf2b98a

export interface CrateView {
  root: THREE.Group
  /** Show how many more darts it needs. */
  setHits(hits: number): void
  /** 0 to 1: just been hit. */
  setFlash(flash: number): void
}

/** A flat icon made of thin blocks, drawn in the x/y plane and facing +z. */
function icon(kind: UpgradeKind): THREE.Group {
  const group = new THREE.Group()
  const bar = (w: number, h: number, x: number, y: number, colour = ICON, turn = 0) => {
    const mesh = block(w, h, 0.05, colour)
    mesh.position.set(x, y, 0)
    mesh.rotation.z = turn
    group.add(mesh)
  }
  if (kind === 'rapid') {
    // A lightning bolt: fire faster.
    bar(0.34, 0.13, 0.1, 0.2)
    bar(0.56, 0.13, 0, 0, ICON, 0.75)
    bar(0.34, 0.13, -0.1, -0.2)
  } else if (kind === 'double') {
    // Two darts side by side.
    for (const x of [-0.15, 0.15]) {
      bar(0.12, 0.5, x, -0.04)
      bar(0.24, 0.13, x, 0.25)
    }
  } else if (kind === 'buddy') {
    // A little helmeted head.
    bar(0.5, 0.22, 0, 0.14)
    bar(0.66, 0.08, 0, 0.02)
    bar(0.38, 0.2, 0, -0.14, SKIN)
  } else if (kind === 'health') {
    // A white plus: health back.
    bar(0.56, 0.18, 0, 0)
    bar(0.18, 0.56, 0, 0)
  } else {
    // Not drawn yet: a plain square.
    bar(0.3, 0.3, 0, 0)
  }
  return group
}

const labels = new Map<number, THREE.SpriteMaterial>()

/** A round badge with a number on it, drawn once per number and shared. */
function labelMaterial(hits: number): THREE.SpriteMaterial {
  let material = labels.get(hits)
  if (!material) {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#fff8e8'
      ctx.strokeStyle = '#2c2a26'
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.arc(size / 2, size / 2, size / 2 - 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#2c2a26'
      ctx.font = '900 76px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(hits), size / 2, size / 2 + 5)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    material = new THREE.SpriteMaterial({ map: texture, fog: false, depthTest: false })
    labels.set(hits, material)
  }
  return material
}

/** Release the shared number badges. Call when the scene is torn down. */
export function disposeCrateLabels(): void {
  labels.forEach((material) => {
    material.map?.dispose()
    material.dispose()
  })
  labels.clear()
}

/** A crate: a coloured box with dark trim, its icon on the front and top, and its hit count floating above. */
export function buildCrate(upgrade: UpgradeKind): CrateView {
  const root = new THREE.Group()
  const box = new THREE.Group()
  root.add(box)

  const body = block(1.15, 1.0, 1.15, crateColour(upgrade))
  body.position.y = 0.52
  box.add(body)
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const post = block(0.14, 1.06, 0.14, TRIM)
      post.position.set(x * 0.55, 0.53, z * 0.55)
      box.add(post)
    }
  }
  for (const y of [0.06, 1.0]) {
    const band = block(1.22, 0.1, 1.22, TRIM)
    band.position.y = y
    box.add(band)
  }

  const front = icon(upgrade)
  front.position.set(0, 0.52, 0.6)
  box.add(front)
  const top = icon(upgrade)
  top.rotation.x = -Math.PI / 2
  top.position.set(0, 1.07, 0)
  box.add(top)

  addOutlines(box)
  const materials = shadedMaterials(box)

  const label = new THREE.Sprite(labelMaterial(0))
  label.scale.setScalar(0.95)
  label.position.set(0, 1.85, 0)
  label.renderOrder = 10
  root.add(label)

  let shown = -1
  return {
    root,
    setHits(hits) {
      if (hits === shown) return
      shown = hits
      label.material = labelMaterial(hits)
    },
    setFlash(flash) {
      box.scale.setScalar(1 + flash * 0.1)
      for (const material of materials) material.emissive.setScalar(flash * 0.6)
    },
  }
}
