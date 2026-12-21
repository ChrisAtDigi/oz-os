import * as THREE from 'three'
import { T, TAU, WH } from '../config'
import { createCoinKit } from './coin'
import { createDecorKit } from './decor'
import { createDressingKit } from './dressing'
import { createBoxKit } from './powerbox'
import { createMobKit } from './mobs'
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

/** A theme painter's colour map, its light map when the theme glows, and its normal map when it is bumpy. */
function paintTex(p: Painter) {
  const s = p.size
  const rgb = new Uint8ClampedArray(new ArrayBuffer(s * s * 4))
  const glow = p.glows ? new Uint8ClampedArray(new ArrayBuffer(s * s * 4)) : null
  const nrm = p.bumpy ? new Uint8ClampedArray(new ArrayBuffer(s * s * 4)) : null
  p.paint(rgb, glow, s, nrm)
  const make = (px: Uint8ClampedArray<ArrayBuffer>, srgb: boolean) =>
    canvasTex(s, s, (g) => g.putImageData(new ImageData(px, s, s), 0, 0), true, srgb)
  // a normal map holds directions, not colours, so it is not sRGB
  return { map: make(rgb, true), glow: glow ? make(glow, true) : null, normal: nrm ? make(nrm, false) : null }
}

type ThemeTex = ReturnType<typeof paintTex>

function setMap(m: THREE.MeshStandardMaterial, t: ThemeTex, strength: number) {
  m.map = t.map
  m.emissiveMap = t.glow
  m.emissiveIntensity = t.glow ? strength : 0
  m.normalMap = t.normal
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
  const ringGeo = new THREE.RingGeometry(0.45, 0.62, 28)
  ringGeo.rotateX(-Math.PI / 2)

  const assets = {
    orbTex,
    wallMat: new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, opacity: 1, emissive: 0xffffff, emissiveIntensity: 0 }),
    capMat: new THREE.MeshStandardMaterial({ color: 0xff9a4a, emissive: 0xff6a1a, emissiveIntensity: 0.35, transparent: true, opacity: 1 }),
    floorMat: new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0xffffff, emissiveIntensity: 0 }),
    rockMat: new THREE.MeshStandardMaterial({ color: 0x5a4a44, roughness: 1, flatShading: true }),
    wallGeo: new THREE.BoxGeometry(T, WH, T),
    capGeo: new THREE.BoxGeometry(T, 0.07, T),
    ringGeo,
    rockGeo: new THREE.DodecahedronGeometry(0.2, 0),
  }

  const mobKit = createMobKit()
  const coinKit = createCoinKit()
  const decorKit = createDecorKit()
  const dressingKit = createDressingKit()
  const boxKit = createBoxKit()

  // Theme textures are drawn the first time a floor needs them, then kept.
  const made = new Map<Painter, ThemeTex>()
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
    if (f.normal) f.normal.repeat.set(cells, cells)
    setMap(assets.wallMat, w, 0.9)
    setMap(assets.floorMat, f, 0.7)
    assets.capMat.color.setHex(theme.cap.color)
    assets.capMat.emissive.setHex(theme.cap.emissive)
    assets.capMat.emissiveIntensity = theme.cap.glow
  }

  const dispose = () => {
    for (const v of Object.values(assets)) v.dispose()
    mobKit.dispose()
    coinKit.dispose()
    decorKit.dispose()
    dressingKit.dispose()
    boxKit.dispose()
    for (const t of made.values()) {
      t.map.dispose()
      t.glow?.dispose()
      t.normal?.dispose()
    }
  }

  return { ...assets, mobKit, coinKit, decorKit, dressingKit, boxKit, applyTheme, floorRepeat: () => floorRepeat, dispose }
}

export type Assets = ReturnType<typeof createAssets>
