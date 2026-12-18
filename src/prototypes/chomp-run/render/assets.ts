import * as THREE from 'three'
import { T, TAU, WH } from '../config'

function canvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  rep = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (g) draw(g, w, h)
  const tx = new THREE.CanvasTexture(c)
  // Drawn in sRGB like any picture; three now converts colours, so say so.
  tx.colorSpace = THREE.SRGBColorSpace
  if (rep) tx.wrapS = tx.wrapT = THREE.RepeatWrapping
  tx.anisotropy = 4
  return tx
}

export const ADD = THREE.AdditiveBlending

/** An unlit, additive, see-through material for glows. */
export function glowMat(color: number, opacity: number, extra?: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: ADD, ...extra })
}

/** Textures, materials and geometry shared by every level. Built once, disposed when the window closes. */
export function createAssets() {
  const brickTex = canvasTex(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#221b30'
      g.fillRect(0, 0, w, h)
      const bh = 16
      for (let r = 0; r < h / bh; r++) {
        const off = r % 2 ? 16 : 0
        for (let x = -32; x < w; x += 32) {
          const s = 48 + Math.random() * 18
          g.fillStyle = `rgb(${s + 6},${s - 6},${s + 26})`
          g.fillRect(x + off + 1.5, r * bh + 1.5, 29, bh - 3)
        }
      }
    },
    true,
  )
  const floorTex = canvasTex(
    64,
    64,
    (g, w, h) => {
      g.fillStyle = '#1c1827'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2)
      }
      g.strokeStyle = '#100d18'
      g.lineWidth = 3
      g.strokeRect(0, 0, w, h)
    },
    true,
  )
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
    brickTex,
    floorTex,
    orbTex,
    stairTex,
    wallMat: new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9, transparent: true, opacity: 1 }),
    capMat: new THREE.MeshStandardMaterial({ color: 0xff9a4a, emissive: 0xff6a1a, emissiveIntensity: 0.35, transparent: true, opacity: 1 }),
    floorMat: new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1 }),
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

  const dispose = () => {
    for (const v of Object.values(assets)) v.dispose()
  }

  return { ...assets, dispose }
}

export type Assets = ReturnType<typeof createAssets>
