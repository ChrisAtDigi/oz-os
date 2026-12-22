/**
 * Ball skins: the player's orb is a ball, so a skin is a texture wrapped round it plus a few
 * material settings (shine, metal, glow). Every skin is painted here in code as a wrap-around
 * map (left edge meets right edge), laid out on a 256×128 grid and painted at four times that
 * for detail, with a height map beside it so stitches, grain and studs catch the ball's lamp.
 * The Galaxy is drawn by a shader on the ball instead (see orb.ts); its painting is only the
 * menu picture. The choice is kept on this device.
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
  /** How strongly the height map raises the surface; 0 for a smooth ball. */
  bump: number
  /** Drawn live by a shader on the ball rather than painted. */
  shader?: 'galaxy'
}

export const SKINS: readonly Skin[] = [
  { id: 'classic', name: 'Classic', roughness: 0.4, metalness: 0, emissive: 0xffb400, glow: 0.45, lamp: 0xffc94a, bump: 0 },
  { id: 'gold', name: 'Gold', roughness: 0.25, metalness: 0.5, emissive: 0xffffff, glow: 0.4, lamp: 0xffd36a, bump: 1.2 },
  { id: 'diamond', name: 'Diamond', roughness: 0.05, metalness: 0.2, emissive: 0xffffff, glow: 0.45, lamp: 0xd8f0ff, bump: 1.4 },
  { id: 'granite', name: 'Granite', roughness: 0.85, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xe8e0ff, bump: 2.4 },
  { id: 'lava', name: 'Lava', roughness: 0.7, metalness: 0, emissive: 0xffffff, glow: 1.4, lamp: 0xff7a3a, bump: 3 },
  { id: 'frost', name: 'Frost', roughness: 0.12, metalness: 0.1, emissive: 0xffffff, glow: 0.35, lamp: 0xa8e0ff, bump: 1.4 },
  { id: 'ocean', name: 'Ocean', roughness: 0.18, metalness: 0.05, emissive: 0xffffff, glow: 0.35, lamp: 0x8ad0ff, bump: 1.1 },
  { id: 'meadow', name: 'Meadow', roughness: 0.8, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xe8ffb0, bump: 1.6 },
  { id: 'timber', name: 'Timber', roughness: 0.75, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xffc98a, bump: 2.2 },
  { id: 'knit', name: 'Knit', roughness: 0.95, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xd0ffc0, bump: 3.2 },
  { id: 'blocks', name: 'Blocks', roughness: 0.3, metalness: 0, emissive: 0xffffff, glow: 0.35, lamp: 0xfff0c0, bump: 2 },
  { id: 'kraken', name: 'Kraken', roughness: 0.45, metalness: 0, emissive: 0xffffff, glow: 0.3, lamp: 0xffb8d0, bump: 2.2 },
  { id: 'candy', name: 'Candy', roughness: 0.3, metalness: 0, emissive: 0xffffff, glow: 0.35, lamp: 0xffb0d8, bump: 0.9 },
  { id: 'dots', name: 'Dots', roughness: 0.35, metalness: 0, emissive: 0xffffff, glow: 0.35, lamp: 0xa0fff4, bump: 1.6 },
  { id: 'galaxy', name: 'Galaxy', roughness: 0.12, metalness: 0, emissive: 0xffffff, glow: 1, lamp: 0xc8a8ff, bump: 0, shader: 'galaxy' },
  { id: 'racer', name: 'Racer', roughness: 0.3, metalness: 0.1, emissive: 0xffffff, glow: 0.3, lamp: 0xffd0c0, bump: 0.7 },
  { id: 'berry', name: 'Berry', roughness: 0.35, metalness: 0, emissive: 0xffffff, glow: 0.35, lamp: 0xe0b0ff, bump: 2.2 },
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

/** The layout grid every painter draws on; the canvases are `SCALE` times bigger. */
const W = 256
const H = 128
const SCALE = 4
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

/** A steady per-pixel grain, 0 to 1. */
function grain(x: number, y: number) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

type G = CanvasRenderingContext2D

/** Draw something three times, shifted a width left and right, so it wraps round the ball. */
function wrap(draw: (dx: number) => void) {
  for (const dx of [-W, 0, W]) draw(dx)
}

function dot(g: G, x: number, y: number, r: number, fill: string | CanvasGradient) {
  g.fillStyle = fill
  wrap((dx) => {
    g.beginPath()
    g.arc(x + dx, y, r, 0, TAU)
    g.fill()
  })
}

/** A raised dome on the height map: bright in the middle, falling to nothing at its edge. */
function dome(h: G, x: number, y: number, r: number, peak = 1) {
  wrap((dx) => {
    const grad = h.createRadialGradient(x + dx, y, 0, x + dx, y, r)
    grad.addColorStop(0, `rgba(255,255,255,${peak})`)
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    h.fillStyle = grad
    h.beginPath()
    h.arc(x + dx, y, r, 0, TAU)
    h.fill()
  })
}

function fill(g: G | null, colour: string) {
  if (!g) return
  g.fillStyle = colour
  g.fillRect(0, 0, W, H)
}

/** A wandering line of `steps` segments, `len` apart, turning by up to `wobble` each step. */
function wander(r: () => number, x: number, y: number, a: number, steps: number, len: number, wobble: number) {
  const pts: [number, number][] = [[x, y]]
  for (let k = 0; k < steps; k++) {
    a += (r() - 0.5) * wobble
    x += Math.cos(a) * len
    y += Math.sin(a) * len
    pts.push([x, y])
  }
  return pts
}

function strokePath(g: G, pts: [number, number][], style: string, width: number) {
  g.strokeStyle = style
  g.lineWidth = width
  wrap((dx) => {
    g.beginPath()
    pts.forEach(([px, py], j) => (j ? g.lineTo(px + dx, py) : g.moveTo(px + dx, py)))
    g.stroke()
  })
}

/**
 * Plates of stone (cell pattern, wrapping left to right), worked pixel by pixel at full size:
 * each plate gets its tone, a lit upper rim and a fine grain; the seams take `joint`. The glow
 * map lights the seams; the height map raises the plates and sinks the seams.
 */
function plates(
  g: G,
  glow: G | null,
  h: G | null,
  seed: number,
  count: number,
  body: (tone: number) => [number, number, number],
  joint: [number, number, number],
  seam: number,
) {
  const S = g.canvas.width / W
  const w = W * S
  const hh = H * S
  const img = g.createImageData(w, hh)
  const gl = glow ? glow.createImageData(w, hh) : null
  const ht = h ? h.createImageData(w, hh) : null
  const r = rng(seed)
  const pts = Array.from({ length: count }, () => ({ x: r() * W, y: 6 + r() * (H - 12), t: r() }))
  for (let py = 0; py < hh; py++)
    for (let px = 0; px < w; px++) {
      const x = px / S
      const y = py / S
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
      const i = (py * w + px) * 4
      const n = grain(px, py)
      let c = body(best.t)
      let k = 0.9 + n * 0.2
      let height = 150 + best.t * 50 + (n - 0.5) * 40
      if (edge < seam) {
        c = joint
        k = 1
        height = 30 * (edge / seam)
        if (gl) {
          const t = 1 - edge / seam
          gl.data[i] = 255 * t
          gl.data[i + 1] = 120 * t
          gl.data[i + 2] = 30 * t
        }
      } else if (edge < seam + 4) {
        k *= by < 0 ? 1.18 : 0.82
        height += by < 0 ? 30 : -20
      }
      img.data[i] = Math.min(255, c[0] * k)
      img.data[i + 1] = Math.min(255, c[1] * k)
      img.data[i + 2] = Math.min(255, c[2] * k)
      img.data[i + 3] = 255
      if (gl) gl.data[i + 3] = 255
      if (ht) {
        ht.data[i] = ht.data[i + 1] = ht.data[i + 2] = Math.max(0, Math.min(255, height))
        ht.data[i + 3] = 255
      }
    }
  g.putImageData(img, 0, 0)
  if (glow && gl) glow.putImageData(gl, 0, 0)
  if (h && ht) h.putImageData(ht, 0, 0)
}

/**
 * Paints a skin's colour map, its glow map if it has one, and its height map (null when only
 * a picture is wanted). A painter that leaves the height map alone gets one from its colours.
 */
const PAINT: Record<SkinId, (g: G, glow: G | null, h: G | null) => void> = {
  classic: (g) => {
    // the original ball: sunny yellow, an orange belt and seams, two light dots
    fill(g, '#ffd43d')
    g.fillStyle = '#ffae00'
    g.fillRect(0, 56, W, 16)
    g.fillRect(0, 0, 16, H)
    g.fillRect(128, 0, 16, H)
    dot(g, 64, 32, 12, '#fff1a8')
    dot(g, 192, 96, 10, '#fff1a8')
  },
  gold: (g, _glow, h) => {
    const grad = g.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, '#fff2a8')
    grad.addColorStop(0.3, '#ffcf3a')
    grad.addColorStop(0.55, '#d8961a')
    grad.addColorStop(0.8, '#ffd84a')
    grad.addColorStop(1, '#a8680e')
    g.fillStyle = grad
    g.fillRect(0, 0, W, H)
    fill(h, '#9a9a9a')
    const r = rng(3)
    // brushed: fine streaks round the ball
    for (let i = 0; i < 700; i++) {
      const y = r() * H
      const x = r() * W
      const len = 6 + r() * 30
      g.strokeStyle = r() < 0.5 ? 'rgba(255,250,215,0.14)' : 'rgba(150,90,10,0.12)'
      g.lineWidth = 0.25
      wrap((dx) => {
        g.beginPath()
        g.moveTo(x + dx, y)
        g.lineTo(x + dx + len, y + (r() - 0.5) * 0.6)
        g.stroke()
      })
    }
    // hammered: shallow dents, each with a bright rim and a darker hollow
    for (let i = 0; i < 260; i++) {
      const x = r() * W
      const y = r() * H
      const rad = 1.6 + r() * 3.4
      dot(g, x, y, rad, 'rgba(255,248,210,0.12)')
      dot(g, x + rad * 0.15, y + rad * 0.15, rad * 0.7, 'rgba(140,80,8,0.12)')
      if (h)
        wrap((dx) => {
          const d = h.createRadialGradient(x + dx, y, 0, x + dx, y, rad)
          d.addColorStop(0, 'rgba(40,40,40,0.55)')
          d.addColorStop(1, 'rgba(40,40,40,0)')
          h.fillStyle = d
          h.beginPath()
          h.arc(x + dx, y, rad, 0, TAU)
          h.fill()
        })
    }
    for (let i = 0; i < 90; i++) dot(g, r() * W, r() * H, 0.4 + r() * 0.8, r() < 0.5 ? '#fffbe0' : '#b87810')
    // a raised rim band, like a coin's edge, milled with fine notches
    g.fillStyle = '#ffe680'
    g.fillRect(0, 60, W, 3)
    g.fillStyle = '#a8680e'
    g.fillRect(0, 66, W, 3)
    g.fillStyle = 'rgba(120,70,8,0.5)'
    for (let x = 0; x < W; x += 1.5) g.fillRect(x, 60, 0.5, 3)
    if (h) {
      h.fillStyle = '#ffffff'
      h.fillRect(0, 60, W, 3)
      h.fillStyle = '#202020'
      h.fillRect(0, 63.2, W, 0.6)
      h.fillStyle = '#e0e0e0'
      h.fillRect(0, 66, W, 3)
    }
  },
  diamond: (g, _glow, h) => {
    // facets: a jittered grid split into triangles, each a different icy tone and height, with bright edges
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
          const tone = tones[Math.floor(r() * tones.length)]
          const lift = Math.round(90 + r() * 140)
          const path = (ctx: G, dx: number) => {
            ctx.beginPath()
            ctx.moveTo(tri[0][0] + dx, tri[0][1])
            ctx.lineTo(tri[1][0] + dx, tri[1][1])
            ctx.lineTo(tri[2][0] + dx, tri[2][1])
            ctx.closePath()
          }
          wrap((dx) => {
            // each facet catches the light from one side: a soft gradient across it
            const lg = g.createLinearGradient(tri[0][0] + dx, tri[0][1], tri[2][0] + dx, tri[2][1])
            lg.addColorStop(0, tone)
            lg.addColorStop(1, '#9fc8ee')
            path(g, dx)
            g.fillStyle = lg
            g.fill()
            g.strokeStyle = 'rgba(255,255,255,0.95)'
            g.lineWidth = 0.9
            g.stroke()
            if (h) {
              path(h, dx)
              h.fillStyle = `rgb(${lift},${lift},${lift})`
              h.fill()
              h.strokeStyle = '#ffffff'
              h.lineWidth = 0.7
              h.stroke()
            }
          })
        }
      }
    // inner fire: faint rainbow glints inside the stone
    for (let i = 0; i < 40; i++) dot(g, r() * W, r() * H, 1 + r() * 3, `hsla(${Math.floor(r() * 360)},90%,75%,0.18)`)
    // sparkles
    for (let i = 0; i < 16; i++) {
      const x = r() * W
      const y = 10 + r() * (H - 20)
      g.fillStyle = '#fff'
      wrap((dx) => {
        g.beginPath()
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * TAU
          const rad = k % 2 ? 0.8 : 4
          g.lineTo(x + dx + Math.cos(ang) * rad, y + Math.sin(ang) * rad)
        }
        g.fill()
      })
    }
  },
  granite: (g, _glow, h) => {
    plates(g, null, h, 11, 26, (t) => [112 + t * 40, 112 + t * 34, 140 + t * 36], [58, 56, 78], 1.6)
    const r = rng(13)
    // speckled: thousands of fine flecks of quartz, mica and dark mineral
    const flecks = ['rgba(30,28,44,0.6)', 'rgba(230,226,255,0.55)', 'rgba(160,150,200,0.5)', 'rgba(255,255,255,0.7)', 'rgba(70,60,90,0.5)']
    for (let i = 0; i < 4200; i++) {
      const x = r() * W
      const y = r() * H
      const rad = 0.15 + r() * 0.45
      const f = flecks[Math.floor(r() * flecks.length)]
      dot(g, x, y, rad, f)
      if (h && r() < 0.5) dot(h, x, y, rad, r() < 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.3)')
    }
    // hairline veins
    for (let i = 0; i < 18; i++) strokePath(g, wander(r, r() * W, r() * H, r() * TAU, 14, 2.4, 0.9), 'rgba(235,230,255,0.35)', 0.3)
  },
  lava: (g, glow, h) => {
    plates(g, glow, h, 17, 22, (t) => [58 + t * 26, 52 + t * 20, 54 + t * 18], [255, 96, 24], 2.6)
    const r = rng(18)
    // a cooled, pitted crust with ash and ember flecks
    for (let i = 0; i < 2600; i++) {
      const x = r() * W
      const y = r() * H
      const ember = r() < 0.08
      dot(g, x, y, 0.2 + r() * 0.5, ember ? 'rgba(255,120,40,0.7)' : r() < 0.5 ? 'rgba(20,16,18,0.5)' : 'rgba(140,120,120,0.35)')
      if (h && !ember) dot(h, x, y, 0.3 + r() * 0.4, 'rgba(0,0,0,0.3)')
      if (glow && ember) dot(glow, x, y, 0.5, 'rgba(255,110,30,0.8)')
    }
  },
  frost: (g, _glow, h) => {
    const grad = g.createLinearGradient(0, 0, W, H)
    grad.addColorStop(0, '#0f3a6e')
    grad.addColorStop(0.5, '#1f5f9e')
    grad.addColorStop(1, '#0c3264')
    g.fillStyle = grad
    g.fillRect(0, 0, W, H)
    fill(h, '#a0a0a0')
    const r = rng(19)
    // pale frosty clouds
    for (let i = 0; i < 30; i++) dot(g, r() * W, r() * H, 6 + r() * 18, 'rgba(200,236,255,0.12)')
    // frost ferns: a stem with feathery barbs either side
    for (let i = 0; i < 46; i++) {
      const stem = wander(r, r() * W, r() * H, r() * TAU, 8, 1.6, 0.5)
      strokePath(g, stem, 'rgba(225,245,255,0.55)', 0.35)
      for (let k = 1; k < stem.length - 1; k++) {
        const [x, y] = stem[k]
        const [nx, ny] = stem[k + 1]
        const a = Math.atan2(ny - y, nx - x)
        for (const side of [-1, 1]) {
          const len = 1.4 + (stem.length - k) * 0.25
          const b: [number, number][] = [
            [x, y],
            [x + Math.cos(a + side * 0.9) * len, y + Math.sin(a + side * 0.9) * len],
          ]
          strokePath(g, b, 'rgba(225,245,255,0.4)', 0.22)
          if (h) strokePath(h, b, 'rgba(255,255,255,0.5)', 0.3)
        }
      }
      if (h) strokePath(h, stem, 'rgba(255,255,255,0.7)', 0.45)
    }
    // white cracks, engraved into the ice
    for (let i = 0; i < 26; i++) {
      const path = wander(r, r() * W, r() * H, r() * TAU, 9, 9, 1.2)
      const width = 0.8 + r() * 1.2
      strokePath(g, path, 'rgba(240,250,255,0.9)', width)
      strokePath(g, path, 'rgba(255,255,255,1)', width * 0.35)
      if (h) strokePath(h, path, '#101010', width)
    }
    for (let i = 0; i < 160; i++) dot(g, r() * W, r() * H, 0.3 + r() * 0.9, '#ffffff')
  },
  ocean: (g) => {
    fill(g, '#1a5ab8')
    // rolling wave bands, light crests with foam
    for (let b = 0; b < 7; b++) {
      const y0 = b * 19 + 4
      const wave = (x: number) => y0 + Math.sin((x / W) * TAU * 4 + b) * 5 + Math.sin((x / W) * TAU * 11 + b * 2) * 1.2
      const body = g.createLinearGradient(0, y0 - 5, 0, y0 + 20)
      body.addColorStop(0, b % 2 ? '#3a88e0' : '#2f78d0')
      body.addColorStop(1, '#163f8a')
      g.fillStyle = body
      g.beginPath()
      g.moveTo(0, y0 + 20)
      for (let x = 0; x <= W; x += 1) g.lineTo(x, wave(x))
      g.lineTo(W, y0 + 20)
      g.fill()
      g.strokeStyle = 'rgba(220,245,255,0.95)'
      g.lineWidth = 1.4
      g.beginPath()
      for (let x = 0; x <= W; x += 1) g.lineTo(x, wave(x))
      g.stroke()
      // foam lace hanging off each crest
      const r = rng(60 + b)
      for (let i = 0; i < 160; i++) {
        const x = r() * W
        dot(g, x, wave(x) + 0.5 + r() * 3, 0.2 + r() * 0.6, 'rgba(235,250,255,0.7)')
      }
    }
    const r = rng(23)
    // ripples: little curved glints all over the water
    for (let i = 0; i < 900; i++) {
      const x = r() * W
      const y = r() * H
      const rad = 1.5 + r() * 3
      const a = -Math.PI / 2 + (r() - 0.5) * 0.6
      g.strokeStyle = `rgba(190,230,255,${0.12 + r() * 0.2})`
      g.lineWidth = 0.25
      wrap((dx) => {
        g.beginPath()
        g.arc(x + dx, y + rad, rad, a - 0.5, a + 0.5)
        g.stroke()
      })
    }
    for (let i = 0; i < 60; i++) dot(g, r() * W, r() * H, 0.4 + r() * 0.8, 'rgba(230,250,255,0.85)')
  },
  meadow: (g) => {
    fill(g, '#3e8a24')
    const r = rng(29)
    // soil showing through
    for (let i = 0; i < 160; i++) dot(g, r() * W, r() * H, 0.6 + r() * 1.6, 'rgba(70,50,20,0.25)')
    // grass: thousands of thin tapering blades in five greens
    const greens = ['#2a6e18', '#4a9a2a', '#6cc03a', '#8ad84a', '#a8e86a']
    for (let i = 0; i < 4200; i++) {
      const x = r() * W
      const y = r() * H
      const len = 2.5 + r() * 4
      const lean = (r() - 0.5) * 3
      g.strokeStyle = greens[Math.floor(r() * greens.length)]
      g.lineWidth = 0.35 + r() * 0.35
      wrap((dx) => {
        g.beginPath()
        g.moveTo(x + dx, y)
        g.quadraticCurveTo(x + dx + lean * 0.3, y - len * 0.6, x + dx + lean, y - len)
        g.stroke()
      })
    }
    // grey rocks poking out, with a little moss
    for (let i = 0; i < 9; i++) {
      const x = r() * W
      const y = 14 + r() * (H - 28)
      const s = 5 + r() * 6
      dot(g, x + 1.2, y + 1.6, s, '#2e2e34')
      dot(g, x, y, s, '#84848f')
      for (let k = 0; k < 30; k++) dot(g, x + (r() - 0.5) * s * 1.4, y + (r() - 0.5) * s * 1.4, 0.3 + r() * 0.4, r() < 0.5 ? '#6a6a76' : '#a0a0ac')
      dot(g, x - s * 0.3, y - s * 0.3, s * 0.35, '#b4b4c0')
      dot(g, x + s * 0.2, y + s * 0.5, s * 0.3, 'rgba(90,150,40,0.7)')
    }
    // flowers: yellow buttercups and white daisies, petal by petal
    for (let i = 0; i < 40; i++) {
      const x = r() * W
      const y = r() * H
      const daisy = r() < 0.4
      const petals = daisy ? 8 : 5
      const pr = daisy ? 2 : 1.6
      for (let p = 0; p < petals; p++) {
        const a = (p / petals) * TAU
        dot(g, x + Math.cos(a) * pr, y + Math.sin(a) * pr, daisy ? 0.9 : 1.3, daisy ? '#ffffff' : '#ffe24a')
      }
      dot(g, x, y, daisy ? 1.1 : 1, daisy ? '#ffcc22' : '#ff9a1a')
    }
  },
  timber: (g, _glow, h) => {
    const rows = 8
    const ph = H / rows
    const r = rng(31)
    for (let row = 0; row < rows; row++) {
      const y0 = row * ph
      const t = r()
      const base = g.createLinearGradient(0, y0, 0, y0 + ph)
      base.addColorStop(0, `rgb(${206 + t * 30},${134 + t * 20},${74 + t * 12})`)
      base.addColorStop(1, `rgb(${176 + t * 30},${108 + t * 20},${58 + t * 12})`)
      g.fillStyle = base
      g.fillRect(0, y0, W, ph)
      if (h) {
        h.fillStyle = '#b4b4b4'
        h.fillRect(0, y0, W, ph)
      }
      // a knot or two, and grain that flows round them
      const knots = Array.from({ length: 1 + Math.floor(r() * 2) }, () => ({ x: r() * W, y: y0 + 4 + r() * (ph - 8), s: 1.6 + r() * 1.8 }))
      const bend = (x: number, y: number) => {
        let off = 0
        for (const k of knots) {
          let dx = x - k.x
          if (dx > W / 2) dx -= W
          if (dx < -W / 2) dx += W
          const d = dx * dx / (k.s * k.s * 9) + ((y - k.y) * (y - k.y)) / (k.s * k.s * 2)
          off += Math.sign(y - k.y || 1) * k.s * 1.4 * Math.exp(-d)
        }
        return off
      }
      for (let k = 0; k < 22; k++) {
        const yy = y0 + 0.8 + (k / 22) * (ph - 1.6) + (r() - 0.5) * 0.4
        const dark = r() < 0.55
        const style = dark ? `rgba(110,56,18,${0.18 + r() * 0.3})` : `rgba(255,220,170,${0.08 + r() * 0.12})`
        const width = 0.2 + r() * 0.35
        const phase = r() * TAU
        const pts: [number, number][] = []
        for (let x = 0; x <= W; x += 2) pts.push([x, yy + Math.sin(x / 23 + phase) * 0.5 + bend(x, yy)])
        g.strokeStyle = style
        g.lineWidth = width
        g.beginPath()
        pts.forEach(([px, py], j) => (j ? g.lineTo(px, py) : g.moveTo(px, py)))
        g.stroke()
        if (h && dark) {
          h.strokeStyle = 'rgba(60,60,60,0.5)'
          h.lineWidth = width
          h.beginPath()
          pts.forEach(([px, py], j) => (j ? h.lineTo(px, py) : h.moveTo(px, py)))
          h.stroke()
        }
      }
      for (const k of knots) {
        for (let ring = 4; ring >= 1; ring--) {
          g.strokeStyle = `rgba(90,44,14,${0.25 + (4 - ring) * 0.12})`
          g.lineWidth = 0.4
          wrap((dx) => {
            g.beginPath()
            g.ellipse(k.x + dx, k.y, k.s * ring * 0.55, k.s * ring * 0.32, 0, 0, TAU)
            g.stroke()
          })
        }
        dot(g, k.x, k.y, k.s * 0.4, '#4a2408')
        if (h) dot(h, k.x, k.y, k.s * 1.2, 'rgba(70,70,70,0.6)')
      }
      // lit top edge, dark gap, and two butt joints with nail heads
      g.fillStyle = 'rgba(255,232,195,0.45)'
      g.fillRect(0, y0 + 1, W, 0.8)
      g.fillStyle = '#4a2410'
      g.fillRect(0, y0, W, 1)
      if (h) {
        h.fillStyle = '#000000'
        h.fillRect(0, y0, W, 1.1)
      }
      const j = r() * W
      for (const jx of [j, (j + W / 2) % W]) {
        g.fillStyle = '#4a2410'
        g.fillRect(jx, y0, 1.1, ph)
        if (h) {
          h.fillStyle = '#000000'
          h.fillRect(jx, y0, 1.1, ph)
        }
        for (const side of [-2.4, 3.4])
          for (const ny of [y0 + 4, y0 + ph - 4]) {
            dot(g, jx + side, ny, 0.9, '#3a3a40')
            dot(g, jx + side - 0.25, ny - 0.25, 0.35, '#b0b0bc')
            if (h) dot(h, jx + side, ny, 0.9, '#ffffff')
          }
      }
    }
  },
  knit: (g, _glow, h) => {
    // a knitted jumper: columns of V stitches, every leg a plump loop of twisted yarn with
    // the ply showing, deep gaps between, a cream and red band round the middle and a woolly fuzz
    fill(g, '#0c2a14')
    fill(h, '#000000')
    const cols = 16
    const cw = W / cols
    const rh = 8
    const rows = H / rh
    const yarn = (row: number) => {
      if (row === 7 || row === 8) return ['#fff8e6', '#e6dcc2', '#b8ab8a']
      if (row === 6 || row === 9) return ['#ff6a5a', '#c8352e', '#7a1a16']
      return ['#86dc94', '#3e9a4e', '#1c5a2a']
    }
    for (let c = -1; c <= cols; c++)
      for (let row = -1; row <= rows; row++) {
        const [light, mid, dark] = yarn(((row % rows) + rows) % rows)
        const cx = (c + 0.5) * cw
        const y = row * rh
        for (const side of [-1, 1]) {
          const x = cx + side * cw * 0.22
          const rx = cw * 0.27
          const ry = rh * 0.72
          const tilt = side * 0.55
          const leg = () => {
            g.beginPath()
            g.ellipse(x, y + rh * 0.3, rx, ry, tilt, 0, TAU)
          }
          const body = g.createLinearGradient(x - side * rx, y - ry, x + side * rx * 0.4, y + ry)
          body.addColorStop(0, light)
          body.addColorStop(0.45, mid)
          body.addColorStop(1, dark)
          leg()
          g.fillStyle = body
          g.fill()
          // the ply: fine diagonal twists across the leg, dark grooves with a light strand beside each
          g.save()
          leg()
          g.clip()
          for (let k = -3; k <= 4; k++) {
            const yy = y + rh * 0.3 + k * rh * 0.26
            g.strokeStyle = 'rgba(0,0,0,0.28)'
            g.lineWidth = 0.32
            g.beginPath()
            g.moveTo(x - rx * 1.2, yy - side * rh * 0.35)
            g.lineTo(x + rx * 1.2, yy + side * rh * 0.35)
            g.stroke()
            g.strokeStyle = 'rgba(255,255,255,0.16)'
            g.lineWidth = 0.22
            g.beginPath()
            g.moveTo(x - rx * 1.2, yy - side * rh * 0.35 - 0.4)
            g.lineTo(x + rx * 1.2, yy + side * rh * 0.35 - 0.4)
            g.stroke()
          }
          g.restore()
          if (h) {
            h.save()
            h.beginPath()
            h.ellipse(x, y + rh * 0.3, rx, ry, tilt, 0, TAU)
            h.clip()
            const puff = h.createRadialGradient(x, y + rh * 0.2, 0, x, y + rh * 0.3, ry)
            puff.addColorStop(0, '#ffffff')
            puff.addColorStop(0.6, '#a0a0a0')
            puff.addColorStop(1, '#303030')
            h.fillStyle = puff
            h.fillRect(x - rx * 2, y - ry * 2, rx * 4, ry * 4)
            for (let k = -3; k <= 4; k++) {
              const yy = y + rh * 0.3 + k * rh * 0.26
              h.strokeStyle = 'rgba(0,0,0,0.35)'
              h.lineWidth = 0.3
              h.beginPath()
              h.moveTo(x - rx * 1.2, yy - side * rh * 0.35)
              h.lineTo(x + rx * 1.2, yy + side * rh * 0.35)
              h.stroke()
            }
            h.restore()
          }
        }
      }
    // fuzz: stray fibres catching the light
    const r = rng(53)
    for (let i = 0; i < 3200; i++) {
      const x = r() * W
      const y = r() * H
      const a = r() * TAU
      const len = 0.8 + r() * 1.8
      g.strokeStyle = r() < 0.7 ? 'rgba(210,255,215,0.16)' : 'rgba(255,255,255,0.22)'
      g.lineWidth = 0.15
      wrap((dx) => {
        g.beginPath()
        g.moveTo(x + dx, y)
        g.quadraticCurveTo(x + dx + Math.cos(a + 0.6) * len * 0.6, y + Math.sin(a + 0.6) * len * 0.6, x + dx + Math.cos(a) * len, y + Math.sin(a) * len)
        g.stroke()
      })
    }
  },
  blocks: (g, _glow, h) => {
    // a pile of toy building bricks: chunky coloured blocks with round studs
    fill(g, '#2a3a8a')
    fill(h, '#000000')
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
      const lift = 110 + Math.floor(r() * 60)
      wrap((dx) => {
        g.fillStyle = shade(col, 0.5)
        g.fillRect(x + dx - 0.8, y - 0.8, bw + 1.6, bh + 1.6)
        const face = g.createLinearGradient(x + dx, y, x + dx, y + bh)
        face.addColorStop(0, shade(col, 1.12))
        face.addColorStop(1, shade(col, 0.88))
        g.fillStyle = face
        g.fillRect(x + dx, y, bw, bh)
        g.fillStyle = shade(col, 1.35)
        g.fillRect(x + dx, y, bw, 0.9)
        g.fillStyle = shade(col, 0.7)
        g.fillRect(x + dx, y + bh - 0.7, bw, 0.7)
        if (h) {
          h.fillStyle = '#101010'
          h.fillRect(x + dx - 0.8, y - 0.8, bw + 1.6, bh + 1.6)
          h.fillStyle = `rgb(${lift},${lift},${lift})`
          h.fillRect(x + dx, y, bw, bh)
        }
      })
      for (let k = 0; k < studs; k++) {
        const sx = across ? x + 4.5 + k * 9 : x + 6
        const sy = across ? y + bh / 2 : y + 3.5 + k * 7
        dot(g, sx + 0.6, sy + 0.8, 2.8, shade(col, 0.55))
        dot(g, sx, sy, 2.6, col)
        dot(g, sx, sy, 2.1, shade(col, 1.08))
        dot(g, sx - 0.8, sy - 0.8, 0.9, shade(col, 1.6))
        if (h) dot(h, sx, sy, 2.6, '#ffffff')
      }
    }
  },
  kraken: (g, _glow, h) => {
    // coiled tentacles: tapering curls, lit on top, mottled, with ringed suckers along their inner edge
    fill(g, '#5a2236')
    fill(h, '#202020')
    const r = rng(43)
    g.lineCap = 'round'
    if (h) h.lineCap = 'round'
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
      for (const [pass, colour, extra, hg] of [
        [0, '#26091a', 2.5, '#000000'],
        [1, '#a8506a', 0, '#a0a0a0'],
        [2, '#d4809a', -0.55, '#e0e0e0'],
      ] as const)
        for (let k = 0; k < steps - 1; k++) {
          const [x0, y0] = pts[k]
          const [x1, y1] = pts[k + 1]
          const w = pass === 2 ? width(k) * 0.4 : width(k) + extra
          const off = pass === 2 ? 1 : 0
          g.strokeStyle = colour
          g.lineWidth = w
          wrap((dx) => {
            g.beginPath()
            g.moveTo(x0 + dx - off, y0 - off)
            g.lineTo(x1 + dx - off, y1 - off)
            g.stroke()
            if (h) {
              h.strokeStyle = hg
              h.lineWidth = w
              h.beginPath()
              h.moveTo(x0 + dx - off, y0 - off)
              h.lineTo(x1 + dx - off, y1 - off)
              h.stroke()
            }
          })
        }
      // mottling: darker freckles along the tentacle
      for (let k = 0; k < steps - 2; k++) {
        const [px, py] = pts[k]
        for (let m = 0; m < 3; m++) {
          const ox = (r() - 0.5) * width(k) * 0.8
          const oy = (r() - 0.5) * width(k) * 0.8
          dot(g, px + ox, py + oy, 0.2 + r() * 0.45, 'rgba(110,30,60,0.55)')
        }
      }
      for (let k = 1; k < steps - 3; k += 2) {
        const [px, py, pa] = pts[k]
        const off = width(k) * 0.42 * Math.sign(turn)
        const sx = px + Math.cos(pa + Math.PI / 2) * off
        const sy = py + Math.sin(pa + Math.PI / 2) * off
        const sr = Math.max(0.8, width(k) * 0.2)
        dot(g, sx + 0.3, sy + 0.3, sr, '#7a2a44')
        dot(g, sx, sy, sr, '#f4c8d4')
        dot(g, sx, sy, sr * 0.55, '#c47890')
        dot(g, sx, sy, Math.max(0.3, sr * 0.3), '#6a2238')
        if (h) {
          dot(h, sx, sy, sr, '#ffffff')
          dot(h, sx, sy, sr * 0.45, '#303030')
        }
      }
    }
  },
  candy: (g, _glow, h) => {
    fill(g, '#fff4fa')
    fill(h, '#808080')
    // diagonal stripes that meet up round the ball: 8 stripes across one width, each lit along one edge
    for (let k = -4; k < 12; k++) {
      const x = k * 32
      const stripe = (ctx: G) => {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x + 16, 0)
        ctx.lineTo(x + 16 + H * 0.5, H)
        ctx.lineTo(x + H * 0.5, H)
        ctx.fill()
      }
      g.fillStyle = '#ff4fa3'
      stripe(g)
      if (h) {
        h.fillStyle = '#b0b0b0'
        stripe(h)
      }
      g.strokeStyle = 'rgba(255,200,225,0.8)'
      g.lineWidth = 0.8
      g.beginPath()
      g.moveTo(x + 1, 0)
      g.lineTo(x + 1 + H * 0.5, H)
      g.stroke()
      g.strokeStyle = 'rgba(190,30,110,0.6)'
      g.beginPath()
      g.moveTo(x + 15, 0)
      g.lineTo(x + 15 + H * 0.5, H)
      g.stroke()
    }
    // sugar crystals sparkling all over
    const r = rng(47)
    for (let i = 0; i < 2200; i++) {
      const x = r() * W
      const y = r() * H
      const rad = 0.15 + r() * 0.35
      dot(g, x, y, rad, r() < 0.7 ? 'rgba(255,255,255,0.75)' : 'rgba(255,170,215,0.6)')
      if (h) dot(h, x, y, rad, '#ffffff')
    }
  },
  dots: (g, _glow, h) => {
    const base = g.createLinearGradient(0, 0, 0, H)
    base.addColorStop(0, '#22d0c4')
    base.addColorStop(1, '#109a90')
    g.fillStyle = base
    g.fillRect(0, 0, W, H)
    fill(h, '#606060')
    const r = rng(49)
    // a soft speckle in the base
    for (let i = 0; i < 1500; i++) dot(g, r() * W, r() * H, 0.2 + r() * 0.3, 'rgba(255,255,255,0.12)')
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 12; x++) {
        const cx = ((x + (y % 2) * 0.5) / 12) * W
        const cy = (y + 0.5) * (H / 6)
        // raised buttons: a shadow, the dot, a shaded rim and a glossy highlight
        dot(g, cx + 0.7, cy + 0.9, 6.2, 'rgba(0,60,60,0.35)')
        wrap((dx) => {
          const b = g.createRadialGradient(cx + dx - 2, cy - 2, 0.5, cx + dx, cy, 6)
          b.addColorStop(0, '#ffffff')
          b.addColorStop(0.7, '#e8fbf8')
          b.addColorStop(1, '#b8e8e2')
          g.fillStyle = b
          g.beginPath()
          g.arc(cx + dx, cy, 6, 0, TAU)
          g.fill()
        })
        dot(g, cx - 2.2, cy - 2.2, 1.2, 'rgba(255,255,255,0.95)')
        if (h) dome(h, cx, cy, 6.4)
      }
  },
  galaxy: (g, glow) => {
    // only the menu picture and a fallback: on the ball the galaxy is a live shader
    fill(g, '#0c0620')
    const r = rng(37)
    for (let i = 0; i < 60; i++)
      dot(g, r() * W, r() * H, 6 + r() * 26, ['rgba(120,40,200,0.16)', 'rgba(40,90,220,0.14)', 'rgba(230,60,170,0.12)'][i % 3])
    if (glow) fill(glow, '#000000')
    for (let i = 0; i < 400; i++) {
      const x = r() * W
      const y = r() * H
      const s = r() < 0.06 ? 1.4 : 0.25 + r() * 0.5
      dot(g, x, y, s, '#ffffff')
      if (glow) dot(glow, x, y, s + 0.3, '#ffffff')
    }
  },
  racer: (g, _glow, h) => {
    const n = 16
    const cell = W / n
    fill(h, '#909090')
    for (let y = 0; y < H / cell; y++)
      for (let x = 0; x < n; x++) {
        const red = (x + y) % 2 === 0
        const c = g.createLinearGradient(0, y * cell, 0, (y + 1) * cell)
        c.addColorStop(0, red ? '#f0383a' : '#ffffff')
        c.addColorStop(1, red ? '#c41e22' : '#dedede')
        g.fillStyle = c
        g.fillRect(x * cell, y * cell, cell, cell)
      }
    // panel lines between the squares
    g.strokeStyle = 'rgba(0,0,0,0.25)'
    g.lineWidth = 0.3
    if (h) {
      h.strokeStyle = '#202020'
      h.lineWidth = 0.4
    }
    for (let k = 0; k <= n; k++)
      for (const ctx of h ? [g, h] : [g]) {
        ctx.beginPath()
        ctx.moveTo(k * cell, 0)
        ctx.lineTo(k * cell, H)
        ctx.stroke()
      }
    for (let k = 0; k <= H / cell; k++)
      for (const ctx of h ? [g, h] : [g]) {
        ctx.beginPath()
        ctx.moveTo(0, k * cell)
        ctx.lineTo(W, k * cell)
        ctx.stroke()
      }
    // a carbon-fibre racing band round the middle, with a gold pinstripe
    const top = H / 2 - 10
    for (let y = 0; y < 20; y += 1)
      for (let x = 0; x < W; x += 1) {
        g.fillStyle = (Math.floor(x / 1) + Math.floor(y / 1)) % 2 ? '#1a1a20' : '#2c2c34'
        g.fillRect(x, top + y, 1, 1)
      }
    const gloss = g.createLinearGradient(0, top, 0, top + 20)
    gloss.addColorStop(0, 'rgba(255,255,255,0.18)')
    gloss.addColorStop(0.5, 'rgba(255,255,255,0)')
    g.fillStyle = gloss
    g.fillRect(0, top, W, 20)
    g.fillStyle = '#ffd23a'
    g.fillRect(0, H / 2 - 1.5, W, 3)
    if (h) {
      h.fillStyle = '#c0c0c0'
      h.fillRect(0, top, W, 20)
      h.fillStyle = '#ffffff'
      h.fillRect(0, H / 2 - 1.5, W, 3)
    }
  },
  berry: (g, _glow, h) => {
    fill(g, '#5a1a9e')
    fill(h, '#202020')
    // the skin of a berry: packed round drupelets, each glossy, with a dark seam between
    const r = rng(59)
    for (let i = 0; i < 1500; i++) {
      const x = r() * W
      const y = r() * H
      const rad = 1.4 + r() * 1.2
      const tone = r()
      wrap((dx) => {
        const d = g.createRadialGradient(x + dx - rad * 0.35, y - rad * 0.35, rad * 0.1, x + dx, y, rad)
        d.addColorStop(0, tone < 0.5 ? '#c88af0' : '#b070e8')
        d.addColorStop(0.6, tone < 0.5 ? '#8a3ad8' : '#7a2ac8')
        d.addColorStop(1, '#3a0a6a')
        g.fillStyle = d
        g.beginPath()
        g.arc(x + dx, y, rad, 0, TAU)
        g.fill()
      })
      dot(g, x - rad * 0.4, y - rad * 0.4, rad * 0.22, 'rgba(255,255,255,0.7)')
      if (h) dome(h, x, y, rad)
    }
    // zigzag bands over the top
    for (let b = 0; b < 5; b++) {
      const y0 = 12 + b * 24
      const pts: [number, number][] = []
      for (let x = 0; x <= W; x += 16) pts.push([x, y0 + ((x / 16) % 2 ? 7 : -7)])
      strokePath(g, pts, 'rgba(40,0,60,0.6)', 6.8)
      strokePath(g, pts, b % 2 ? '#ff7ad8' : '#c8a0ff', 5.4)
      strokePath(g, pts, 'rgba(255,255,255,0.45)', 1)
      if (h) strokePath(h, pts, '#e0e0e0', 5.4)
    }
  },
}

/** Painters that draw their own height map; the rest get one from their colours. */
const OWN_HEIGHT: ReadonlySet<SkinId> = new Set<SkinId>([
  'gold', 'diamond', 'granite', 'lava', 'frost', 'timber', 'knit', 'blocks', 'kraken', 'candy', 'dots', 'racer', 'berry',
])

/** A height map from a colour map: lighter is higher. */
function heightFromColour(color: HTMLCanvasElement, height: HTMLCanvasElement) {
  const src = color.getContext('2d')
  const dst = height.getContext('2d')
  if (!src || !dst) return
  const img = src.getImageData(0, 0, color.width, color.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11
    d[i] = d[i + 1] = d[i + 2] = l
  }
  dst.putImageData(img, 0, 0)
}

/**
 * Paint a skin's maps onto fresh canvases, `scale` times the layout grid (4 on the ball,
 * 1 for the menu picture). The height map is left out when `withHeight` is false.
 */
export function paintSkin(
  id: SkinId,
  scale = SCALE,
  withHeight = true,
): { color: HTMLCanvasElement; glow: HTMLCanvasElement | null; height: HTMLCanvasElement | null } {
  const make = () => {
    const c = document.createElement('canvas')
    c.width = W * scale
    c.height = H * scale
    return c
  }
  const ctx = (c: HTMLCanvasElement | null) => {
    const x = c?.getContext('2d') ?? null
    x?.scale(scale, scale)
    return x
  }
  const color = make()
  const glow = id === 'lava' || id === 'galaxy' ? make() : null
  const height = withHeight && skinById(id).bump > 0 ? make() : null
  const g = ctx(color)
  if (g) PAINT[id](g, ctx(glow), OWN_HEIGHT.has(id) ? ctx(height) : null)
  if (height && !OWN_HEIGHT.has(id)) heightFromColour(color, height)
  return { color, glow, height }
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
  // twice the grid is plenty for a 72px picture, and quick to paint for every skin at once
  const { color } = paintSkin(id, 2, false)
  g.save()
  g.beginPath()
  g.arc(S / 2, S / 2, S / 2 - 1, 0, TAU)
  g.clip()
  // the middle half of the map is what faces you
  g.drawImage(color, color.width * 0.25, 0, color.width * 0.5, color.height, 0, 0, S, S)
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
