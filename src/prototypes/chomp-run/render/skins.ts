/**
 * Ball skins: the player's orb is a ball, so a skin is a texture wrapped round it plus a few
 * material settings (shine, metal, glow). Every skin is painted here in code as a 256×128
 * wrap-around map (left edge meets right edge). The choice is kept on this device.
 */

export type SkinId =
  | 'classic'
  | 'gold'
  | 'diamond'
  | 'granite'
  | 'lava'
  | 'frost'
  | 'ocean'
  | 'meadow'
  | 'timber'
  | 'knit'
  | 'blocks'
  | 'kraken'
  | 'candy'
  | 'dots'
  | 'galaxy'
  | 'racer'
  | 'berry'

export interface Skin {
  id: SkinId
  name: string
  roughness: number
  metalness: number
  /**
   * Glow colour and strength. Classic glows evenly, as the ball always has; lava and galaxy glow
   * only through their glow maps; every other skin glows with its own pattern, so it still reads
   * in a dark maze.
   */
  emissive: number
  glow: number
  /** The lamp the ball carries, tinted to suit. */
  lamp: number
}

export const SKINS: readonly Skin[] = [
  { id: 'classic', name: 'Classic', roughness: 0.4, metalness: 0, emissive: 0xffb400, glow: 0.45, lamp: 0xffc94a },
  { id: 'gold', name: 'Gold', roughness: 0.25, metalness: 0.5, emissive: 0xffffff, glow: 0.4, lamp: 0xffd36a },
  { id: 'diamond', name: 'Diamond', roughness: 0.05, metalness: 0.2, emissive: 0xffffff, glow: 0.45, lamp: 0xd8f0ff },
  { id: 'granite', name: 'Granite', roughness: 0.85, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xe8e0ff },
  { id: 'lava', name: 'Lava', roughness: 0.7, metalness: 0, emissive: 0xffffff, glow: 1.4, lamp: 0xff7a3a },
  { id: 'frost', name: 'Frost', roughness: 0.12, metalness: 0.1, emissive: 0xffffff, glow: 0.35, lamp: 0xa8e0ff },
  { id: 'ocean', name: 'Ocean', roughness: 0.18, metalness: 0.05, emissive: 0xffffff, glow: 0.35, lamp: 0x8ad0ff },
  { id: 'meadow', name: 'Meadow', roughness: 0.8, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xe8ffb0 },
  { id: 'timber', name: 'Timber', roughness: 0.75, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xffc98a },
  { id: 'knit', name: 'Knit', roughness: 0.95, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xd0ffc0 },
  { id: 'blocks', name: 'Blocks', roughness: 0.3, metalness: 0, emissive: 0xffffff, glow: 0.35, lamp: 0xfff0c0 },
  { id: 'kraken', name: 'Kraken', roughness: 0.45, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xffb8d0 },
  { id: 'candy', name: 'Candy', roughness: 0.3, metalness: 0, emissive: 0xffffff, glow: 0.35, lamp: 0xffb0d8 },
  { id: 'dots', name: 'Dots', roughness: 0.35, metalness: 0, emissive: 0xffffff, glow: 0.35, lamp: 0xa0fff4 },
  { id: 'galaxy', name: 'Galaxy', roughness: 0.3, metalness: 0.1, emissive: 0xffffff, glow: 1, lamp: 0xc8a8ff },
  { id: 'racer', name: 'Racer', roughness: 0.3, metalness: 0.1, emissive: 0xffffff, glow: 0.3, lamp: 0xffd0c0 },
  { id: 'berry', name: 'Berry', roughness: 0.35, metalness: 0, emissive: 0xffffff, glow: 0.35, lamp: 0xe0b0ff },
]

export const DEFAULT_SKIN: SkinId = 'classic'
export const SKIN_KEY = 'oz.chomp-run.skin'

export function skinById(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0]
}

/** The saved skin; blocked storage or an unknown id gives the classic ball. */
export function loadSkin(): SkinId {
  try {
    return skinById(globalThis.localStorage.getItem(SKIN_KEY) ?? '').id
  } catch {
    return DEFAULT_SKIN
  }
}

export function saveSkin(id: SkinId): void {
  try {
    globalThis.localStorage.setItem(SKIN_KEY, id)
  } catch {
    // Storage is blocked: the choice lasts until the window closes.
  }
}

// ---------- painting ----------

const W = 256
const H = 128
const TAU = Math.PI * 2

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type G = CanvasRenderingContext2D

/** Draw something three times, shifted a width left and right, so it wraps round the ball. */
function wrap(draw: (dx: number) => void) {
  for (const dx of [-W, 0, W]) draw(dx)
}

function dot(g: G, x: number, y: number, r: number, fill: string) {
  g.fillStyle = fill
  wrap((dx) => {
    g.beginPath()
    g.arc(x + dx, y, r, 0, TAU)
    g.fill()
  })
}

/**
 * Plates of stone (cell pattern, wrapping left to right): each pixel gets its plate's tone,
 * a lit upper rim, and `joint` in the seams. `onJoint` paints the glow map's seams.
 */
function plates(
  img: ImageData,
  glow: ImageData | null,
  seed: number,
  count: number,
  body: (tone: number) => [number, number, number],
  joint: [number, number, number],
  seam: number,
) {
  const r = rng(seed)
  const pts = Array.from({ length: count }, () => ({ x: r() * W, y: 6 + r() * (H - 12), t: r() }))
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let d1 = Infinity
      let d2 = Infinity
      let best = pts[0]
      let by = 0
      for (const p of pts) {
        let dx = x - p.x
        if (dx > W / 2) dx -= W
        else if (dx < -W / 2) dx += W
        const dy = (y - p.y) * 1.6 // the poles squash on a ball, so plates are drawn taller
        const d = dx * dx + dy * dy
        if (d < d1) {
          d2 = d1
          d1 = d
          best = p
          by = dy
        } else if (d < d2) d2 = d
      }
      const edge = (Math.sqrt(d2) - Math.sqrt(d1)) / 2
      const i = (y * W + x) * 4
      let c = body(best.t)
      let k = 1
      if (edge < seam) {
        c = joint
        if (glow) {
          const t = 1 - edge / seam
          glow.data[i] = 255 * t
          glow.data[i + 1] = 120 * t
          glow.data[i + 2] = 30 * t
        }
      } else if (edge < seam + 4) k = by < 0 ? 1.18 : 0.82
      img.data[i] = Math.min(255, c[0] * k)
      img.data[i + 1] = Math.min(255, c[1] * k)
      img.data[i + 2] = Math.min(255, c[2] * k)
      img.data[i + 3] = 255
      if (glow) glow.data[i + 3] = 255
    }
}

/** Paints a skin's colour map, and its glow map if it has one. */
const PAINT: Record<SkinId, (g: G, glow: G | null) => void> = {
  classic: (g) => {
    // the original ball: sunny yellow, an orange belt and seams, two light dots
    g.fillStyle = '#ffd43d'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#ffae00'
    g.fillRect(0, 56, W, 16)
    g.fillRect(0, 0, 16, H)
    g.fillRect(128, 0, 16, H)
    dot(g, 64, 32, 12, '#fff1a8')
    dot(g, 192, 96, 10, '#fff1a8')
  },
  gold: (g) => {
    const grad = g.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, '#fff2a8')
    grad.addColorStop(0.3, '#ffcf3a')
    grad.addColorStop(0.55, '#d8961a')
    grad.addColorStop(0.8, '#ffd84a')
    grad.addColorStop(1, '#a8680e')
    g.fillStyle = grad
    g.fillRect(0, 0, W, H)
    const r = rng(3)
    for (let i = 0; i < 60; i++) dot(g, r() * W, r() * H, 0.8 + r() * 1.6, r() < 0.5 ? '#fffbe0' : '#b87810')
    // a raised rim band, like a coin's edge
    g.fillStyle = '#ffe680'
    g.fillRect(0, 60, W, 3)
    g.fillStyle = '#a8680e'
    g.fillRect(0, 66, W, 3)
  },
  diamond: (g) => {
    // facets: a jittered grid split into triangles, each a different icy tone with a bright edge
    const r = rng(7)
    const cols = 12
    const rows = 6
    const pt = (cx: number, cy: number) => {
      const jx = cy === 0 || cy === rows ? 0 : (r() - 0.5) * 0.6
      const jy = cy === 0 || cy === rows ? 0 : (r() - 0.5) * 0.6
      return [((cx + jx) / cols) * W, ((cy + jy) / rows) * H]
    }
    const grid = Array.from({ length: rows + 1 }, (_, y) => Array.from({ length: cols + 1 }, (_, x) => pt(x % cols, y)))
    for (const row of grid) row[cols] = [row[0][0] + W, row[0][1]]
    const tones = ['#eaf8ff', '#bfe6ff', '#d8d0ff', '#ffffff', '#a8dcff', '#cfeefe', '#e8e0ff']
    g.lineWidth = 1.5
    g.strokeStyle = 'rgba(255,255,255,0.9)'
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const a = grid[y][x]
        const b = grid[y][x + 1]
        const c = grid[y + 1][x + 1]
        const d = grid[y + 1][x]
        for (const tri of [
          [a, b, c],
          [a, c, d],
        ]) {
          g.fillStyle = tones[Math.floor(r() * tones.length)]
          wrap((dx) => {
            g.beginPath()
            g.moveTo(tri[0][0] + dx, tri[0][1])
            g.lineTo(tri[1][0] + dx, tri[1][1])
            g.lineTo(tri[2][0] + dx, tri[2][1])
            g.closePath()
            g.fill()
            g.stroke()
          })
        }
      }
    // sparkles
    for (let i = 0; i < 10; i++) {
      const x = r() * W
      const y = 10 + r() * (H - 20)
      g.fillStyle = '#fff'
      wrap((dx) => {
        g.beginPath()
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * TAU
          const rad = k % 2 ? 1.2 : 5
          g.lineTo(x + dx + Math.cos(ang) * rad, y + Math.sin(ang) * rad)
        }
        g.fill()
      })
    }
  },
  granite: (g) => {
    const img = g.createImageData(W, H)
    plates(img, null, 11, 26, (t) => [112 + t * 40, 112 + t * 34, 140 + t * 36], [58, 56, 78], 1.6)
    g.putImageData(img, 0, 0)
    const r = rng(13)
    for (let i = 0; i < 260; i++) dot(g, r() * W, r() * H, 0.6 + r() * 0.8, r() < 0.5 ? 'rgba(30,28,44,0.5)' : 'rgba(230,226,255,0.5)')
  },
  lava: (g, glow) => {
    const img = g.createImageData(W, H)
    const gl = glow ? glow.createImageData(W, H) : null
    plates(img, gl, 17, 22, (t) => [58 + t * 26, 52 + t * 20, 54 + t * 18], [255, 96, 24], 2.6)
    g.putImageData(img, 0, 0)
    if (glow && gl) glow.putImageData(gl, 0, 0)
  },
  frost: (g) => {
    const grad = g.createLinearGradient(0, 0, W, H)
    grad.addColorStop(0, '#0f3a6e')
    grad.addColorStop(0.5, '#1f5f9e')
    grad.addColorStop(1, '#0c3264')
    g.fillStyle = grad
    g.fillRect(0, 0, W, H)
    const r = rng(19)
    // pale frosty clouds
    for (let i = 0; i < 18; i++) dot(g, r() * W, r() * H, 8 + r() * 18, 'rgba(200,236,255,0.16)')
    // white cracks: wandering lines that branch
    g.strokeStyle = 'rgba(240,250,255,0.9)'
    for (let i = 0; i < 26; i++) {
      let x = r() * W
      let y = r() * H
      let a = r() * TAU
      g.lineWidth = 1.2 + r() * 1.8
      const path: [number, number][] = [[x, y]]
      for (let k = 0; k < 9; k++) {
        a += (r() - 0.5) * 1.2
        x += Math.cos(a) * 9
        y += Math.sin(a) * 9
        path.push([x, y])
      }
      wrap((dx) => {
        g.beginPath()
        path.forEach(([px, py], j) => (j ? g.lineTo(px + dx, py) : g.moveTo(px + dx, py)))
        g.stroke()
      })
    }
    for (let i = 0; i < 14; i++) dot(g, r() * W, r() * H, 1 + r() * 2, '#ffffff')
  },
  ocean: (g) => {
    g.fillStyle = '#1a5ab8'
    g.fillRect(0, 0, W, H)
    // rolling wave bands, light crests with foam
    for (let b = 0; b < 7; b++) {
      const y0 = b * 19 + 4
      g.fillStyle = b % 2 ? '#2a78d8' : '#1f68c8'
      g.beginPath()
      g.moveTo(0, y0 + 20)
      for (let x = 0; x <= W; x += 4) g.lineTo(x, y0 + Math.sin((x / W) * TAU * 4 + b) * 5)
      g.lineTo(W, y0 + 20)
      g.fill()
      g.strokeStyle = 'rgba(220,245,255,0.9)'
      g.lineWidth = 2
      g.beginPath()
      for (let x = 0; x <= W; x += 4) g.lineTo(x, y0 + Math.sin((x / W) * TAU * 4 + b) * 5)
      g.stroke()
    }
    const r = rng(23)
    for (let i = 0; i < 30; i++) dot(g, r() * W, r() * H, 1 + r() * 1.6, 'rgba(230,250,255,0.85)')
  },
  meadow: (g) => {
    g.fillStyle = '#4a9a2a'
    g.fillRect(0, 0, W, H)
    const r = rng(29)
    // grass: short strokes in three greens
    for (let i = 0; i < 900; i++) {
      const x = r() * W
      const y = r() * H
      g.strokeStyle = ['#2f7a1c', '#6cc03a', '#8ad84a'][i % 3]
      g.lineWidth = 1.4
      wrap((dx) => {
        g.beginPath()
        g.moveTo(x + dx, y)
        g.lineTo(x + dx + (r() - 0.5) * 3, y - 4)
        g.stroke()
      })
    }
    // grey rocks poking out
    for (let i = 0; i < 9; i++) {
      const x = r() * W
      const y = 14 + r() * (H - 28)
      const s = 6 + r() * 7
      dot(g, x + 1.5, y + 2, s, '#3a3a40')
      dot(g, x, y, s, '#8a8a96')
      dot(g, x - s * 0.3, y - s * 0.3, s * 0.4, '#b4b4c0')
    }
    // yellow flowers
    for (let i = 0; i < 26; i++) {
      const x = r() * W
      const y = r() * H
      for (let p = 0; p < 5; p++) dot(g, x + Math.cos((p / 5) * TAU) * 2.6, y + Math.sin((p / 5) * TAU) * 2.6, 2, '#ffe24a')
      dot(g, x, y, 1.4, '#ff9a1a')
    }
  },
  timber: (g) => {
    const rows = 8
    const ph = H / rows
    const r = rng(31)
    for (let row = 0; row < rows; row++) {
      const t = r()
      g.fillStyle = `rgb(${196 + t * 30},${124 + t * 20},${68 + t * 12})`
      g.fillRect(0, row * ph, W, ph)
      // grain lines
      g.strokeStyle = 'rgba(120,64,24,0.35)'
      g.lineWidth = 1
      for (let k = 0; k < 3; k++) {
        const yy = row * ph + 3 + k * 4 + r() * 2
        g.beginPath()
        for (let x = 0; x <= W; x += 8) g.lineTo(x, yy + Math.sin(x / 20 + row + k) * 1.2)
        g.stroke()
      }
      // lit top edge, dark gap, and a butt joint somewhere in the row
      g.fillStyle = 'rgba(255,230,190,0.35)'
      g.fillRect(0, row * ph + 1, W, 2)
      g.fillStyle = '#5a3018'
      g.fillRect(0, row * ph, W, 1.4)
      const j = r() * W
      g.fillRect(j, row * ph, 2, ph)
      g.fillRect((j + W / 2) % W, row * ph, 2, ph)
    }
  },
  knit: (g) => {
    // knitted wool: columns of V stitches, each leg a soft lit loop, dark gaps between columns
    g.fillStyle = '#1f5a2a'
    g.fillRect(0, 0, W, H)
    const cols = 12
    const cw = W / cols
    const rh = 11
    for (let c = 0; c < cols; c++)
      for (let row = -1; row < H / rh + 1; row++) {
        const cx = (c + 0.5) * cw
        const y = row * rh
        for (const side of [-1, 1]) {
          const x = cx + side * cw * 0.22
          const grad = g.createLinearGradient(x, y - 3, x, y + 6)
          grad.addColorStop(0, '#7ad08a')
          grad.addColorStop(0.5, '#3e9a4e')
          grad.addColorStop(1, '#245e30')
          g.fillStyle = grad
          g.beginPath()
          g.ellipse(x, y + 2, cw * 0.24, rh * 0.62, side * 0.55, 0, TAU)
          g.fill()
        }
      }
  },
  blocks: (g) => {
    // a pile of toy building bricks: chunky coloured blocks with round studs
    g.fillStyle = '#2a3a8a'
    g.fillRect(0, 0, W, H)
    const r = rng(41)
    const COLORS = ['#e0332e', '#f5c400', '#2f62d8', '#2fa84a', '#f5c400', '#e0332e', '#2f62d8', '#f0f0f0']
    const shade = (hex: string, k: number) => {
      const n = parseInt(hex.slice(1), 16)
      const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)))
      return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`
    }
    for (let i = 0; i < 520; i++) {
      const studs = r() < 0.5 ? 2 : 3
      const across = r() < 0.6
      const bw = across ? studs * 9 : 12
      const bh = across ? 11 : studs * 7
      const x = r() * W
      const y = r() * H - bh / 2
      const col = COLORS[Math.floor(r() * COLORS.length)]
      wrap((dx) => {
        g.fillStyle = shade(col, 0.55)
        g.fillRect(x + dx - 1, y - 1, bw + 2, bh + 2)
        g.fillStyle = col
        g.fillRect(x + dx, y, bw, bh)
        g.fillStyle = shade(col, 1.25)
        g.fillRect(x + dx, y, bw, 2)
      })
      for (let k = 0; k < studs; k++) {
        const sx = across ? x + 4.5 + k * 9 : x + 6
        const sy = across ? y + bh / 2 : y + 3.5 + k * 7
        dot(g, sx + 0.6, sy + 0.8, 2.8, shade(col, 0.6))
        dot(g, sx, sy, 2.6, col)
        dot(g, sx - 0.8, sy - 0.8, 1, shade(col, 1.5))
      }
    }
  },
  kraken: (g) => {
    // coiled tentacles: tapering curls, lit on top, with pale suckers along their inner edge
    g.fillStyle = '#6a2c40'
    g.fillRect(0, 0, W, H)
    const r = rng(43)
    g.lineCap = 'round'
    for (let i = 0; i < 70; i++) {
      let x = r() * W
      let y = r() * H
      let a = r() * TAU
      const turn = (r() < 0.5 ? -1 : 1) * (0.12 + r() * 0.1)
      const steps = 26
      const pts: [number, number, number][] = []
      for (let k = 0; k < steps; k++) {
        pts.push([x, y, a])
        a += turn * (1 + k / 8) // tighter towards the tip, so it curls
        x += Math.cos(a) * 3.2
        y += Math.sin(a) * 3.2
      }
      const width = (k: number) => 9 * (1 - k / steps) + 1.5
      for (const [pass, colour, extra] of [
        [0, '#2a0f1a', 2.5],
        [1, '#a8506a', 0],
        [2, '#d4809a', -0.55],
      ] as const)
        for (let k = 0; k < steps - 1; k++) {
          const [x0, y0] = pts[k]
          const [x1, y1] = pts[k + 1]
          const w = pass === 2 ? width(k) * 0.4 : width(k) + extra
          g.strokeStyle = colour
          g.lineWidth = w
          wrap((dx) => {
            g.beginPath()
            g.moveTo(x0 + dx - (pass === 2 ? 1 : 0), y0 - (pass === 2 ? 1 : 0))
            g.lineTo(x1 + dx - (pass === 2 ? 1 : 0), y1 - (pass === 2 ? 1 : 0))
            g.stroke()
          })
        }
      for (let k = 1; k < steps - 3; k += 2) {
        const [px, py, pa] = pts[k]
        const off = width(k) * 0.42 * Math.sign(turn)
        const sx = px + Math.cos(pa + Math.PI / 2) * off
        const sy = py + Math.sin(pa + Math.PI / 2) * off
        dot(g, sx, sy, Math.max(0.8, width(k) * 0.2), '#f4c8d4')
        dot(g, sx, sy, Math.max(0.4, width(k) * 0.08), '#8a3a50')
      }
    }
  },
  candy: (g) => {
    g.fillStyle = '#fff4fa'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#ff4fa3'
    // diagonal stripes that meet up round the ball: 8 stripes across one width
    for (let k = -4; k < 12; k++) {
      const x = k * 32
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x + 16, 0)
      g.lineTo(x + 16 + H * 0.5, H)
      g.lineTo(x + H * 0.5, H)
      g.fill()
    }
  },
  dots: (g) => {
    g.fillStyle = '#1ac0b4'
    g.fillRect(0, 0, W, H)
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 12; x++) dot(g, ((x + (y % 2) * 0.5) / 12) * W, (y + 0.5) * (H / 6), 6, '#f4fffd')
  },
  galaxy: (g, glow) => {
    g.fillStyle = '#140a2e'
    g.fillRect(0, 0, W, H)
    const r = rng(37)
    // nebula clouds
    for (let i = 0; i < 26; i++) dot(g, r() * W, r() * H, 10 + r() * 22, ['rgba(120,40,200,0.18)', 'rgba(40,90,220,0.16)', 'rgba(230,60,170,0.14)'][i % 3])
    // stars, which also light the glow map
    if (glow) {
      glow.fillStyle = '#000'
      glow.fillRect(0, 0, W, H)
    }
    for (let i = 0; i < 90; i++) {
      const x = r() * W
      const y = r() * H
      const s = r() < 0.12 ? 1.8 : 0.8
      dot(g, x, y, s, '#ffffff')
      if (glow) dot(glow, x, y, s + 0.4, '#ffffff')
    }
  },
  racer: (g) => {
    const n = 16
    const cell = W / n
    for (let y = 0; y < H / cell; y++)
      for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 ? '#f6f6f6' : '#e02a2a'
        g.fillRect(x * cell, y * cell, cell, cell)
      }
    // a black racing band round the middle
    g.fillStyle = '#1a1a20'
    g.fillRect(0, H / 2 - 10, W, 20)
    g.fillStyle = '#ffd23a'
    g.fillRect(0, H / 2 - 2, W, 4)
  },
  berry: (g) => {
    g.fillStyle = '#7a2ad8'
    g.fillRect(0, 0, W, H)
    // zigzag bands
    for (let b = 0; b < 5; b++) {
      const y0 = 12 + b * 24
      g.strokeStyle = b % 2 ? '#ff7ad8' : '#c8a0ff'
      g.lineWidth = 6
      g.beginPath()
      for (let x = 0; x <= W; x += 16) g.lineTo(x, y0 + ((x / 16) % 2 ? 7 : -7))
      g.stroke()
    }
  },
}

/** Paint a skin's maps onto fresh canvases. */
export function paintSkin(id: SkinId): { color: HTMLCanvasElement; glow: HTMLCanvasElement | null } {
  const make = () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return c
  }
  const color = make()
  const hasGlow = id === 'lava' || id === 'galaxy'
  const glow = hasGlow ? make() : null
  const g = color.getContext('2d')
  if (g) PAINT[id](g, glow?.getContext('2d') ?? null)
  return { color, glow }
}

const previews = new Map<SkinId, string>()

/** A small round picture of the ball for the menu: the front of the map, shaded like a sphere. */
export function skinPreview(id: SkinId): string {
  const hit = previews.get(id)
  if (hit) return hit
  const S = 72
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')
  if (!g) return ''
  const { color } = paintSkin(id)
  g.save()
  g.beginPath()
  g.arc(S / 2, S / 2, S / 2 - 1, 0, TAU)
  g.clip()
  // the middle half of the map is what faces you
  g.drawImage(color, W * 0.25, 0, W * 0.5, H, 0, 0, S, S)
  const shade = g.createRadialGradient(S * 0.36, S * 0.32, S * 0.04, S / 2, S / 2, S / 2)
  shade.addColorStop(0, 'rgba(255,255,255,0.55)')
  shade.addColorStop(0.35, 'rgba(255,255,255,0)')
  shade.addColorStop(0.8, 'rgba(0,0,0,0.12)')
  shade.addColorStop(1, 'rgba(0,0,0,0.45)')
  g.fillStyle = shade
  g.fillRect(0, 0, S, S)
  g.restore()
  const url = c.toDataURL()
  previews.set(id, url)
  return url
}
