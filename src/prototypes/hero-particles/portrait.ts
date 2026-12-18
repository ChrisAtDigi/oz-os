/**
 * A stylised head and shoulders, made from nothing but maths: an egg-shaped
 * head with smooth bumps and hollows for brow, eyes, nose, lips and chin, a
 * neck, and a shoulder dome. It is not traced or derived from any photo or
 * person. Free of three.js so the Motion Lab card can draw a small still.
 *
 * Units: the head is about 2 tall, centred on the origin, facing +z, y up.
 */

export interface PortraitData {
  count: number
  /** xyz per point. */
  positions: Float32Array
  /** Outward surface direction per point, unit length. */
  normals: Float32Array
  /** One random number in 0–1 per point. */
  seeds: Float32Array
}

type Vec3 = [number, number, number]
/** Writes the surface point for parameters u, v (each 0–1) into `out`. */
type Surface = (u: number, v: number, out: Vec3) => void

const TAU = Math.PI * 2

/** The light the point density is shaped by: above, to the left, in front. */
const LIGHT: Vec3 = [-0.47, 0.5, 0.73]

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A smooth bump: 1 at d = 0, falling away over about `s`. */
function bump(d: number, s: number): number {
  return Math.exp(-(d * d) / (2 * s * s))
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** How far the face stands out from (or sinks into) the plain egg at x, y. */
function faceRelief(x: number, y: number): number {
  const ax = Math.abs(x)
  let d = 0
  d += 0.055 * bump(y - 0.2, 0.06) * bump(x, 0.42) // brow ridge
  d -= 0.11 * bump(ax - 0.27, 0.115) * bump(y - 0.03, 0.07) // eye sockets
  d += 0.048 * bump(ax - 0.27, 0.065) * bump(y - 0.03, 0.04) // eyelids
  // Nose: a ridge that grows from the bridge to the tip, then stops.
  const t = Math.min(1, Math.max(0, (0.14 - y) / 0.46))
  const along = smoothstep(0.26, 0.12, y) * smoothstep(-0.41, -0.33, y)
  d += along * (0.04 + 0.25 * Math.pow(t, 1.4)) * bump(x, 0.045 + 0.05 * t)
  d += 0.05 * bump(ax - 0.1, 0.045) * bump(y + 0.3, 0.045) // nostrils
  d += 0.035 * bump(ax - 0.4, 0.15) * bump(y + 0.12, 0.15) // cheekbones
  d -= 0.03 * bump(ax - 0.5, 0.12) * bump(y + 0.45, 0.2) // hollow of the cheeks
  d += 0.045 * bump(x, 0.22) * bump(y + 0.56, 0.15) // mouth area
  d += 0.03 * bump(x, 0.14) * bump(y + 0.5, 0.035) // upper lip
  d += 0.038 * bump(x, 0.12) * bump(y + 0.6, 0.038) // lower lip
  d -= 0.03 * bump(x, 0.15) * bump(y + 0.548, 0.014) // line between the lips
  d -= 0.02 * bump(x, 0.12) * bump(y + 0.69, 0.04) // dip under the lip
  d += 0.095 * bump(x, 0.17) * bump(y + 0.83, 0.1) // chin
  return d
}

const head: Surface = (u, v, out) => {
  const ny = 1 - 2 * u
  const a = v * TAU
  const sa = Math.sin(a)
  const ca = Math.cos(a)
  // Round skull above the eyes, fuller and squarer jaw below.
  const ring =
    ny >= 0 ? Math.sqrt(Math.max(0, 1 - ny * ny)) : Math.cbrt(Math.max(0, 1 - Math.pow(-ny, 3)))
  const low = ny < 0 ? Math.pow(-ny, 1.4) : 0
  let x = 0.74 * ring * (1 - 0.26 * low) * sa
  const y = ny
  let z = (ca >= 0 ? 0.84 : 0.96) * ring * (1 - 0.05 * low) * ca
  z += smoothstep(0, 0.45, ca) * faceRelief(x, y)
  // Ears: a small swelling on each side.
  x += Math.sign(sa) * smoothstep(0.78, 0.97, Math.abs(sa)) * 0.055 * bump(y + 0.05, 0.15)
  out[0] = x
  out[1] = y
  out[2] = z
}

const neck: Surface = (u, v, out) => {
  const a = v * TAU
  const waist = 1 + 0.12 * (2 * u - 1) * (2 * u - 1)
  out[0] = 0.36 * waist * Math.sin(a)
  out[1] = -0.93 - 0.6 * u
  out[2] = -0.13 + 0.37 * waist * Math.cos(a)
}

const shoulders: Surface = (u, v, out) => {
  const ny = 1 - 0.78 * u
  const a = v * TAU
  const ring = Math.sqrt(Math.max(0, 1 - ny * ny))
  out[0] = 1.8 * ring * Math.sin(a)
  out[1] = -2.1 + 0.75 * ny
  out[2] = -0.16 + 0.56 * ring * Math.cos(a)
}

interface Part {
  surface: Surface
  /** Share of all points given to this part. */
  share: number
  /** A rough outward direction at a point, used to orient the normal. */
  outward: (p: Vec3, out: Vec3) => void
}

const PARTS: Part[] = [
  {
    surface: head,
    share: 0.76,
    outward: (p, out) => {
      out[0] = p[0]
      out[1] = p[1] * 0.5
      out[2] = p[2]
    },
  },
  {
    surface: neck,
    share: 0.07,
    outward: (p, out) => {
      out[0] = p[0]
      out[1] = 0
      out[2] = p[2] + 0.13
    },
  },
  {
    surface: shoulders,
    share: 0.17,
    outward: (p, out) => {
      out[0] = p[0] / 3
      out[1] = p[1] + 2.1
      out[2] = p[2] + 0.16
    },
  },
]

/**
 * Scatter `count` points over the head and shoulders. More points land where
 * the light falls, so the features read by density as well as brightness.
 * Points are in random order, so any leading slice is itself a fair sample.
 */
export function generatePortrait(count: number, seed = 7): PortraitData {
  const rand = mulberry32(seed)
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const seeds = new Float32Array(count)

  const p: Vec3 = [0, 0, 0]
  const pu: Vec3 = [0, 0, 0]
  const pv: Vec3 = [0, 0, 0]
  const ref: Vec3 = [0, 0, 0]
  const eps = 4e-4

  let made = 0
  let guard = count * 40
  while (made < count && guard-- > 0) {
    const pick = rand()
    const part = pick < PARTS[0].share ? PARTS[0] : pick < PARTS[0].share + PARTS[1].share ? PARTS[1] : PARTS[2]
    const u = rand()
    const v = rand()
    part.surface(u, v, p)
    part.surface(u + eps, v, pu)
    part.surface(u, v + eps, pv)

    // Normal from the two surface tangents.
    const ax = pu[0] - p[0]
    const ay = pu[1] - p[1]
    const az = pu[2] - p[2]
    const bx = pv[0] - p[0]
    const by = pv[1] - p[1]
    const bz = pv[2] - p[2]
    let nx = ay * bz - az * by
    let ny = az * bx - ax * bz
    let nz = ax * by - ay * bx
    let len = Math.hypot(nx, ny, nz)
    part.outward(p, ref)
    if (len < 1e-12) {
      // At a pole the tangents vanish; fall back to the rough direction.
      nx = ref[0]
      ny = ref[1]
      nz = ref[2]
      len = Math.hypot(nx, ny, nz) || 1
    }
    nx /= len
    ny /= len
    nz /= len
    if (nx * ref[0] + ny * ref[1] + nz * ref[2] < 0) {
      nx = -nx
      ny = -ny
      nz = -nz
    }

    // Keep lit points more often than shaded ones, and thin out the back of the head.
    const lit = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2])
    let keep = Math.max(0.16, Math.pow(lit, 1.1))
    if (nz < -0.45) keep *= 0.4
    if (rand() > keep) continue

    const i = made * 3
    positions[i] = p[0]
    positions[i + 1] = p[1]
    positions[i + 2] = p[2]
    normals[i] = nx
    normals[i + 1] = ny
    normals[i + 2] = nz
    seeds[made] = rand()
    made++
  }

  return { count: made, positions, normals, seeds }
}
