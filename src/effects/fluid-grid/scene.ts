import { FluidGrid, type FluidSettings, type GridLook } from './fluid'

type RGB = [number, number, number]

/** Everything that shapes the fluid grid. Hosts (the hero, the desktop background) may override any of it. */
export interface FluidConfig {
  /** The solver. Changing these restarts the simulation. */
  solver: FluidSettings

  /** Grid cell size, in CSS px, is the canvas width divided by this… */
  cellsAcross: number
  /** …kept within these limits. */
  minCell: number
  maxCell: number
  /** Outline thickness, CSS px. */
  line: number
  /** Dye → size and brightness. Higher fills the grid sooner. */
  gain: number
  /** Dye level (after gain) below which a cell stays at rest. Higher gives darker gaps. */
  floor: number
  /** Curve on the level: below 1 brightens the middle of the range. */
  lift: number
  /** Colour strength; above 1 keeps mixed colours from going grey. */
  saturation: number
  /** Brightness of lit cells at rest. */
  brightness: number
  /** Number of size steps a cell can take (0 = smooth). */
  steps: number
  /** Above this level a cell draws an outline instead of a solid dot. */
  outlineFrom: number
  /** Share of cells that draw circles instead of squares. */
  circleShare: number
  /** Brightness of the faint dot every empty cell shows. */
  base: number
  /** Smallest and largest shape, as a fraction of the cell. */
  minSize: number
  maxSize: number

  /** Push from the cursor: pointer travel (in texels) × this = texels per second. */
  force: number
  /** Colour dropped per pointer move. */
  dye: number
  /** Size of the cursor's splat, as a squared fraction of the canvas height. */
  radius: number
  /** A click drops this much more colour, over this much more area. */
  burstDye: number
  burstRadius: number
  /** Seconds the cursor colour takes to move to the next palette colour. */
  colourCycle: number

  /** How fast "hovered" fades in and out (per second). */
  hoverRamp: number
  /** While hovered: extra gain (×), extra saturation (+) and extra brightness (×) at full hover. */
  hoverGain: number
  hoverSaturation: number
  hoverBrightness: number
  /** While hovered: level the grid glows to right under the cursor, and the glow's radius in CSS px. */
  glow: number
  glowRadius: number

  /** Drifting sources that keep the fluid alive with nobody hovering. */
  emitters: number
  /** How fast they drift along their paths. */
  emitterSpeed: number
  /** Colour and push each one adds per second. */
  emitterDye: number
  emitterPush: number
  emitterRadius: number
  /** While hovered, the sources fall to this share. */
  emitterWhileHovered: number

  /** Frames simulated to make the still frame shown under reduced motion. */
  stillFrames: number
  /** Plumes seeded for that still: x, y (0–1, y up), palette position. */
  stillPlumes: [number, number, number][]
  /** Colour and size of those plumes. */
  stillDye: number
  stillRadius: number

  maxDpr: number
}

export const FLUID_DEFAULTS: FluidConfig = {
  solver: {
    simCell: 7,
    velocityDissipation: 0.35,
    dyeDissipation: 0.6,
    pressureDecay: 0.8,
    pressureIterations: 20,
    curl: 24,
  },

  cellsAcross: 120,
  minCell: 10,
  maxCell: 18,
  line: 1.25,
  gain: 3.2,
  floor: 0.22,
  lift: 0.6,
  saturation: 1.45,
  brightness: 1,
  steps: 6,
  outlineFrom: 0.42,
  circleShare: 0.12,
  base: 0.11,
  minSize: 0.16,
  maxSize: 0.84,

  force: 20,
  dye: 1.25,
  radius: 0.0011,
  burstDye: 3,
  burstRadius: 3.5,
  colourCycle: 2.4,

  hoverRamp: 3,
  hoverGain: 0.25,
  hoverSaturation: 0.4,
  hoverBrightness: 0.2,
  glow: 0.5,
  glowRadius: 120,

  emitters: 3,
  emitterSpeed: 0.11,
  emitterDye: 1.4,
  emitterPush: 70,
  emitterRadius: 0.0015,
  emitterWhileHovered: 0.8,

  stillFrames: 90,
  stillPlumes: [
    [0.6, 0.62, 0],
    [0.76, 0.38, 1.3],
    [0.7, 0.8, 3],
    [0.9, 0.6, 4.2],
    [0.84, 0.18, 2.2],
  ],
  stillDye: 0.9,
  stillRadius: 0.003,

  maxDpr: 2,
}

/** Magenta, violet, blue, cyan, lime, amber. */
export const FLUID_PALETTE: RGB[] = [
  [1.0, 0.16, 0.78],
  [0.56, 0.24, 1.0],
  [0.2, 0.36, 1.0],
  [0.12, 0.86, 0.95],
  [0.62, 0.95, 0.2],
  [1.0, 0.62, 0.16],
]

const BASE_COLOUR: RGB = [0.62, 0.66, 0.82]

/** What the grid is drawn on. Dark is light on black; light is ink on a page colour. */
export interface FluidSurface {
  light: boolean
  /** Page colour, 0–1 RGB. Used only when light. */
  background: RGB
}

export const DARK_SURFACE: FluidSurface = { light: false, background: [0, 0, 0] }

/** Resting dots and ink strength on a light page. */
const LIGHT_BASE_COLOUR: RGB = [0.32, 0.36, 0.34]
const LIGHT_BASE = 0.2
const LIGHT_INK = 0.74

/** Parse #rgb or #rrggbb to 0–1 RGB, or null. */
export function hexToRgb(hex: string): RGB | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1]
  const n = parseInt(h, 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/** A colour from the palette, blended smoothly for a fractional index. */
export function paletteAt(f: number): RGB {
  const n = FLUID_PALETTE.length
  const i = ((Math.floor(f) % n) + n) % n
  const j = (i + 1) % n
  const t = f - Math.floor(f)
  const s = t * t * (3 - 2 * t)
  const a = FLUID_PALETTE[i]
  const b = FLUID_PALETTE[j]
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]
}

function scale(c: RGB, k: number): RGB {
  return [c[0] * k, c[1] * k, c[2] * k]
}

interface Pending {
  x: number
  y: number
  vx: number
  vy: number
  burst: boolean
}

/**
 * The fluid grid with its behaviour: drifting sources, cursor splats and the
 * hover boost. Coordinates passed in are 0–1 across the canvas, with y up.
 * Throws from the constructor when WebGL2 is unavailable.
 */
export class FluidScene {
  readonly config: FluidConfig
  private readonly grid: FluidGrid
  private pending: Pending[] = []
  private last: { x: number; y: number } | null = null
  private pointer: { x: number; y: number } | null = null
  private hovered = false
  private hover = 0
  private clock = 0
  private width = 0
  private height = 0
  private surface: FluidSurface = DARK_SURFACE

  constructor(canvas: HTMLCanvasElement, overrides: Partial<FluidConfig> = {}) {
    this.config = { ...FLUID_DEFAULTS, ...overrides }
    this.grid = new FluidGrid(canvas, this.config.solver)
  }

  resize(width: number, height: number, devicePixelRatio: number): void {
    this.width = width
    this.height = height
    this.grid.resize(width, height, Math.min(this.config.maxDpr, devicePixelRatio || 1))
  }

  pointerMove(x: number, y: number): void {
    this.hovered = true
    this.pointer = { x, y }
    const prev = this.last
    this.last = { x, y }
    if (!prev) return
    const c = this.config
    const vx = (x - prev.x) * this.grid.simW * c.force
    const vy = (y - prev.y) * this.grid.simH * c.force
    if (vx !== 0 || vy !== 0) this.pending.push({ x, y, vx, vy, burst: false })
  }

  pointerDown(x: number, y: number): void {
    this.hovered = true
    this.pointer = { x, y }
    this.pending.push({ x, y, vx: 0, vy: 0, burst: true })
  }

  pointerLeave(): void {
    this.hovered = false
    this.last = null
  }

  /** Switch between drawing on black and on a light page. Takes effect on the next draw. */
  setSurface(surface: FluidSurface): void {
    this.surface = surface
  }

  /** Advance by `dt` seconds and draw. */
  frame(dt: number): void {
    const c = this.config
    this.clock += dt
    const t = this.clock
    const toward = this.hovered ? 1 : 0
    this.hover += (toward - this.hover) * (1 - Math.exp(-c.hoverRamp * dt))

    this.drift(t, dt)
    const colour = paletteAt(t / c.colourCycle)
    const amount = c.dye * (1 + c.hoverGain * this.hover)
    for (const s of this.pending) {
      const k = s.burst ? c.burstDye : 1
      this.grid.splat(s.x, s.y, s.vx, s.vy, scale(colour, amount * k), c.radius * (s.burst ? c.burstRadius : 1))
    }
    this.pending.length = 0
    this.grid.step(dt)
    this.render(this.hover, colour)
  }

  /** Draw the current state once, with no hover. */
  draw(): void {
    this.render(0, paletteAt(this.clock / this.config.colourCycle))
  }

  /** Build and draw a single still frame (for reduced motion). */
  still(): void {
    const c = this.config
    this.grid.clear()
    this.hover = 0
    this.hovered = false
    this.pending.length = 0
    for (const [x, y, p] of c.stillPlumes) this.grid.splat(x, y, 0, 0, scale(paletteAt(p), c.stillDye), c.stillRadius)
    const dt = 1 / 60
    for (let i = 0; i < c.stillFrames; i++) {
      this.drift(4 + i * dt, dt)
      this.grid.step(dt)
    }
    this.draw()
  }

  dispose(): void {
    this.grid.dispose()
  }

  // ── internals ──────────────────────────────────────────────

  /** Where source `k` is at time `t`, as 0–1 coordinates with y up. */
  private emitterAt(k: number, t: number): [number, number] {
    const p = k * 2.1
    const s = t * this.config.emitterSpeed * (1 + k * 0.23)
    return [0.5 + 0.42 * Math.sin(s * 2 * Math.PI + p), 0.5 + 0.38 * Math.sin(s * 2 * Math.PI * 1.37 + p * 1.7)]
  }

  private drift(t: number, dt: number): void {
    const c = this.config
    const share = 1 + (c.emitterWhileHovered - 1) * this.hover
    for (let k = 0; k < c.emitters; k++) {
      const [x, y] = this.emitterAt(k, t)
      const [nx, ny] = this.emitterAt(k, t + 0.05)
      const len = Math.hypot(nx - x, ny - y) || 1
      const push = c.emitterPush * share * dt * 60
      const colour = scale(paletteAt(k * 2 + t / (c.colourCycle * 3)), c.emitterDye * share * dt)
      this.grid.splat(x, y, ((nx - x) / len) * push, ((ny - y) / len) * push, colour, c.emitterRadius)
    }
  }

  private render(hover: number, glowColour: RGB): void {
    const c = this.config
    const p = this.pointer
    const look: GridLook = {
      cell: Math.min(c.maxCell, Math.max(c.minCell, this.width / c.cellsAcross)),
      line: c.line,
      gain: c.gain * (1 + c.hoverGain * hover),
      floor: c.floor,
      lift: c.lift,
      saturation: c.saturation + c.hoverSaturation * hover,
      brightness: c.brightness * (1 + c.hoverBrightness * hover),
      steps: c.steps,
      outlineFrom: c.outlineFrom,
      circleShare: c.circleShare,
      base: this.surface.light ? LIGHT_BASE : c.base,
      minSize: c.minSize,
      maxSize: c.maxSize,
      baseColor: this.surface.light ? LIGHT_BASE_COLOUR : BASE_COLOUR,
      light: this.surface.light,
      background: this.surface.background,
      ink: LIGHT_INK,
      glow: p ? c.glow * hover : 0,
      glowRadius: c.glowRadius,
      glowX: p ? p.x * this.width : 0,
      glowY: p ? p.y * this.height : 0,
      glowColor: glowColour,
    }
    this.grid.render(look)
  }
}
