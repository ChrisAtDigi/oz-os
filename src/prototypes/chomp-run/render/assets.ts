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

/**
 * A cartoon dry-stone wall that tiles seamlessly: rounded, uneven stones set
 * in dark mortar, each lit from the top left with a soft highlight.
 *
 * Stones are the cells of a jittered grid measured on a wrap-around square,
 * so the left edge meets the right and the top meets the bottom. The mortar
 * is wherever a pixel is almost as close to its second-nearest stone as to
 * its nearest one.
 */
function drawStoneWall(g: CanvasRenderingContext2D, w: number, h: number) {
  const N = 5 // stones per side, before jitter
  const cell = w / N
  type Stone = { x: number; y: number; tone: number; hx: number; hy: number }
  const stones: Stone[] = []
  for (let gy = 0; gy < N; gy++) {
    for (let gx = 0; gx < N; gx++) {
      stones.push({
        x: (gx + 0.2 + Math.random() * 0.6) * cell,
        y: (gy + 0.2 + Math.random() * 0.6) * cell,
        tone: Math.random(),
        // highlight centre, up and left of the stone's middle
        hx: -0.25 - Math.random() * 0.15,
        hy: -0.3 - Math.random() * 0.15,
      })
    }
  }

  const img = g.createImageData(w, h)
  const px = img.data
  const MORTAR = 2.6 // half-width of the mortar line, in pixels
  const RIM = 6 // width of the lit/shaded rim inside each stone

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let d1 = Infinity
      let d2 = Infinity
      let best = stones[0]
      let bdx = 0
      let bdy = 0
      for (const s of stones) {
        // shortest offset on the wrap-around square
        let dx = x - s.x
        let dy = y - s.y
        if (dx > w / 2) dx -= w
        else if (dx < -w / 2) dx += w
        if (dy > h / 2) dy -= h
        else if (dy < -h / 2) dy += h
        const d = Math.hypot(dx, dy)
        if (d < d1) {
          d2 = d1
          d1 = d
          best = s
          bdx = dx
          bdy = dy
        } else if (d < d2) {
          d2 = d
        }
      }
      // F2 - F1 is about twice the distance to the nearest stone border
      const edge = (d2 - d1) / 2
      const i = (y * w + x) * 4
      let r: number
      let gg: number
      let b: number
      if (edge < MORTAR) {
        // mortar: near-black with a cool tint, a touch lighter at its middle
        const m = 18 + (edge / MORTAR) * 6
        r = m
        gg = m - 2
        b = m + 8
      } else {
        // stone body: cool grey with a faint violet cast, to sit in the dungeon light
        let v = 92 + best.tone * 34
        const len = Math.hypot(bdx, bdy) || 1
        // rim: lit on the top-left side, shaded on the bottom-right
        const inRim = edge - MORTAR < RIM
        if (inRim) {
          const t = 1 - (edge - MORTAR) / RIM
          const facing = (-bdx - bdy) / (len * Math.SQRT2) // +1 top-left, -1 bottom-right
          v += facing * 30 * t
          if (facing < 0) v -= 10 * t
        }
        // soft highlight patch up and left of centre
        const hx = bdx / cell - best.hx
        const hy = bdy / cell - best.hy
        const hd = Math.hypot(hx * 1.6, hy * 2.4)
        if (hd < 0.32) v += (1 - hd / 0.32) * 26
        // a few speckles so the faces aren't flat
        if (((x * 73856093) ^ (y * 19349663)) % 97 === 0) v -= 14
        r = v + 2
        gg = v - 3
        b = v + 12
      }
      px[i] = Math.max(0, Math.min(255, r))
      px[i + 1] = Math.max(0, Math.min(255, gg))
      px[i + 2] = Math.max(0, Math.min(255, b))
      px[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
}

/** Textures, materials and geometry shared by every level. Built once, disposed when the window closes. */
export function createAssets() {
  const wallTex = canvasTex(256, 256, drawStoneWall, true)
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
    wallTex,
    floorTex,
    orbTex,
    stairTex,
    wallMat: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9, transparent: true, opacity: 1 }),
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
