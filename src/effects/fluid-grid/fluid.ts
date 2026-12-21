import * as GLSL from './shaders'

/** Solver settings that are fixed for the life of one simulation. */
export interface FluidSettings {
  /** CSS pixels per simulation texel. Larger is coarser and cheaper. */
  simCell: number
  /** How fast motion dies away (per second). */
  velocityDissipation: number
  /** How fast colour fades (per second). */
  dyeDissipation: number
  /** Share of last frame's pressure kept as the starting guess. */
  pressureDecay: number
  /** Solver passes per frame. More is stiffer and slower. */
  pressureIterations: number
  /** Strength of the swirls fed back in. */
  curl: number
}

/** How the dye is drawn as a grid. Every length is in CSS pixels. */
export interface GridLook {
  cell: number
  line: number
  gain: number
  floor: number
  lift: number
  saturation: number
  steps: number
  outlineFrom: number
  circleShare: number
  base: number
  minSize: number
  maxSize: number
  baseColor: [number, number, number]
  /** Multiplies the brightness of every lit cell. */
  brightness: number
  /** Level the glow reaches at the cursor (0 = no glow), its radius in CSS px, centre in CSS px (y up) and colour. */
  glow: number
  glowRadius: number
  glowX: number
  glowY: number
  glowColor: [number, number, number]
  /** Draw dark ink on `background` instead of light on black. */
  light: boolean
  background: [number, number, number]
  /** How much the hue is darkened for ink in light mode (1 = not at all). */
  ink: number
}

interface Target {
  tex: WebGLTexture
  fbo: WebGLFramebuffer
  w: number
  h: number
}

interface Pair {
  read: Target
  write: Target
  swap(): void
}

class Program {
  readonly id: WebGLProgram
  private readonly locations = new Map<string, WebGLUniformLocation | null>()

  constructor(
    private readonly gl: WebGL2RenderingContext,
    vertex: WebGLShader,
    fragmentSource: string
  ) {
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource)
    const id = gl.createProgram()
    if (!id) throw new Error('Could not create a WebGL program')
    gl.attachShader(id, vertex)
    gl.attachShader(id, fragment)
    gl.bindAttribLocation(id, 0, 'aPos')
    gl.linkProgram(id)
    gl.deleteShader(fragment)
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
      throw new Error(`Fluid shader failed to link: ${gl.getProgramInfoLog(id) ?? ''}`)
    }
    this.id = id
  }

  use(): this {
    this.gl.useProgram(this.id)
    return this
  }

  private loc(name: string): WebGLUniformLocation | null {
    if (!this.locations.has(name)) this.locations.set(name, this.gl.getUniformLocation(this.id, name))
    return this.locations.get(name) ?? null
  }

  f(name: string, ...v: number[]): this {
    const l = this.loc(name)
    if (v.length === 1) this.gl.uniform1f(l, v[0])
    else if (v.length === 2) this.gl.uniform2f(l, v[0], v[1])
    else this.gl.uniform3f(l, v[0], v[1], v[2])
    return this
  }

  /** Bind `target`'s texture to texture unit `unit` and point sampler `name` at it. */
  tex(name: string, target: Target, unit: number): this {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit)
    this.gl.bindTexture(this.gl.TEXTURE_2D, target.tex)
    this.gl.uniform1i(this.loc(name), unit)
    return this
  }
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('Could not create a WebGL shader')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? ''
    gl.deleteShader(shader)
    throw new Error(`Fluid shader failed to compile: ${log}`)
  }
  return shader
}

/**
 * A stable-fluids simulation on the GPU, drawn as a grid of squares.
 * Throws from the constructor when WebGL2 or float render targets are missing.
 */
export class FluidGrid {
  private readonly gl: WebGL2RenderingContext
  private readonly buffer: WebGLBuffer
  private readonly vao: WebGLVertexArrayObject
  private readonly programs: Program[] = []
  private readonly splatP: Program
  private readonly advectP: Program
  private readonly divergenceP: Program
  private readonly curlP: Program
  private readonly vorticityP: Program
  private readonly fadeP: Program
  private readonly pressureP: Program
  private readonly gradientP: Program
  private readonly displayP: Program

  private velocity: Pair | null = null
  private dye: Pair | null = null
  private pressure: Pair | null = null
  private divergence: Target | null = null
  private curl: Target | null = null

  /** Simulation size in texels. */
  simW = 0
  simH = 0
  private cssW = 0
  private cssH = 0
  private dpr = 1

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly settings: FluidSettings
  ) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false })
    if (!gl) throw new Error('WebGL2 is not available')
    // Half-float targets must be renderable for the solver to work.
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
      throw new Error('Float render targets are not available')
    }
    this.gl = gl

    const buffer = gl.createBuffer()
    const vao = gl.createVertexArray()
    if (!buffer || !vao) throw new Error('Could not create WebGL buffers')
    this.buffer = buffer
    this.vao = vao
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    const vertex = compile(gl, gl.VERTEX_SHADER, GLSL.VERTEX)
    const make = (src: string) => {
      const p = new Program(gl, vertex, src)
      this.programs.push(p)
      return p
    }
    this.splatP = make(GLSL.SPLAT)
    this.advectP = make(GLSL.ADVECT)
    this.divergenceP = make(GLSL.DIVERGENCE)
    this.curlP = make(GLSL.CURL)
    this.vorticityP = make(GLSL.VORTICITY)
    this.fadeP = make(GLSL.FADE)
    this.pressureP = make(GLSL.PRESSURE)
    this.gradientP = make(GLSL.GRADIENT)
    this.displayP = make(GLSL.DISPLAY)
    gl.deleteShader(vertex)
  }

  /** Size the canvas and, when the simulation size changes, start a fresh, empty simulation. */
  resize(cssW: number, cssH: number, dpr: number): void {
    this.cssW = cssW
    this.cssH = cssH
    this.dpr = dpr
    this.canvas.width = Math.max(1, Math.round(cssW * dpr))
    this.canvas.height = Math.max(1, Math.round(cssH * dpr))

    const w = Math.max(16, Math.round(cssW / this.settings.simCell))
    const h = Math.max(16, Math.round(cssH / this.settings.simCell))
    if (w === this.simW && h === this.simH && this.velocity) return
    this.freeTargets()
    this.simW = w
    this.simH = h
    this.velocity = this.pair(w, h)
    this.dye = this.pair(w, h)
    this.pressure = this.pair(w, h)
    this.divergence = this.target(w, h)
    this.curl = this.target(w, h)
    for (const t of [this.velocity.read, this.velocity.write, this.dye.read, this.dye.write, this.pressure.read, this.pressure.write, this.divergence, this.curl]) {
      this.clearTarget(t)
    }
  }

  /** Empty the fluid: no colour, no motion. */
  clear(): void {
    if (!this.velocity || !this.dye || !this.pressure) return
    for (const t of [this.velocity.read, this.velocity.write, this.dye.read, this.dye.write, this.pressure.read, this.pressure.write]) {
      this.clearTarget(t)
    }
  }

  /**
   * Push the fluid and drop colour in. `x`, `y` are 0–1 with y up;
   * `vx`, `vy` are in texels per second; `radius` is in squared fractions of the height.
   */
  splat(x: number, y: number, vx: number, vy: number, color: readonly [number, number, number], radius: number): void {
    const { velocity, dye } = this
    if (!velocity || !dye) return
    const aspect = this.simW / this.simH
    const p = this.splatP.use().f('uAspect', aspect).f('uPoint', x, y).f('uRadius', radius)
    if (vx !== 0 || vy !== 0) {
      p.tex('uTarget', velocity.read, 0).f('uColor', vx, vy, 0)
      this.blit(velocity.write)
      velocity.swap()
    }
    p.tex('uTarget', dye.read, 0).f('uColor', color[0], color[1], color[2])
    this.blit(dye.write)
    dye.swap()
  }

  step(dt: number): void {
    const { velocity, dye, pressure, divergence, curl, settings: s } = this
    if (!velocity || !dye || !pressure || !divergence || !curl) return
    const gl = this.gl
    gl.disable(gl.BLEND)
    const texel = [1 / this.simW, 1 / this.simH] as const

    this.curlP.use().f('uTexel', ...texel).tex('uVelocity', velocity.read, 0)
    this.blit(curl)

    this.vorticityP.use().f('uTexel', ...texel).f('uCurlAmount', s.curl).f('uDt', dt).tex('uVelocity', velocity.read, 0).tex('uCurl', curl, 1)
    this.blit(velocity.write)
    velocity.swap()

    this.divergenceP.use().f('uTexel', ...texel).tex('uVelocity', velocity.read, 0)
    this.blit(divergence)

    this.fadeP.use().f('uValue', s.pressureDecay).tex('uTexture', pressure.read, 0)
    this.blit(pressure.write)
    pressure.swap()

    this.pressureP.use().f('uTexel', ...texel).tex('uDivergence', divergence, 1)
    for (let i = 0; i < s.pressureIterations; i++) {
      this.pressureP.tex('uPressure', pressure.read, 0)
      this.blit(pressure.write)
      pressure.swap()
    }

    this.gradientP.use().f('uTexel', ...texel).tex('uPressure', pressure.read, 0).tex('uVelocity', velocity.read, 1)
    this.blit(velocity.write)
    velocity.swap()

    this.advectP.use().f('uTexel', ...texel).f('uDt', dt).f('uDissipation', s.velocityDissipation).tex('uVelocity', velocity.read, 0).tex('uSource', velocity.read, 1)
    this.blit(velocity.write)
    velocity.swap()

    this.advectP.f('uDissipation', s.dyeDissipation).tex('uVelocity', velocity.read, 0).tex('uSource', dye.read, 1)
    this.blit(dye.write)
    dye.swap()
  }

  /** Draw the current dye to the canvas as a grid. */
  render(look: GridLook): void {
    const { dye } = this
    if (!dye) return
    const gl = this.gl
    const k = this.dpr
    this.displayP
      .use()
      .tex('uDye', dye.read, 0)
      .f('uResolution', this.canvas.width, this.canvas.height)
      .f('uCell', look.cell * k)
      .f('uLine', look.line * k)
      .f('uGain', look.gain)
      .f('uFloor', look.floor)
      .f('uLift', look.lift)
      .f('uSaturation', look.saturation)
      .f('uSteps', look.steps)
      .f('uOutlineFrom', look.outlineFrom)
      .f('uCircleShare', look.circleShare)
      .f('uBase', look.base)
      .f('uMinSize', look.minSize)
      .f('uMaxSize', look.maxSize)
      .f('uBaseColor', ...look.baseColor)
      .f('uBrightness', look.brightness)
      .f('uGlow', look.glow)
      .f('uGlowRadius', Math.max(1, look.glowRadius * k))
      .f('uGlowPoint', look.glowX * k, look.glowY * k)
      .f('uGlowColor', ...look.glowColor)
      .f('uLight', look.light ? 1 : 0)
      .f('uBackground', ...look.background)
      .f('uInk', look.ink)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.bindVertexArray(this.vao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** CSS size the canvas was last sized for. */
  get size(): { width: number; height: number } {
    return { width: this.cssW, height: this.cssH }
  }

  dispose(): void {
    const gl = this.gl
    this.freeTargets()
    for (const p of this.programs) gl.deleteProgram(p.id)
    gl.deleteBuffer(this.buffer)
    gl.deleteVertexArray(this.vao)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  // ── internals ──────────────────────────────────────────────

  private blit(target: Target): void {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo)
    gl.viewport(0, 0, target.w, target.h)
    gl.bindVertexArray(this.vao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private clearTarget(t: Target): void {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo)
    gl.viewport(0, 0, t.w, t.h)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  private target(w: number, h: number): Target {
    const gl = this.gl
    const tex = gl.createTexture()
    const fbo = gl.createFramebuffer()
    if (!tex || !fbo) throw new Error('Could not create a render target')
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Half-float render targets are not supported')
    }
    return { tex, fbo, w, h }
  }

  private pair(w: number, h: number): Pair {
    const p: Pair = {
      read: this.target(w, h),
      write: this.target(w, h),
      swap() {
        const t = p.read
        p.read = p.write
        p.write = t
      },
    }
    return p
  }

  private freeTargets(): void {
    const gl = this.gl
    const all: (Target | null)[] = [
      this.velocity?.read ?? null,
      this.velocity?.write ?? null,
      this.dye?.read ?? null,
      this.dye?.write ?? null,
      this.pressure?.read ?? null,
      this.pressure?.write ?? null,
      this.divergence,
      this.curl,
    ]
    for (const t of all) {
      if (!t) continue
      gl.deleteTexture(t.tex)
      gl.deleteFramebuffer(t.fbo)
    }
    this.velocity = this.dye = this.pressure = null
    this.divergence = this.curl = null
  }
}
