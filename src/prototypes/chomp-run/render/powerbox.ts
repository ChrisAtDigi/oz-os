import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { TAU } from '../config'
import type { PowerUpKind } from '../config'

/**
 * Power-up boxes: a glowing bevelled metal cube with corner rivets, coloured by what it holds,
 * with that power-up's symbol embossed in white on every side.
 */

/** Each box's colour. Chosen so every symbol reads in white on it. */
export const BOX_COLOR: Record<PowerUpKind, string> = {
  chomp: '#ff4f9a',
  turbo: '#ff5a36',
  xray: '#21b8f0',
  magnet: '#9a55ff',
  time: '#34c95e',
  compass: '#f2a516',
  shield: '#4a78ff',
  shell: '#22c9c9',
}

export const BOX_SIZE = 0.62
const S = 256

function shade(hex: string, k: number) {
  const c = new THREE.Color(hex)
  if (k > 0) c.lerp(new THREE.Color(1, 1, 1), k)
  else c.multiplyScalar(1 + k)
  return `#${c.getHexString()}`
}

type Draw = (g: CanvasRenderingContext2D) => void

/** The symbols, drawn as filled paths in a 256 box centred on 128. */
const SYMBOL: Record<PowerUpKind, Draw> = {
  // a wide mouth with two rows of fangs
  chomp: (g) => {
    g.beginPath()
    g.ellipse(128, 128, 68, 50, 0, 0, TAU)
    g.fill()
    g.save()
    g.globalCompositeOperation = 'destination-out'
    g.beginPath()
    g.ellipse(128, 128, 50, 32, 0, 0, TAU)
    g.fill()
    g.restore()
    g.beginPath()
    for (let i = 0; i < 4; i++) {
      const x = 90 + i * 25
      g.moveTo(x - 10, 100)
      g.lineTo(x + 10, 100)
      g.lineTo(x, 124)
      g.moveTo(x + 2, 156)
      g.lineTo(x + 22, 156)
      g.lineTo(x + 12, 132)
    }
    g.fill()
  },
  // two stacked chevrons, pointing up: go faster
  turbo: (g) => {
    for (const y of [70, 128]) {
      g.beginPath()
      g.moveTo(128, y - 28)
      g.lineTo(196, y + 30)
      g.lineTo(166, y + 30)
      g.lineTo(128, y)
      g.lineTo(90, y + 30)
      g.lineTo(60, y + 30)
      g.closePath()
      g.fill()
    }
  },
  // an eye
  xray: (g) => {
    g.beginPath()
    g.moveTo(50, 128)
    g.quadraticCurveTo(128, 50, 206, 128)
    g.quadraticCurveTo(128, 206, 50, 128)
    g.fill()
    g.save()
    g.globalCompositeOperation = 'destination-out'
    g.beginPath()
    g.arc(128, 128, 30, 0, TAU)
    g.fill()
    g.restore()
    g.beginPath()
    g.arc(128, 128, 16, 0, TAU)
    g.fill()
  },
  // a horseshoe magnet
  magnet: (g) => {
    g.beginPath()
    g.arc(128, 116, 62, Math.PI, 0, true)
    g.lineTo(190, 60)
    g.lineTo(156, 60)
    g.lineTo(156, 116)
    g.arc(128, 116, 28, 0, Math.PI, false)
    g.lineTo(100, 60)
    g.lineTo(66, 60)
    g.closePath()
    g.fill()
    g.save()
    g.globalCompositeOperation = 'destination-out'
    g.fillRect(60, 82, 140, 8)
    g.restore()
  },
  // an hourglass
  time: (g) => {
    g.fillRect(72, 50, 112, 18)
    g.fillRect(72, 188, 112, 18)
    g.beginPath()
    g.moveTo(84, 68)
    g.lineTo(172, 68)
    g.lineTo(136, 128)
    g.lineTo(172, 188)
    g.lineTo(84, 188)
    g.lineTo(120, 128)
    g.closePath()
    g.fill()
    g.save()
    g.globalCompositeOperation = 'destination-out'
    g.beginPath()
    g.moveTo(102, 80)
    g.lineTo(154, 80)
    g.lineTo(128, 116)
    g.closePath()
    g.moveTo(128, 150)
    g.lineTo(156, 176)
    g.lineTo(100, 176)
    g.closePath()
    g.fill()
    g.restore()
  },
  // a four-point compass star
  compass: (g) => {
    g.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - Math.PI / 2
      const r = i % 2 ? 28 : i === 0 ? 96 : 80
      g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r)
    }
    g.closePath()
    g.fill()
    g.save()
    g.globalCompositeOperation = 'destination-out'
    g.beginPath()
    g.arc(128, 128, 9, 0, TAU)
    g.fill()
    g.restore()
  },
  // a heater shield with a band across it
  shield: (g) => {
    g.beginPath()
    g.moveTo(128, 48)
    g.quadraticCurveTo(170, 66, 196, 62)
    g.quadraticCurveTo(200, 160, 128, 210)
    g.quadraticCurveTo(56, 160, 60, 62)
    g.quadraticCurveTo(86, 66, 128, 48)
    g.fill()
    g.save()
    g.globalCompositeOperation = 'destination-out'
    g.fillRect(64, 112, 128, 12)
    g.fillRect(122, 52, 12, 150)
    g.restore()
  },
  // a spiral shell
  shell: (g) => {
    g.lineWidth = 18
    g.lineCap = 'round'
    g.beginPath()
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * TAU * 2.2
      const r = 12 + i * 1.15
      g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r)
    }
    g.stroke()
  },
}

/** One face: the coloured plate, a bevelled rim, four rivets and, on the sides, the symbol. */
function paintFace(color: string, symbol: Draw | null) {
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 0, S)
  grad.addColorStop(0, shade(color, 0.28))
  grad.addColorStop(1, shade(color, -0.18))
  g.fillStyle = grad
  g.fillRect(0, 0, S, S)
  // rim: a light top-left edge and a dark bottom-right edge, like a bevel
  g.lineWidth = 10
  g.strokeStyle = shade(color, 0.5)
  g.beginPath()
  g.moveTo(5, S - 5)
  g.lineTo(5, 5)
  g.lineTo(S - 5, 5)
  g.stroke()
  g.strokeStyle = shade(color, -0.4)
  g.beginPath()
  g.moveTo(S - 5, 5)
  g.lineTo(S - 5, S - 5)
  g.lineTo(5, S - 5)
  g.stroke()
  // rivets
  for (const [x, y] of [
    [30, 30],
    [S - 30, 30],
    [30, S - 30],
    [S - 30, S - 30],
  ]) {
    g.fillStyle = shade(color, -0.5)
    g.beginPath()
    g.arc(x, y, 9, 0, TAU)
    g.fill()
    g.fillStyle = shade(color, 0.35)
    g.beginPath()
    g.arc(x - 2, y - 2, 3.5, 0, TAU)
    g.fill()
  }
  if (symbol) {
    // draw the symbol on its own layer so cut-outs stay inside it, then emboss it
    const s = document.createElement('canvas')
    s.width = s.height = S
    const sg = s.getContext('2d')!
    sg.fillStyle = sg.strokeStyle = '#fff'
    symbol(sg)
    const tint = (col: string) => {
      const t = document.createElement('canvas')
      t.width = t.height = S
      const tg = t.getContext('2d')!
      tg.drawImage(s, 0, 0)
      tg.globalCompositeOperation = 'source-in'
      tg.fillStyle = col
      tg.fillRect(0, 0, S, S)
      return t
    }
    g.drawImage(tint(shade(color, -0.5)), 5, 8)
    g.drawImage(tint('#d9dde6'), 2, 3)
    g.drawImage(s, 0, 0)
  }
  const tx = new THREE.CanvasTexture(c)
  tx.colorSpace = THREE.SRGBColorSpace
  tx.anisotropy = 4
  return tx
}

function glowTex() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,255,255,0.9)')
  r.addColorStop(0.4, 'rgba(255,255,255,0.35)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export function createBoxKit() {
  const geo = new RoundedBoxGeometry(BOX_SIZE, BOX_SIZE, BOX_SIZE, 3, 0.07)
  const glow = glowTex()
  const textures: THREE.Texture[] = [glow]
  const mats = {} as Record<PowerUpKind, THREE.Material[]>
  const glowMats = {} as Record<PowerUpKind, THREE.SpriteMaterial>
  const make = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.25 })
  for (const k of Object.keys(BOX_COLOR) as PowerUpKind[]) {
    const side = paintFace(BOX_COLOR[k], SYMBOL[k])
    const cap = paintFace(BOX_COLOR[k], null)
    textures.push(side, cap)
    const sm = make(side)
    const cm = make(cap)
    // box faces in order: +x, -x, +y, -y, +z, -z
    mats[k] = [sm, sm, cm, cm, sm, sm]
    glowMats[k] = new THREE.SpriteMaterial({
      map: glow,
      color: BOX_COLOR[k],
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  }
  return {
    geo,
    mats,
    glowMats,
    dispose() {
      geo.dispose()
      for (const t of textures) t.dispose()
      for (const k of Object.keys(mats) as PowerUpKind[]) {
        new Set(mats[k]).forEach((m) => m.dispose())
        glowMats[k].dispose()
      }
    },
  }
}

export type BoxKit = ReturnType<typeof createBoxKit>
