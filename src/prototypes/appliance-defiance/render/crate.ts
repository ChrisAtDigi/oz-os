import * as THREE from 'three'
import type { UpgradeKind } from '../sim/types'
import { addOutlines, block, shadedMaterials } from './parts'

/** A crate's colour says what is inside before it is opened. Anything without a colour falls back to `PLAIN_CRATE`. */
export const CRATE_COLOURS: Partial<Record<UpgradeKind, number>> = {
  rapid: 0xff9f1c,
  double: 0x3b82f6,
  buddy: 0x5bb450,
  health: 0xff4d6d,
  spread: 0xe8a0c8,
  water: 0x4fb8e8,
  bomb: 0x5d5866,
  shield: 0x9b7bff,
  magnet: 0xc9d1db,
  dash: 0x2ec4a0,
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
  } else if (kind === 'spread') {
    // Three bands fanning out: one up each lane.
    for (const turn of [-0.55, 0, 0.55]) {
      const x = Math.sin(turn) * 0.22
      const y = Math.cos(turn) * 0.22 - 0.12
      bar(0.1, 0.42, x, y, ICON, -turn)
    }
  } else if (kind === 'water') {
    // A drop: a diamond on top of a block, with a white glint.
    bar(0.3, 0.3, 0, 0.08, 0x9fe3ff, Math.PI / 4)
    bar(0.32, 0.26, 0, -0.1, 0x9fe3ff)
    bar(0.07, 0.12, -0.08, -0.08)
  } else if (kind === 'bomb') {
    // A black bomb with a fuse and a spark.
    bar(0.42, 0.42, -0.04, -0.08, 0x1f1a24)
    bar(0.06, 0.2, 0.14, 0.2, 0xc9a26b, -0.6)
    bar(0.12, 0.12, 0.22, 0.32, 0xffd23f, 0.7)
    bar(0.08, 0.08, -0.12, 0, ICON)
  } else if (kind === 'shield') {
    // A bubble: an outlined octagon with a glint.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      bar(0.2, 0.07, Math.cos(a) * 0.26, Math.sin(a) * 0.26, ICON, a + Math.PI / 2)
    }
    bar(0.08, 0.08, -0.08, 0.08)
  } else if (kind === 'magnet') {
    // A horseshoe magnet, red with white tips.
    bar(0.12, 0.38, -0.17, 0.06, 0xe23d3d)
    bar(0.12, 0.38, 0.17, 0.06, 0xe23d3d)
    bar(0.46, 0.12, 0, -0.16, 0xe23d3d)
    bar(0.12, 0.1, -0.17, 0.27, ICON)
    bar(0.12, 0.1, 0.17, 0.27, ICON)
  } else {
    // The dash: a double chevron.
    for (const x of [-0.12, 0.1]) {
      bar(0.26, 0.09, x, 0.08, ICON, -0.75)
      bar(0.26, 0.09, x, -0.08, ICON, 0.75)
    }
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
