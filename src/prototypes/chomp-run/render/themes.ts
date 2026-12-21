/**
 * Level themes: each floor of the dungeon has its own walls, floor, wall tops
 * and fog. Every texture is drawn here in code and tiles seamlessly.
 *
 * Floor 1 is always the stone theme; the rest follow THEME_ORDER and repeat.
 */

type RGB = [number, number, number]

export interface Theme {
  id: string
  name: string
  /** Paints the wall face (one maze cell wide, one wall high). */
  wall: Painter
  /** Paints one floor cell. */
  floor: Painter
  /** Wall-top colour, and its glow. */
  cap: { color: number; emissive: number; glow: number }
  /** Scene background and fog. */
  fog: number
}

/** Draws colour into `rgb` and, optionally, light into `glow` (both w×h×4 RGBA). */
export type Painter = { size: number; paint: (rgb: Uint8ClampedArray, glow: Uint8ClampedArray | null, s: number) => void; glows?: boolean }

// ---------- small helpers ----------

/** A seeded random so a theme always looks the same. */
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

/** No light from this pixel. */
function unlit(glow: Uint8ClampedArray, i: number) {
  glow[i] = glow[i + 1] = glow[i + 2] = 0
  glow[i + 3] = 255
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v)

function put(px: Uint8ClampedArray, i: number, c: RGB, k = 1) {
  px[i] = clamp(c[0] * k)
  px[i + 1] = clamp(c[1] * k)
  px[i + 2] = clamp(c[2] * k)
  px[i + 3] = 255
}

/** Cheap tileable value noise, 0..1, with `cells` lattice cells across the tile. */
function noise(seed: number, cells: number) {
  const r = rng(seed)
  const lat = Array.from({ length: cells * cells }, () => r())
  const at = (x: number, y: number) => lat[(((y % cells) + cells) % cells) * cells + (((x % cells) + cells) % cells)]
  return (u: number, v: number) => {
    const x = u * cells
    const y = v * cells
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = x - x0
    const fy = y - y0
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx
    return a + (b - a) * sy
  }
}

interface Seed {
  x: number
  y: number
  tone: number
  hx: number
  hy: number
}

/** Jittered-grid stones on a wrap-around square. */
function seeds(s: number, n: number, jitter: number, r: () => number): Seed[] {
  const out: Seed[] = []
  const cell = s / n
  for (let gy = 0; gy < n; gy++)
    for (let gx = 0; gx < n; gx++)
      out.push({
        x: (gx + 0.5 + (r() - 0.5) * jitter) * cell,
        y: (gy + 0.5 + (r() - 0.5) * jitter) * cell,
        tone: r(),
        hx: -0.25 - r() * 0.15,
        hy: -0.3 - r() * 0.15,
      })
  return out
}

/**
 * Paints cartoon stones: a cell pattern with mortar where two stones nearly
 * meet, a lit top-left rim, a shaded bottom-right rim and a soft highlight.
 */
function stones(opts: {
  n: number
  jitter: number
  seed: number
  mortar: number
  rim: number
  body: (tone: number) => RGB
  joint: (t: number) => RGB
  /** Light in the joints, 0..1 at the centre of the line (lava). */
  jointGlow?: number
  highlight?: number
  speckle?: boolean
  cracks?: number
  /** Moss growing in the joints and creeping onto the stone edges. */
  moss?: boolean
}): Painter['paint'] {
  return (px, glow, s) => {
    const r = rng(opts.seed)
    const st = seeds(s, opts.n, opts.jitter, r)
    const cell = s / opts.n
    const crack = opts.cracks ? noise(opts.seed + 7, 6) : null
    const mossN = opts.moss ? noise(opts.seed + 13, 8) : null
    const leafN = opts.moss ? noise(opts.seed + 17, 32) : null
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        let d1 = Infinity
        let d2 = Infinity
        let best = st[0]
        let bdx = 0
        let bdy = 0
        for (const p of st) {
          let dx = x - p.x
          let dy = y - p.y
          if (dx > s / 2) dx -= s
          else if (dx < -s / 2) dx += s
          if (dy > s / 2) dy -= s
          else if (dy < -s / 2) dy += s
          const d = dx * dx + dy * dy
          if (d < d1) {
            d2 = d1
            d1 = d
            best = p
            bdx = dx
            bdy = dy
          } else if (d < d2) d2 = d
        }
        const edge = (Math.sqrt(d2) - Math.sqrt(d1)) / 2
        const i = (y * s + x) * 4
        // moss spills out of the joint onto the stone where the noise says so
        const spill = mossN ? Math.max(0, mossN(x / s, y / s) - 0.45) * 14 : 0
        if (edge < opts.mortar + spill) {
          const t = 1 - Math.min(1, edge / (opts.mortar + spill)) // 1 at the centre of the joint
          let jc = opts.joint(t)
          // little leaves: brighter flecks in the moss
          if (leafN && leafN(x / s, y / s) > 0.68) jc = [jc[0] * 1.45, jc[1] * 1.4, jc[2] * 1.2]
          put(px, i, jc)
          if (glow) {
            const g = opts.jointGlow ? Math.pow(t, 1.5) * opts.jointGlow * 255 : 0
            glow[i] = g
            glow[i + 1] = g * 0.45
            glow[i + 2] = g * 0.08
            glow[i + 3] = 255
          }
          continue
        }
        let k = 1
        const len = Math.sqrt(bdx * bdx + bdy * bdy) || 1
        const inner = edge - opts.mortar
        if (inner < opts.rim) {
          const t = 1 - inner / opts.rim
          const facing = (-bdx - bdy) / (len * Math.SQRT2)
          k += facing * 0.28 * t
          if (facing < 0) k -= 0.1 * t
        }
        const hx = bdx / cell - best.hx
        const hy = bdy / cell - best.hy
        const hd = Math.hypot(hx * 1.6, hy * 2.4)
        if (hd < 0.32) k += (1 - hd / 0.32) * (opts.highlight ?? 0.25)
        if (opts.speckle && ((x * 73856093) ^ (y * 19349663)) % 89 === 0) k -= 0.15
        if (crack) {
          const c = Math.abs(crack(x / s, y / s) - 0.5)
          if (c < 0.012 && inner > 3) k -= 0.3
        }
        put(px, i, opts.body(best.tone), k)
        if (glow) unlit(glow, i)
      }
  }
}

// ---------- the painters ----------

const stoneWall: Painter = {
  size: 256,
  paint: stones({
    n: 5,
    jitter: 0.6,
    seed: 11,
    mortar: 2.6,
    rim: 6,
    speckle: true,
    body: (t) => [94 + t * 34, 89 + t * 34, 106 + t * 34],
    joint: (t) => [24 - t * 6, 22 - t * 6, 32 - t * 6],
  }),
}

/** Big pale flagstones with moss and little leaves growing in the joints. */
const flagstones: Painter = {
  size: 128,
  paint: stones({
    n: 2,
    jitter: 0.55,
    seed: 23,
    mortar: 3.4,
    rim: 7,
    highlight: 0.14,
    speckle: true,
    cracks: 1,
    moss: true,
    body: (t) => [118 + t * 22, 114 + t * 20, 108 + t * 18],
    joint: (t) => [62 - t * 22, 106 - t * 30, 36 - t * 10],
  }),
}

/** Horizontal wooden planks with grain, knots, dark gaps and a nail at each end. */
const planks: Painter = {
  size: 256,
  paint: (px, glow, s) => {
    const rows = 6
    const ph = s / rows
    const r = rng(31)
    const grain = noise(37, 16)
    const tone = Array.from({ length: rows * 2 }, () => r())
    const knots = Array.from({ length: 5 }, () => ({ x: r() * s, y: (Math.floor(r() * rows) + 0.5) * ph, rad: 5 + r() * 5 }))
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const i = (y * s + x) * 4
        const row = Math.floor(y / ph)
        const v = y - row * ph
        // planks are staggered: each row has a butt joint at a different place
        const joint = ((row * 97) % s + s) % s
        // one long plank per row, with a single butt joint at a different place each row
        const dj = Math.min(Math.abs(x - joint), Math.abs(x - joint - s), Math.abs(x - joint + s))
        const t = tone[row * 2]
        let c: RGB = [136 + t * 30, 86 + t * 20, 48 + t * 10]
        let k = 1
        if (v < 2.5 || dj < 1.5) {
          put(px, i, [38, 22, 14])
          if (glow) unlit(glow, i)
          continue
        }
        if (v < 6) k += 0.18 // lit top edge
        if (v > ph - 5) k -= 0.22 // shaded bottom edge
        // grain: stretched noise along the plank
        const g = grain(x / s, (y / s) * 0.25 + row * 0.37)
        const band = Math.sin((y + g * 26) * 0.9 + row)
        k += band * 0.06
        for (const kn of knots) {
          const d = Math.hypot((x - kn.x) * 0.6, y - kn.y)
          if (d < kn.rad) {
            k -= 0.25 * (1 - d / kn.rad)
            if (Math.abs(d - kn.rad * 0.6) < 1) k -= 0.2
          }
        }
        // nails near the butt joints
        if (dj > 4 && dj < 9 && Math.abs(v - ph / 2) < 2.5) {
          c = [70, 66, 72]
          k = 1.1
        }
        put(px, i, c, k)
        if (glow) unlit(glow, i)
      }
  },
}

/** Soft grass: two greens in noise patches, darker blade marks and lighter tips. */
const grass: Painter = {
  size: 128,
  paint: (px, glow, s) => {
    const big = noise(41, 4)
    const mid = noise(43, 12)
    const r = rng(47)
    const blades = Array.from({ length: 520 }, () => ({ x: r() * s, y: r() * s, h: 6 + r() * 10, lean: (r() - 0.5) * 1.1, light: r() > 0.45 }))
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const i = (y * s + x) * 4
        const b = big(x / s, y / s)
        const m = mid(x / s, y / s)
        const k = 0.82 + b * 0.22 + (m > 0.62 ? 0.08 : 0) - (m < 0.3 ? 0.1 : 0)
        put(px, i, [70, 132, 44], k)
        if (glow) unlit(glow, i)
      }
    // little blades: a thin stroke, dark at the root, light at the tip
    for (const bl of blades)
      for (let j = 0; j < bl.h; j++) {
        const x = Math.round(bl.x + bl.lean * j)
        const y = Math.round(bl.y - j)
        const xx = ((x % s) + s) % s
        const yy = ((y % s) + s) % s
        const i = (yy * s + xx) * 4
        const f = j / bl.h
        // light blades go yellow-green at the tip, like sunlit grass; dark ones stay deep green
        const c: RGB = bl.light ? [120 + f * 90, 176 + f * 50, 58 + f * 30] : [36 + f * 10, 88 + f * 16, 30]
        put(px, i, c)
      }
  },
}

/** Ice blocks: a running-bond of pale blue blocks with a bright bevel and a few cracks. */
const iceWall: Painter = {
  size: 256,
  paint: (px, glow, s) => {
    const rows = 4
    const bh = s / rows
    const bw = s / 2
    const r = rng(53)
    const tone = Array.from({ length: 16 }, () => r())
    const crack = noise(59, 5)
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const i = (y * s + x) * 4
        const row = Math.floor(y / bh)
        const off = row % 2 ? bw / 2 : 0
        const xx = (x + off) % s
        const col = Math.floor(xx / bw)
        const u = xx - col * bw
        const v = y - row * bh
        const gap = 3
        if (u < gap || v < gap) {
          put(px, i, [40, 70, 110])
          if (glow) unlit(glow, i)
          continue
        }
        const t = tone[(row * 2 + col) % 16]
        let k = 1
        const edge = Math.min(u - gap, v - gap, bw - u, bh - v)
        if (edge < 7) {
          const lit = u - gap < 7 || v - gap < 7
          k += (lit ? 0.22 : -0.18) * (1 - edge / 7)
        }
        // a frosty diagonal sheen
        const sheen = ((u + v * 0.6) % 46) / 46
        if (sheen > 0.15 && sheen < 0.24) k += 0.12
        const c = Math.abs(crack(x / s, y / s) - 0.5)
        if (c < 0.004 && edge > 10) k += 0.15
        put(px, i, [150 + t * 25, 200 + t * 20, 236], k)
        if (glow) unlit(glow, i)
      }
  },
}

/** Packed snow over ice: pale, with faint blue crack lines. */
const iceFloor: Painter = {
  size: 128,
  paint: stones({
    n: 3,
    jitter: 0.8,
    seed: 61,
    mortar: 1.4,
    rim: 5,
    highlight: 0.1,
    body: (t) => [196 + t * 26, 224 + t * 18, 244],
    joint: (t) => [120 + t * 20, 176 + t * 14, 222],
  }),
}

/** Dark basalt with molten joints that glow. */
const lavaWall: Painter = {
  size: 256,
  glows: true,
  paint: stones({
    n: 3,
    jitter: 0.7,
    seed: 67,
    mortar: 4.2,
    rim: 7,
    highlight: 0.2,
    cracks: 1,
    jointGlow: 1,
    body: (t) => [62 + t * 16, 40 + t * 10, 36 + t * 8],
    joint: (t) => [200 + t * 55, 90 + t * 130, 20 + t * 40],
  }),
}

const lavaFloor: Painter = {
  size: 128,
  glows: true,
  paint: stones({
    n: 2,
    jitter: 0.8,
    seed: 71,
    mortar: 2.6,
    rim: 5,
    highlight: 0.1,
    jointGlow: 0.8,
    body: (t) => [44 + t * 12, 30 + t * 8, 30 + t * 6],
    joint: (t) => [190 + t * 60, 70 + t * 120, 16 + t * 30],
  }),
}

/** Sun-bleached plaster flaking off a sandstone wall, with the blocks showing through in patches. */
const sandstone: Painter = {
  size: 256,
  paint: (px, glow, s) => {
    const rows = 8
    const bh = s / rows
    const bw = s / 3
    const r = rng(79)
    const tone = Array.from({ length: 64 }, () => r())
    const patch = noise(83, 4)
    const blotch = noise(89, 12)
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const i = (y * s + x) * 4
        const p = patch(x / s, y / s)
        const bl = blotch(x / s, y / s)
        if (p < 0.5) {
          // plaster: soft blotches, and a darker rim where it breaks off
          let k = 0.92 + bl * 0.14
          if (p > 0.44) k -= ((p - 0.44) / 0.06) * 0.22
          put(px, i, [222, 198, 158], k)
          if (glow) unlit(glow, i)
          continue
        }
        const row = Math.floor(y / bh)
        const off = row % 2 ? bw / 2 : 0
        const xx = (x + off) % s
        const col = Math.floor(xx / bw)
        const u = xx - col * bw
        const v = y - row * bh
        const gap = 3
        if (u < gap || v < gap) {
          put(px, i, [124, 92, 64])
          if (glow) unlit(glow, i)
          continue
        }
        const t = tone[row * 4 + col]
        let k = 0.95 + bl * 0.1
        const edge = Math.min(u - gap, v - gap, bw - u, bh - v)
        if (edge < 5) k += (u - gap < 5 || v - gap < 5 ? 0.16 : -0.2) * (1 - edge / 5)
        put(px, i, [196 + t * 22, 150 + t * 18, 106 + t * 12], k)
        if (glow) unlit(glow, i)
      }
  },
}

/** Sun-baked earth split into plates by dark cracks. */
const crackedEarth: Painter = {
  size: 128,
  paint: stones({
    n: 4,
    jitter: 0.9,
    seed: 97,
    mortar: 2.6,
    rim: 4,
    highlight: 0.12,
    body: (t) => [192 + t * 22, 160 + t * 18, 110 + t * 12],
    joint: (t) => [96 - t * 30, 70 - t * 24, 44 - t * 16],
  }),
}

// ---------- the themes ----------

export const THEMES: Record<string, Theme> = {
  stone: {
    id: 'stone',
    name: 'Stone Halls',
    wall: stoneWall,
    floor: flagstones,
    cap: { color: 0xff9a4a, emissive: 0xff6a1a, glow: 0.35 },
    fog: 0x0d0b14,
  },
  grove: {
    id: 'grove',
    name: 'Timber Grove',
    wall: planks,
    floor: grass,
    cap: { color: 0x6fcf4a, emissive: 0x2f7a1a, glow: 0.25 },
    fog: 0x0a1410,
  },
  ice: {
    id: 'ice',
    name: 'Frost Vault',
    wall: iceWall,
    floor: iceFloor,
    cap: { color: 0xf2fbff, emissive: 0x6fb8ff, glow: 0.3 },
    fog: 0x0a1020,
  },
  lava: {
    id: 'lava',
    name: 'Ember Deep',
    wall: lavaWall,
    floor: lavaFloor,
    cap: { color: 0xff7a2a, emissive: 0xff4a0a, glow: 0.6 },
    fog: 0x160a08,
  },
  clay: {
    id: 'clay',
    name: 'Sun Ruins',
    wall: sandstone,
    floor: crackedEarth,
    cap: { color: 0xffd27a, emissive: 0xb86a1a, glow: 0.25 },
    fog: 0x140c10,
  },
}

/** Floor 1 is stone; then grove, ice, lava, clay, and round again. */
export const THEME_ORDER = ['stone', 'grove', 'ice', 'lava', 'clay'] as const

export function themeForLevel(level: number): Theme {
  const i = (Math.max(1, Math.floor(level)) - 1) % THEME_ORDER.length
  return THEMES[THEME_ORDER[i]]
}
