/** Numbers baked into the shader when it is compiled. */
export interface RippleShape {
  /** Full waves down the height of the hero. */
  waves: number
  /** Full waves across one hero-height of width. */
  crossWaves: number
  /** How fast the waves travel, in radians per second. */
  speed: number
  /** Extra shift of red and blue against green, as a fraction of the displacement. */
  chroma: number
  /** Brightness of the glints on wave crests, per unit of displacement. */
  shine: number
}

export interface Ripple {
  /** Largest texture side this GPU accepts. */
  maxTextureSize: number
  /** Replace the picture being rippled. */
  upload: (source: HTMLCanvasElement) => void
  /** Draw one frame. `amplitude` is displacement as a fraction of hero height. */
  draw: (amplitude: number, time: number, phase: number) => void
  /** Free every GL resource. */
  destroy: () => void
}

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

const glsl = (n: number) => n.toFixed(4)

function fragmentSource(shape: RippleShape): string {
  const freq = glsl(shape.waves * Math.PI * 2)
  const cross = glsl(shape.crossWaves * Math.PI * 2)
  const speed = glsl(shape.speed)
  return `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uScene;
uniform float uAmp;
uniform float uTime;
uniform float uPhase;
uniform float uAspect;

void main() {
  // Work in units of hero height so waves are round, not stretched.
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  float t = uTime;

  // Three wave trains; the first two bend each other so no line stays straight.
  float a = sin(p.y * ${freq} + t * ${speed} + uPhase + 1.3 * sin(p.x * ${cross} * 0.5 + t * 0.6));
  float b = sin(p.x * ${cross} - t * ${speed} * 0.8 + uPhase * 0.7 + 1.1 * sin(p.y * ${freq} * 0.6 - t * 0.5));
  float c = sin((p.x + p.y) * ${freq} * 1.7 + t * ${speed} * 1.6 - uPhase * 1.3);

  vec2 d = vec2(a + 0.35 * c, b + 0.35 * c) * uAmp;
  d.x /= uAspect;

  // Red and blue are bent slightly more and less than green, like light through water.
  float r = texture2D(uScene, vUv + d * (1.0 + ${glsl(shape.chroma)})).r;
  float g = texture2D(uScene, vUv + d).g;
  float bl = texture2D(uScene, vUv + d * (1.0 - ${glsl(shape.chroma)})).b;

  vec3 colour = vec3(r, g, bl) + ${glsl(shape.shine)} * uAmp * a * b;
  gl_FragColor = vec4(colour, 1.0);
}`
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

/**
 * Set up the ripple shader on a canvas. Returns null when WebGL is not
 * available (or its context is currently lost), so the caller can fall back.
 */
export function createRipple(canvas: HTMLCanvasElement, shape: RippleShape): Ripple | null {
  let gl: WebGLRenderingContext | null = null
  try {
    gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    })
  } catch {
    gl = null
  }
  if (!gl || gl.isContextLost()) return null
  const ctx = gl

  const vertex = compile(ctx, ctx.VERTEX_SHADER, VERTEX)
  const fragment = compile(ctx, ctx.FRAGMENT_SHADER, fragmentSource(shape))
  const program = ctx.createProgram()
  const buffer = ctx.createBuffer()
  const texture = ctx.createTexture()

  const destroy = () => {
    if (vertex) ctx.deleteShader(vertex)
    if (fragment) ctx.deleteShader(fragment)
    if (program) ctx.deleteProgram(program)
    if (buffer) ctx.deleteBuffer(buffer)
    if (texture) ctx.deleteTexture(texture)
  }

  if (!vertex || !fragment || !program || !buffer || !texture) {
    destroy()
    return null
  }

  ctx.attachShader(program, vertex)
  ctx.attachShader(program, fragment)
  ctx.linkProgram(program)
  if (!ctx.getProgramParameter(program, ctx.LINK_STATUS)) {
    destroy()
    return null
  }
  ctx.useProgram(program)

  // One quad covering the canvas.
  ctx.bindBuffer(ctx.ARRAY_BUFFER, buffer)
  ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), ctx.STATIC_DRAW)
  const aPos = ctx.getAttribLocation(program, 'aPos')
  ctx.enableVertexAttribArray(aPos)
  ctx.vertexAttribPointer(aPos, 2, ctx.FLOAT, false, 0, 0)

  ctx.activeTexture(ctx.TEXTURE0)
  ctx.bindTexture(ctx.TEXTURE_2D, texture)
  // Clamped and unmipmapped, which is what allows any texture size in WebGL 1.
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR)
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR)
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE)
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE)
  ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, 1)
  ctx.uniform1i(ctx.getUniformLocation(program, 'uScene'), 0)

  const uAmp = ctx.getUniformLocation(program, 'uAmp')
  const uTime = ctx.getUniformLocation(program, 'uTime')
  const uPhase = ctx.getUniformLocation(program, 'uPhase')
  const uAspect = ctx.getUniformLocation(program, 'uAspect')

  return {
    maxTextureSize: Number(ctx.getParameter(ctx.MAX_TEXTURE_SIZE)) || 2048,
    upload(source) {
      if (ctx.isContextLost()) return
      ctx.viewport(0, 0, canvas.width, canvas.height)
      ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, source)
      ctx.uniform1f(uAspect, canvas.width / Math.max(1, canvas.height))
    },
    draw(amplitude, time, phase) {
      if (ctx.isContextLost()) return
      ctx.uniform1f(uAmp, amplitude)
      ctx.uniform1f(uTime, time)
      ctx.uniform1f(uPhase, phase)
      ctx.drawArrays(ctx.TRIANGLE_STRIP, 0, 4)
    },
    destroy,
  }
}
