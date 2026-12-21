import * as THREE from 'three'
import { T, TAU, WH } from '../config'
import type { Painter, Theme } from './themes'

function canvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  rep = false,
  srgb = true,
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (g) draw(g, w, h)
  const tx = new THREE.CanvasTexture(c)
  // Drawn in sRGB like any picture; three now converts colours, so say so.
  if (srgb) tx.colorSpace = THREE.SRGBColorSpace
  if (rep) tx.wrapS = tx.wrapT = THREE.RepeatWrapping
  tx.anisotropy = 4
  return tx
}

/** A theme painter's colour map, and its light map when the theme glows. */
function paintTex(p: Painter) {
  const s = p.size
  const rgb = new Uint8ClampedArray(new ArrayBuffer(s * s * 4))
  const glow = p.glows ? new Uint8ClampedArray(new ArrayBuffer(s * s * 4)) : null
  p.paint(rgb, glow, s)
  const make = (px: Uint8ClampedArray<ArrayBuffer>, srgb: boolean) =>
    canvasTex(s, s, (g) => g.putImageData(new ImageData(px, s, s), 0, 0), true, srgb)
  return { map: make(rgb, true), glow: glow ? make(glow, true) : null }
}

function setMap(m: THREE.MeshStandardMaterial, map: THREE.Texture, glow: THREE.Texture | null, strength: number) {
  m.map = map
  m.emissiveMap = glow
  m.emissiveIntensity = glow ? strength : 0
  m.needsUpdate = true
}

export const ADD = THREE.AdditiveBlending

/** An unlit, additive, see-through material for glows. */
export function glowMat(color: number, opacity: number, extra?: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: ADD, ...extra })
}

/** Textures, materials and geometry shared by every level. Built once, disposed when the window closes. */
export function createAssets() {
  const orbTex = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#ffd43d'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#ffae00'
    g.fillRect(0, 28, w, 8)
    g.fillRect(0, 0, 8, h)
    g.fillRect(64, 0, 8, h)
    g.fillStyle = '#fff1a8'
    g.beginPath()
    g.arc(32, 16, 6, 0, TAU)
    g.fill()
    g.beginPath()
    g.arc(96, 48, 5, 0, TAU)
    g.fill()
  })
  const stairTex = canvasTex(64, 64, (g, w, h) => {
    for (let i = 0; i < 6; i++) {
      const v = 40 - i * 7
      g.fillStyle = `rgb(${v},${v + 14},${v + 8})`
      g.fillRect(0, i * (h / 6), w, h / 6)
      g.fillStyle = 'rgba(93,255,154,0.35)'
      g.fillRect(0, i * (h / 6), w, 1.5)
    }
  })

  const coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.07, 18)
  coinGeo.rotateX(Math.PI / 2)
  const ringGeo = new THREE.RingGeometry(0.45, 0.62, 28)
  ringGeo.rotateX(-Math.PI / 2)

  const assets = {
    orbTex,
    stairTex,
    wallMat: new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, opacity: 1, emissive: 0xffffff, emissiveIntensity: 0 }),
    capMat: new THREE.MeshStandardMaterial({ color: 0xff9a4a, emissive: 0xff6a1a, emissiveIntensity: 0.35, transparent: true, opacity: 1 }),
    floorMat: new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0xffffff, emissiveIntensity: 0 }),
    coinMat: new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.5, roughness: 0.35, emissive: 0x7a4a00, emissiveIntensity: 0.7 }),
    rockMat: new THREE.MeshStandardMaterial({ color: 0x5a4a44, roughness: 1, flatShading: true }),
    fbMat: new THREE.MeshBasicMaterial({ color: 0xffd27a }),
    fbGlow: glowMat(0xff5a1a, 0.55),
    wallGeo: new THREE.BoxGeometry(T, WH, T),
    capGeo: new THREE.BoxGeometry(T, 0.07, T),
    coinGeo,
    octGeo: new THREE.OctahedronGeometry(0.34),
    torGeo: new THREE.TorusGeometry(0.3, 0.09, 10, 24),
    ringGeo,
    mobGeo: new THREE.DodecahedronGeometry(0.5, 0),
    spikeGeo: new THREE.ConeGeometry(0.1, 0.32, 5),
    eyeGeo: new THREE.SphereGeometry(0.085, 10, 8),
    rockGeo: new THREE.DodecahedronGeometry(0.2, 0),
    fbGeo: new THREE.SphereGeometry(0.2, 14, 10),
    fbGlowGeo: new THREE.SphereGeometry(0.42, 14, 10),
  }

  // Theme textures are drawn the first time a floor needs them, then kept.
  const made = new Map<Painter, { map: THREE.CanvasTexture; glow: THREE.CanvasTexture | null }>()
  const texFor = (p: Painter) => {
    let t = made.get(p)
    if (!t) {
      t = paintTex(p)
      made.set(p, t)
    }
    return t
  }
  let floorRepeat = 1

  /** Dress the shared materials for a level's theme; `cells` is the maze width, for the floor repeat. */
  const applyTheme = (theme: Theme, cells: number) => {
    const w = texFor(theme.wall)
    const f = texFor(theme.floor)
    floorRepeat = cells
    f.map.repeat.set(cells, cells)
    if (f.glow) f.glow.repeat.set(cells, cells)
    setMap(assets.wallMat, w.map, w.glow, 0.9)
    setMap(assets.floorMat, f.map, f.glow, 0.7)
    assets.capMat.color.setHex(theme.cap.color)
    assets.capMat.emissive.setHex(theme.cap.emissive)
    assets.capMat.emissiveIntensity = theme.cap.glow
  }

  const dispose = () => {
    for (const v of Object.values(assets)) v.dispose()
    for (const t of made.values()) {
      t.map.dispose()
      t.glow?.dispose()
    }
  }

  return { ...assets, applyTheme, floorRepeat: () => floorRepeat, dispose }
}

export type Assets = ReturnType<typeof createAssets>
