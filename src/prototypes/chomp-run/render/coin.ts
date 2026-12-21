import * as THREE from 'three'

/**
 * The maze coin: a chunky cartoon gold piece with a raised rim, a recessed
 * face and an embossed skull, glossy streaks across the rim, and a soft cyan
 * glow behind it. The faces are painted here in code when the game opens.
 */

const R = 0.3
const THICK = 0.08

/** Paint one face of the coin, 256 square: rim, recessed face, skull, gloss. */
function paintFace(g: CanvasRenderingContext2D, s: number) {
  const c = s / 2
  const disc = (r: number, fill: string | CanvasGradient) => {
    g.fillStyle = fill
    g.beginPath()
    g.arc(c, c, r, 0, Math.PI * 2)
    g.fill()
  }
  const lin = (stops: [number, string][], x0 = 0, y0 = 0, x1 = 0, y1 = s) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1)
    for (const [o, col] of stops) gr.addColorStop(o, col)
    return gr
  }
  // the raised rim: lit at the top, shaded underneath, with a dark edge line
  disc(c, '#b8600a')
  disc(c * 0.96, lin([[0, '#ffe066'], [0.5, '#ffb52a'], [1, '#e07a10']]))
  // the recessed face: shaded at the top, lit at the bottom, ringed by a bevel
  disc(c * 0.74, '#c8700c')
  disc(c * 0.71, lin([[0, '#e8901a'], [0.55, '#ffb62e'], [1, '#ffd24a']]))

  // the embossed skull: a dark drop shadow, the body, then a lit edge up and left
  const skull = (dx: number, dy: number, fill: string | CanvasGradient) => {
    g.save()
    g.translate(c + dx, c + dy)
    g.fillStyle = fill
    g.beginPath()
    // the cranium
    g.ellipse(0, -s * 0.03, s * 0.2, s * 0.17, 0, Math.PI * 0.92, Math.PI * 2.08)
    // the jaw with three rounded teeth hanging down, like the drippy skull in the reference
    const jy = s * 0.07
    g.lineTo(s * 0.15, jy)
    for (let i = 2; i >= 0; i--) {
      const tx = (i - 1) * s * 0.095
      g.arc(tx, jy + s * 0.035, s * 0.045, 0, Math.PI)
    }
    g.lineTo(-s * 0.19, jy)
    g.closePath()
    g.fill()
    g.restore()
  }
  skull(s * 0.018, s * 0.022, '#a85508')
  skull(-s * 0.008, -s * 0.01, '#ffe680')
  skull(0, 0, lin([[0, '#ffcf45'], [1, '#f0a020']], 0, s * 0.3, 0, s * 0.7))
  // eye sockets and nose
  g.fillStyle = '#b8600a'
  for (const ex of [-1, 1]) {
    g.beginPath()
    g.ellipse(c + ex * s * 0.08, c - s * 0.02, s * 0.052, s * 0.058, ex * 0.25, 0, Math.PI * 2)
    g.fill()
  }
  g.beginPath()
  g.moveTo(c, c + s * 0.03)
  g.lineTo(c - s * 0.022, c + s * 0.065)
  g.lineTo(c + s * 0.022, c + s * 0.065)
  g.closePath()
  g.fill()
  // a glint in each socket keeps it cheerful rather than spooky
  g.fillStyle = 'rgba(255,240,180,0.9)'
  for (const ex of [-1, 1]) {
    g.beginPath()
    g.arc(c + ex * s * 0.08 - s * 0.015, c - s * 0.04, s * 0.012, 0, Math.PI * 2)
    g.fill()
  }

  // gloss: bright streaks across the top-left of the rim and a sparkle
  g.save()
  g.beginPath()
  g.arc(c, c, c * 0.96, 0, Math.PI * 2)
  g.arc(c, c, c * 0.76, 0, Math.PI * 2, true)
  g.clip()
  g.strokeStyle = 'rgba(255,255,235,0.85)'
  g.lineCap = 'round'
  g.lineWidth = s * 0.05
  g.beginPath()
  g.arc(c, c, c * 0.86, Math.PI * 1.05, Math.PI * 1.4)
  g.stroke()
  g.lineWidth = s * 0.025
  g.beginPath()
  g.arc(c, c, c * 0.86, Math.PI * 1.5, Math.PI * 1.6)
  g.stroke()
  g.restore()
  g.fillStyle = 'rgba(255,255,240,0.7)'
  g.beginPath()
  g.ellipse(c - s * 0.12, c - s * 0.2, s * 0.05, s * 0.018, -0.6, 0, Math.PI * 2)
  g.fill()
}

function tex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const g = cv.getContext('2d')
  if (g) draw(g, size)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export interface CoinKit {
  geo: THREE.CylinderGeometry
  /** Side, front face, back face: the cylinder's three groups. */
  mats: THREE.Material[]
  glowGeo: THREE.PlaneGeometry
  glowMat: THREE.MeshBasicMaterial
  dispose(): void
}

export function createCoinKit(): CoinKit {
  const geo = new THREE.CylinderGeometry(R, R, THICK, 28)
  // stand it on edge so the faces look along z
  geo.rotateX(Math.PI / 2)
  const faceTex = tex(256, paintFace)
  // the cylinder's caps map the picture a quarter turn round; turn it back upright
  faceTex.center.set(0.5, 0.5)
  faceTex.rotation = Math.PI / 2
  const face = new THREE.MeshStandardMaterial({
    map: faceTex,
    metalness: 0.25,
    roughness: 0.4,
    emissive: 0xffffff,
    emissiveMap: faceTex,
    emissiveIntensity: 0.45,
  })
  const side = new THREE.MeshStandardMaterial({ color: 0xe8961a, metalness: 0.35, roughness: 0.35, emissive: 0x8a4a00, emissiveIntensity: 0.6 })
  const glowTex = tex(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, s * 0.18, s / 2, s / 2, s / 2)
    gr.addColorStop(0, 'rgba(120,240,255,0.55)')
    gr.addColorStop(0.45, 'rgba(60,200,255,0.22)')
    gr.addColorStop(1, 'rgba(40,160,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, s, s)
  })
  const glowGeo = new THREE.PlaneGeometry(R * 3.4, R * 3.4)
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })
  return {
    geo,
    mats: [side, face, face],
    glowGeo,
    glowMat,
    dispose() {
      geo.dispose()
      face.dispose()
      side.dispose()
      faceTex.dispose()
      glowGeo.dispose()
      glowMat.dispose()
      glowTex.dispose()
    },
  }
}
