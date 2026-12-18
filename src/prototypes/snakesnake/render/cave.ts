import * as THREE from 'three'
import { flatMaterial } from '../../appliance-defiance/render/parts'
import type { GameState } from '../sim/types'
import type { Shade } from './light'

/**
 * A Wild cave in the dark. The floor is one plane drawn by a small shader
 * from a data texture holding each cell's light, sketch and floor mask, so
 * the light pool is smooth and costs one draw call; the rock is chunky
 * blocks, two instanced meshes (fill and ink hull) whose per-instance colour
 * carries the light. Puddles are drawn by the same floor shader, from a mask
 * in the texture's fourth channel. No real lights per cell. One cell is one unit, centred
 * on the origin as the Classic board is.
 */

export const CAVE_COLOURS = {
  /** The dark itself, and the background round the cave. */
  dark: 0x0d0b1c,
  /** Floor stone in full light: warm, cosy. */
  floor: 0xd9a86c,
  /** Floor stone at the edge of the light, and the lines between stones. */
  floorDim: 0x8a5d4a,
  grout: 0x5a3a3c,
  /** Rock, blue-violet; two tones mixed per block. */
  rock: 0x6e5ca8,
  rockAlt: 0x5a4c94,
  /** The ink outline of lit rock. */
  ink: 0x1f1a24,
  /** Remembered ground: pale sketch lines. */
  sketch: 0xb9b2e8,
  /** The crack: a dull seam when sealed, a bright one when open. */
  seam: 0x2a1c24,
  open: 0xffd27a,
  /** Puddles: deep still water, and the gloss on it in the light. */
  water: 0x2a2a5e,
  shine: 0xd8d2ff,
}

/** Rock heights, in cells, varied per block so the rock reads as chunky. */
const ROCK = { low: 0.62, high: 0.92, outline: 0.04 }
/** How strongly the sketch shows on remembered rock and floor. */
const SKETCH = { rock: 0.55, floorEdge: 0.5, floorGrid: 0.07 }
/** The open crack's halo: size in cells, and its slow breathing (none under reduced motion). */
const HALO = { size: 4.2, pulse: 0.12, rate: 0.6 }

/** A small fixed hash of a cell, 0 to 1. */
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** A soft round glow, white in the middle fading to nothing, for additive cards. */
export function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** A jagged seam across a cell, drawn once: white on clear, tinted by its material. */
function seamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const points: [number, number][] = [
    [10, 70],
    [32, 58],
    [46, 74],
    [64, 52],
    [80, 66],
    [96, 50],
    [118, 60],
  ]
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#fff'
  for (const [width, alpha] of [
    [16, 0.35],
    [8, 1],
  ] as const) {
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    ctx.beginPath()
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    // Two small side cracks.
    ctx.moveTo(46, 74)
    ctx.lineTo(40, 96)
    ctx.moveTo(80, 66)
    ctx.lineTo(88, 86)
    ctx.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const FLOOR_VERTEX = /* glsl */ `
uniform vec2 size;
varying vec2 vCell;
void main() {
  vCell = vec2(position.x + size.x * 0.5, position.z + size.y * 0.5);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const FLOOR_FRAGMENT = /* glsl */ `
uniform sampler2D shade;
uniform vec2 size;
uniform vec3 dark;
uniform vec3 floorLit;
uniform vec3 floorDim;
uniform vec3 grout;
uniform vec3 sketch;
uniform vec3 sketchLevels;
uniform vec3 water;
uniform vec3 shine;
varying vec2 vCell;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec4 cell(vec2 id) { return texture2D(shade, (id + 0.5) / size); }

void main() {
  vec2 id = floor(vCell);
  vec2 f = vCell - id;
  vec4 here = cell(id);
  float isFloor = step(0.5, here.b);
  // The light, smooth across cells, then gently gathered into bands for the cel look.
  float l = texture2D(shade, vCell / size).r;
  float band = floor(l * 4.0 + 0.5) / 4.0;
  l = mix(l, band, 0.45);

  // Stones: a slightly different shade per cell, darker lines between them.
  float h = hash(id);
  vec3 stone = mix(floorDim, floorLit, smoothstep(0.15, 1.0, l) * (0.88 + 0.12 * h));
  float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  stone = mix(grout, stone, smoothstep(0.03, 0.07, edge));
  vec3 colour = mix(dark, stone, clamp(l * 1.15, 0.0, 1.0) * isFloor);

  // The remembered sketch: firm lines where floor meets rock, faint ones between stones.
  float s = here.g * isFloor * (1.0 - l);
  float rockL = 1.0 - step(0.5, cell(id - vec2(1.0, 0.0)).b);
  float rockR = 1.0 - step(0.5, cell(id + vec2(1.0, 0.0)).b);
  float rockD = 1.0 - step(0.5, cell(id - vec2(0.0, 1.0)).b);
  float rockU = 1.0 - step(0.5, cell(id + vec2(0.0, 1.0)).b);
  float w = 0.05;
  float wall = max(max(rockL * (1.0 - step(w, f.x)), rockR * step(1.0 - w, f.x)),
                   max(rockD * (1.0 - step(w, f.y)), rockU * step(1.0 - w, f.y)));
  float grid = 1.0 - smoothstep(0.015, 0.035, edge);

  // Puddles: the mask, smoothed across cells, makes rounded pools; dark
  // glossy water with a still sheen, an ink rim, and a sketched rim once remembered.
  float wetness = texture2D(shade, vCell / size).a * isFloor;
  float wet = smoothstep(0.36, 0.48, wetness);
  float rim = wet * (1.0 - smoothstep(0.48, 0.6, wetness));
  float sheen = smoothstep(0.55, 0.95, sin((vCell.x * 0.7 - vCell.y) * 3.1)) * smoothstep(0.55, 0.8, wetness);
  vec3 pool = water * (0.35 + 0.75 * l) + shine * sheen * 0.55 * l;
  colour = mix(colour, mix(dark, pool, clamp(l * 1.3, 0.0, 1.0)), wet);
  colour = mix(colour, grout * 0.6, rim * clamp(l * 1.5, 0.0, 1.0) * 0.8);
  grid *= 1.0 - wet;
  colour += sketch * s * max(max(wall * sketchLevels.x, grid * sketchLevels.y), rim * sketchLevels.x);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`

export interface CaveView {
  group: THREE.Group
  /** Each cell's drawn light and sketch, eased by the rig. */
  shade: Shade
  /** Lay out a new cave (its rock and floor). */
  build(state: GameState): void
  /** Push the shade to the GPU and pose the crack. */
  update(state: GameState, now: number, reduced: boolean): void
  dispose(): void
}

export function createCave(glow: THREE.Texture): CaveView {
  const group = new THREE.Group()
  const shade: Shade = { light: new Float32Array(0), sketch: new Float32Array(0) }

  // Floor.
  let data = new Uint8Array(4)
  let texture = new THREE.DataTexture(data, 1, 1)
  const uniforms = {
    shade: { value: texture as THREE.Texture },
    size: { value: new THREE.Vector2(1, 1) },
    dark: { value: new THREE.Color(CAVE_COLOURS.dark) },
    floorLit: { value: new THREE.Color(CAVE_COLOURS.floor) },
    floorDim: { value: new THREE.Color(CAVE_COLOURS.floorDim) },
    grout: { value: new THREE.Color(CAVE_COLOURS.grout) },
    sketch: { value: new THREE.Color(CAVE_COLOURS.sketch) },
    sketchLevels: { value: new THREE.Vector3(SKETCH.floorEdge, SKETCH.floorGrid, 0) },
    water: { value: new THREE.Color(CAVE_COLOURS.water) },
    shine: { value: new THREE.Color(CAVE_COLOURS.shine) },
  }
  const floorMaterial = new THREE.ShaderMaterial({ uniforms, vertexShader: FLOOR_VERTEX, fragmentShader: FLOOR_FRAGMENT })
  let floor: THREE.Mesh | null = null

  // Rock.
  const rockGeometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const o = ROCK.outline
  const hullGeometry = new THREE.BoxGeometry(1 + o * 2, 1 + o, 1 + o * 2).translate(0, (1 + o) / 2, 0)
  const rockMaterial = flatMaterial(0xffffff)
  const hullMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide })
  let rock: THREE.InstancedMesh | null = null
  let hull: THREE.InstancedMesh | null = null
  /** Each rock block's cell index and its own colour (linear RGB). */
  let rockCells = new Int32Array(0)
  let rockTint = new Float32Array(0)
  /** Each block's height, and whether it is drawn yet: rock never seen is left out, so the dark gives nothing away. */
  let rockTall = new Float32Array(0)
  let rockShown = new Uint8Array(0)

  // The crack: a seam on the floor and, once open, a halo.
  const seamTex = seamTexture()
  const seamMaterial = new THREE.MeshBasicMaterial({ map: seamTex, color: CAVE_COLOURS.seam, transparent: true, depthWrite: false })
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), seamMaterial)
  seam.position.y = 0.01
  seam.renderOrder = 1
  const haloMaterial = new THREE.MeshBasicMaterial({
    map: glow,
    color: CAVE_COLOURS.open,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), haloMaterial)
  halo.position.y = 0.02
  halo.renderOrder = 2
  group.add(seam, halo)

  const dark = new THREE.Color(CAVE_COLOURS.dark)
  const ink = new THREE.Color(CAVE_COLOURS.ink)
  const pale = new THREE.Color(CAVE_COLOURS.sketch)
  const seamDull = new THREE.Color(CAVE_COLOURS.seam)
  const seamOpen = new THREE.Color(CAVE_COLOURS.open)
  const rockA = new THREE.Color(CAVE_COLOURS.rock)
  const rockB = new THREE.Color(CAVE_COLOURS.rockAlt)
  const matrix = new THREE.Matrix4()
  const spot = new THREE.Vector3()
  const scale = new THREE.Vector3()
  const quat = new THREE.Quaternion()

  let width = 0
  let solid = new Uint8Array(0)
  /** 255 where a cell is a puddle. */
  let wet = new Uint8Array(0)

  function clear() {
    for (const mesh of [rock, hull]) if (mesh) (group.remove(mesh), mesh.dispose())
    rock = hull = null
    if (floor) {
      group.remove(floor)
      floor.geometry.dispose()
      floor = null
    }
  }

  return {
    group,
    shade,

    build(state) {
      clear()
      const { width: w, height: h, walls } = state.config
      width = w
      solid = new Uint8Array(w * h)
      for (const c of walls) solid[c.y * w + c.x] = 1
      wet = new Uint8Array(w * h)
      for (const c of state.wild?.puddles ?? []) wet[c.y * w + c.x] = 255
      shade.light = new Float32Array(w * h)
      shade.sketch = new Float32Array(w * h)

      texture.dispose()
      data = new Uint8Array(w * h * 4)
      texture = new THREE.DataTexture(data, w, h)
      texture.magFilter = THREE.LinearFilter
      texture.minFilter = THREE.LinearFilter
      texture.generateMipmaps = false
      texture.needsUpdate = true
      uniforms.shade.value = texture
      uniforms.size.value.set(w, h)
      floor = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), floorMaterial)
      group.add(floor)

      const n = walls.length
      rock = new THREE.InstancedMesh(rockGeometry, rockMaterial, Math.max(1, n))
      hull = new THREE.InstancedMesh(hullGeometry, hullMaterial, Math.max(1, n))
      hull.instanceMatrix = rock.instanceMatrix
      rock.count = hull.count = n
      rockCells = new Int32Array(n)
      rockTint = new Float32Array(n * 3)
      rockTall = new Float32Array(n)
      rockShown = new Uint8Array(n)
      const tint = new THREE.Color()
      walls.forEach((c, i) => {
        const r = hash(c.x, c.y)
        const tall = ROCK.low + (ROCK.high - ROCK.low) * r
        spot.set(c.x - (w - 1) / 2, 0, c.y - (h - 1) / 2)
        rockTall[i] = tall
        // Hidden (no size) until first seen.
        matrix.compose(spot, quat, scale.set(0, 0, 0))
        rock!.setMatrixAt(i, matrix)
        rockCells[i] = c.y * w + c.x
        tint.copy(rockA).lerp(rockB, hash(c.y + 7, c.x + 3))
        rockTint[i * 3] = tint.r
        rockTint[i * 3 + 1] = tint.g
        rockTint[i * 3 + 2] = tint.b
        rock!.setColorAt(i, dark)
        hull!.setColorAt(i, dark)
      })
      for (const mesh of [rock, hull]) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.frustumCulled = false
        group.add(mesh)
      }

      const crack = state.wild?.crack.cell
      if (crack) {
        seam.position.set(crack.x - (w - 1) / 2, 0.01, crack.y - (h - 1) / 2)
        halo.position.set(seam.position.x, 0.02, seam.position.z)
      }
    },

    update(state, now, reduced) {
      if (!floor || !rock || !hull) return
      const { light, sketch } = shade
      for (let i = 0; i < light.length; i++) {
        const j = i * 4
        data[j] = Math.round(light[i] * 255)
        data[j + 1] = Math.round(sketch[i] * 255)
        data[j + 2] = solid[i] ? 0 : 255
        data[j + 3] = wet[i]
      }
      texture.needsUpdate = true

      // Rock: lit blocks in their own colour with ink edges; remembered ones as pale outlines only.
      const fill = rock.instanceColor
      const edge = hull.instanceColor
      if (!fill || !edge) return
      let moved = false
      for (let i = 0; i < rockCells.length; i++) {
        const c = rockCells[i]
        const l = light[c]
        const s = sketch[c] * SKETCH.rock
        if (!rockShown[i] && (l > 0.004 || s > 0.004)) {
          rockShown[i] = 1
          spot.set((c % width) - (width - 1) / 2, 0, Math.floor(c / width) - (solid.length / width - 1) / 2)
          matrix.compose(spot, quat, scale.set(1, rockTall[i], 1))
          rock.setMatrixAt(i, matrix)
          moved = true
        }
        const k = i * 3
        // Black in the dark, so unseen rock gives nothing away.
        fill.setXYZ(i, rockTint[k] * l, rockTint[k + 1] * l, rockTint[k + 2] * l)
        // Dark, then the sketch, then ink as the light comes up.
        const er = dark.r + (pale.r - dark.r) * s
        const eg = dark.g + (pale.g - dark.g) * s
        const eb = dark.b + (pale.b - dark.b) * s
        edge.setXYZ(i, er + (ink.r - er) * l, eg + (ink.g - eg) * l, eb + (ink.b - eb) * l)
      }
      fill.needsUpdate = true
      edge.needsUpdate = true
      if (moved) rock.instanceMatrix.needsUpdate = true

      // The crack: sealed, a dull seam seen only in light; open, a bright seam with a halo seen from anywhere.
      const w = state.wild
      if (!w) return
      const ci = w.crack.cell.y * width + w.crack.cell.x
      if (w.crack.open) {
        seamMaterial.color.copy(seamOpen)
        seamMaterial.opacity = 1
        seamMaterial.blending = THREE.AdditiveBlending
        halo.visible = true
        const breathe = reduced ? 1 : 1 + HALO.pulse * Math.sin(now * HALO.rate * Math.PI * 2)
        halo.scale.setScalar(HALO.size * breathe)
        haloMaterial.opacity = 0.75
      } else {
        seamMaterial.color.copy(seamDull)
        seamMaterial.opacity = Math.min(1, light[ci] * 1.4)
        seamMaterial.blending = THREE.NormalBlending
        halo.visible = false
      }
      seam.visible = seamMaterial.opacity > 0.01
    },

    dispose() {
      clear()
      texture.dispose()
      floorMaterial.dispose()
      rockGeometry.dispose()
      hullGeometry.dispose()
      rockMaterial.dispose()
      hullMaterial.dispose()
      seamTex.dispose()
      seamMaterial.dispose()
      haloMaterial.dispose()
      seam.geometry.dispose()
      halo.geometry.dispose()
    },
  }
}
