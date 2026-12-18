/**
 * Hand-drawn surfaces for the road and what lies beside it: chunky cartoon
 * shapes with ink edges, drawn in code onto a square canvas once at start-up.
 * They are drawn in greys only, so the theme's colour (which blends from one
 * stage to the next) tints them. Every surface tiles: anything that crosses an
 * edge is drawn again on the opposite side.
 *
 * Nothing here touches three.js or the DOM, so the drawings can be tested by
 * handing them a pen that just writes down what it is asked to do.
 */

/** The part of a 2D canvas context the surfaces draw with. */
export type Pen = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'beginPath'
  | 'moveTo'
  | 'lineTo'
  | 'quadraticCurveTo'
  | 'closePath'
  | 'fill'
  | 'stroke'
  | 'fillRect'
>

export interface Surface {
  /** Canvas width and height in pixels: a power of two, so it can be mipmapped and repeated. */
  size: number
  draw(pen: Pen): void
}

export const SURFACE_IDS = ['cobbles', 'tarmac', 'flagstones', 'tiles', 'grass', 'verge', 'cracks'] as const
export type SurfaceId = (typeof SURFACE_IDS)[number]

/** A grey from 0 (black) to 255 (white), as a canvas colour. */
function grey(v: number): string {
  const h = Math.round(Math.max(0, Math.min(255, v)))
    .toString(16)
    .padStart(2, '0')
  return `#${h}${h}${h}`
}

/** The ink of every edge: dark enough to read as the characters' outlines once tinted. */
const INK = grey(52)

/** A fixed pseudo-random sequence from a seed. */
function random(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

type Point = [number, number]

/** Call `draw` at every copy of something at (x, y) of reach `r` that shows on a tiling canvas of `size`. */
function tiled(size: number, x: number, y: number, r: number, draw: (dx: number, dy: number) => void): void {
  for (const ox of [-size, 0, size]) {
    if (x + ox + r < 0 || x + ox - r > size) continue
    for (const oy of [-size, 0, size]) {
      if (y + oy + r < 0 || y + oy - r > size) continue
      draw(ox, oy)
    }
  }
}

/** A lumpy rounded outline round (x, y): `corners` points, each pushed in or out a little. */
function lump(rand: () => number, x: number, y: number, rx: number, ry: number, corners = 8, rough = 0.12): Point[] {
  const turn = rand() * Math.PI * 2
  return Array.from({ length: corners }, (_, i) => {
    const a = turn + (i / corners) * Math.PI * 2
    const k = 1 - rough + rand() * rough * 2
    return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k] as Point
  })
}

/** A smooth closed shape through the midpoints of `points`, shrunk by `scale` towards their middle and moved by (dx, dy). */
function blob(pen: Pen, points: Point[], scale = 1, dx = 0, dy = 0): void {
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length
  const cy = points.reduce((s, p) => s + p[1], 0) / points.length
  const at = (i: number): Point => {
    const [px, py] = points[(i + points.length) % points.length]
    return [cx + (px - cx) * scale + dx, cy + (py - cy) * scale + dy]
  }
  const mid = (i: number): Point => {
    const a = at(i)
    const b = at(i + 1)
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  }
  pen.beginPath()
  const start = mid(0)
  pen.moveTo(start[0], start[1])
  for (let i = 1; i <= points.length; i++) {
    const corner = at(i)
    const next = mid(i)
    pen.quadraticCurveTo(corner[0], corner[1], next[0], next[1])
  }
  pen.closePath()
}

/** A rounded rectangle, its corners a little uneven, as a hand would draw it. */
function slab(pen: Pen, rand: () => number, x: number, y: number, w: number, h: number, round: number): void {
  const j = () => (rand() - 0.5) * round * 0.5
  const r = round
  pen.beginPath()
  pen.moveTo(x + r, y + j())
  pen.lineTo(x + w - r, y + j())
  pen.quadraticCurveTo(x + w + j(), y + j(), x + w + j(), y + r)
  pen.lineTo(x + w + j(), y + h - r)
  pen.quadraticCurveTo(x + w + j(), y + h + j(), x + w - r, y + h + j())
  pen.lineTo(x + r, y + h + j())
  pen.quadraticCurveTo(x + j(), y + h + j(), x + j(), y + h - r)
  pen.lineTo(x + j(), y + r)
  pen.quadraticCurveTo(x + j(), y + j(), x + r, y + j())
  pen.closePath()
}

/** A wobbly hand-drawn line through `points`, moved by (dx, dy). */
function scribble(pen: Pen, points: Point[], dx = 0, dy = 0): void {
  pen.beginPath()
  pen.moveTo(points[0][0] + dx, points[0][1] + dy)
  for (let i = 1; i < points.length; i++) pen.lineTo(points[i][0] + dx, points[i][1] + dy)
  pen.stroke()
}

/** A wandering crack: `steps` short segments, each turning a little from the last. */
function crackPath(rand: () => number, x: number, y: number, steps: number, step: number): Point[] {
  let a = rand() * Math.PI * 2
  const points: Point[] = [[x, y]]
  for (let i = 0; i < steps; i++) {
    a += (rand() - 0.5) * 1.3
    x += Math.cos(a) * step * (0.6 + rand() * 0.8)
    y += Math.sin(a) * step * (0.6 + rand() * 0.8)
    points.push([x, y])
  }
  return points
}

/** Soft patches of a lighter or darker tone, for a painterly mottle. */
function mottle(pen: Pen, rand: () => number, size: number, count: number, tones: number[], radius: [number, number]): void {
  for (let i = 0; i < count; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = radius[0] + rand() * (radius[1] - radius[0])
    const shape = lump(rand, x, y, r, r * (0.6 + rand() * 0.4), 9, 0.25)
    pen.fillStyle = grey(tones[i % tones.length])
    tiled(size, x, y, r * 1.3, (dx, dy) => {
      blob(pen, shape, 1, dx, dy)
      pen.fill()
    })
  }
}

/** A tuft of grass: three short dashes fanning up from one root. */
function tuft(pen: Pen, x: number, y: number, h: number, lean: number): void {
  for (const k of [-1, 0, 1]) {
    pen.beginPath()
    pen.moveTo(x + k * h * 0.15, y)
    pen.quadraticCurveTo(x + k * h * 0.2, y - h * 0.5, x + k * h * 0.45 + lean, y - h * (k === 0 ? 1 : 0.75))
    pen.stroke()
  }
}

/**
 * The garden path: rounded cobbles in staggered rows, each with a lighter top
 * face and a darker lip on the side facing the camera (the canvas's bottom),
 * set in dark ink gaps.
 */
function cobbles(seed: number): Surface {
  const size = 256
  return {
    size,
    draw(pen) {
      const rand = random(seed)
      // The gaps are a soft dark rather than full ink: at a slant, full ink turned the path into noise.
      pen.fillStyle = grey(120)
      pen.fillRect(0, 0, size, size)
      const rows = 4
      const cell = size / rows
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < rows; col++) {
          const x = (col + 0.5 + (row % 2) * 0.5) * cell + (rand() - 0.5) * 6
          const y = (row + 0.5) * cell + (rand() - 0.5) * 6
          const rx = cell * (0.41 + rand() * 0.04)
          const ry = cell * (0.39 + rand() * 0.05)
          const stone = lump(rand, x, y, rx, ry, 8, 0.1)
          const tone = 215 + rand() * 20
          const fleck = rand() < 0.35
          const fx = (rand() - 0.5) * rx * 0.6
          tiled(size, x, y, rx * 1.2, (dx, dy) => {
            // The lip, then the body, then the lit top shifted away from the camera.
            pen.fillStyle = grey(tone - 35)
            blob(pen, stone, 1, dx, dy)
            pen.fill()
            pen.fillStyle = grey(tone)
            blob(pen, stone, 0.9, dx, dy - 3)
            pen.fill()
            pen.fillStyle = grey(tone + 18)
            blob(pen, stone, 0.66, dx, dy - 7)
            pen.fill()
            if (fleck) {
              pen.fillStyle = grey(tone - 25)
              blob(pen, lump(random(seed + row * 7 + col), x + fx, y - 8, 4, 3, 6, 0.2), 1, dx, dy)
              pen.fill()
            }
          })
        }
      }
    },
  }
}

/** The street's tarmac: a quiet mottle, a scatter of grit and the odd patched crack. */
function tarmac(seed: number): Surface {
  const size = 256
  return {
    size,
    draw(pen) {
      const rand = random(seed)
      pen.fillStyle = grey(232)
      pen.fillRect(0, 0, size, size)
      mottle(pen, rand, size, 8, [222, 240], [26, 46])
      pen.fillStyle = grey(200)
      for (let i = 0; i < 40; i++) {
        const x = rand() * size
        const y = rand() * size
        pen.fillRect(x, y, 2 + rand() * 2, 2)
      }
      pen.strokeStyle = grey(170)
      pen.lineWidth = 2.5
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      const crack = crackPath(rand, rand() * size, rand() * size, 5, 14)
      tiled(size, crack[0][0], crack[0][1], 100, (dx, dy) => scribble(pen, crack, dx, dy))
    },
  }
}

/**
 * Paving: running-bond flagstones (each row shifted half a slab) with soft
 * mottled patches and a dark ink grout. Two slabs across and two rows down.
 */
function flagstones(seed: number): Surface {
  const size = 256
  return {
    size,
    draw(pen) {
      const rand = random(seed)
      pen.fillStyle = INK
      pen.fillRect(0, 0, size, size)
      const w = size / 2
      const h = size / 2
      const gap = 5
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 2; col++) {
          const x = col * w + (row % 2) * (w / 2)
          const y = row * h
          const tone = 215 + rand() * 25
          const corners = Math.floor(rand() * 1e6)
          const patches = Array.from({ length: 2 }, () => {
            const px = x + w * (0.25 + rand() * 0.5)
            const py = y + h * (0.25 + rand() * 0.5)
            return { shape: lump(rand, px, py, w * 0.16, h * 0.12, 7, 0.3), x: px, light: rand() < 0.5 }
          })
          const chip = rand() < 0.4 ? crackPath(rand, x + w * (0.2 + rand() * 0.6), y + h - gap - 2, 3, 8) : null
          tiled(size, x + w / 2, y + h / 2, w * 0.6, (dx, dy) => {
            // A darker lip along the near (bottom) edge, then the slab's face.
            pen.fillStyle = grey(tone - 40)
            slab(pen, random(corners), x + gap / 2 + dx, y + gap / 2 + dy, w - gap, h - gap, 10)
            pen.fill()
            pen.fillStyle = grey(tone)
            slab(pen, random(corners), x + gap / 2 + dx, y + gap / 2 + dy, w - gap, h - gap - 4, 10)
            pen.fill()
            for (const patch of patches) {
              pen.fillStyle = grey(tone + (patch.light ? 12 : -12))
              blob(pen, patch.shape, 1, dx, dy)
              pen.fill()
            }
            if (chip) {
              pen.strokeStyle = grey(tone - 70)
              pen.lineWidth = 2
              pen.lineCap = 'round'
              scribble(pen, chip, dx, dy)
            }
          })
        }
      }
    },
  }
}

/** The showroom floor: big polished squares, a pale grout and a glint across each. */
function tiles(seed: number): Surface {
  const size = 256
  return {
    size,
    draw(pen) {
      const rand = random(seed)
      pen.fillStyle = grey(150)
      pen.fillRect(0, 0, size, size)
      const cell = size / 2
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 2; col++) {
          const x = col * cell
          const y = row * cell
          pen.fillStyle = grey(238 + rand() * 10)
          slab(pen, rand, x + 2, y + 2, cell - 4, cell - 4, 4)
          pen.fill()
          // Two short parallel strokes of shine.
          pen.strokeStyle = grey(255)
          pen.lineCap = 'round'
          const sx = x + cell * (0.2 + rand() * 0.2)
          const sy = y + cell * (0.55 + rand() * 0.2)
          pen.lineWidth = 5
          scribble(pen, [
            [sx, sy],
            [sx + cell * 0.22, sy - cell * 0.22],
          ])
          pen.lineWidth = 3
          scribble(pen, [
            [sx + 12, sy + 4],
            [sx + 12 + cell * 0.1, sy + 4 - cell * 0.1],
          ])
        }
      }
    },
  }
}

/** Grass: a slightly darker green field (so the verge reads as the lit edge) with tufts of darker dashes. */
function grass(seed: number): Surface {
  const size = 256
  return {
    size,
    draw(pen) {
      const rand = random(seed)
      pen.fillStyle = grey(226)
      pen.fillRect(0, 0, size, size)
      mottle(pen, rand, size, 5, [236, 216], [24, 40])
      pen.strokeStyle = grey(178)
      pen.lineWidth = 3
      pen.lineCap = 'round'
      for (let i = 0; i < 12; i++) {
        const x = rand() * size
        const y = rand() * size
        const h = 9 + rand() * 6
        const lean = (rand() - 0.5) * 6
        tiled(size, x, y, h, (dx, dy) => tuft(pen, x + dx, y + dy, h, lean))
      }
    },
  }
}

/**
 * The verge: a strip of grass whose road edge (the canvas's left) is torn into
 * a jagged ink-edged lip. Left of the tear is clear, cut away by alphaTest.
 * It repeats down the canvas, so the tear joins up from one tile to the next.
 */
function verge(seed: number): Surface {
  const size = 256
  return {
    size,
    draw(pen) {
      const rand = random(seed)
      const teeth = 16
      const edge: Point[] = []
      for (let i = 0; i < teeth; i++) {
        const y = (i / teeth) * size
        // Alternate deep and shallow, so the lip reads as torn rather than combed.
        edge.push([i % 2 ? 46 + rand() * 14 : 22 + rand() * 12, y + (rand() - 0.5) * 6])
      }
      edge.push([edge[0][0], size])
      const lip = (inset: number, tone: string) => {
        pen.fillStyle = tone
        pen.beginPath()
        pen.moveTo(size, -1)
        pen.lineTo(edge[0][0] + inset, -1)
        for (const [x, y] of edge) pen.lineTo(x + inset, y)
        pen.lineTo(edge[edge.length - 1][0] + inset, size + 1)
        pen.lineTo(size, size + 1)
        pen.closePath()
        pen.fill()
      }
      // Ink, then a shadowed band under the lip, then the lit edge of the grass, which
      // settles a little way in to the tone of the field beyond so the strip has no outer edge.
      lip(0, INK)
      lip(6, grey(196))
      lip(13, grey(250))
      lip(40, grey(226))
      pen.strokeStyle = grey(190)
      pen.lineWidth = 3
      pen.lineCap = 'round'
      for (let i = 0; i < 9; i++) {
        const x = 90 + rand() * (size - 110)
        const y = rand() * size
        const h = 8 + rand() * 6
        const lean = (rand() - 0.5) * 5
        tiled(size, x, y, h, (dx, dy) => tuft(pen, x + dx, y + dy, h, lean))
      }
    },
  }
}

/**
 * Broken ground for the junkyard and the factory: two-tone painterly patches
 * with wobbly hand-drawn cracks over them, each with a pale lip along one side.
 */
function cracks(seed: number): Surface {
  const size = 256
  return {
    size,
    draw(pen) {
      const rand = random(seed)
      pen.fillStyle = grey(222)
      pen.fillRect(0, 0, size, size)
      mottle(pen, rand, size, 9, [206, 236, 214], [28, 58])
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      // Few cracks, in a softened ink: a field of them across the ground read as busy.
      for (let i = 0; i < 3; i++) {
        const main = crackPath(rand, rand() * size, rand() * size, 6, 16)
        const fork = main[2 + Math.floor(rand() * 3)]
        const twig = crackPath(rand, fork[0], fork[1], 2, 10)
        tiled(size, main[0][0], main[0][1], 120, (dx, dy) => {
          pen.strokeStyle = grey(246)
          pen.lineWidth = 2
          scribble(pen, main, dx + 1.5, dy + 2)
          pen.strokeStyle = grey(96)
          pen.lineWidth = 3
          scribble(pen, main, dx, dy)
          pen.lineWidth = 2
          scribble(pen, twig, dx, dy)
        })
      }
    },
  }
}

const SURFACES: Record<SurfaceId, (seed: number) => Surface> = { cobbles, tarmac, flagstones, tiles, grass, verge, cracks }

/** The drawing for one surface. The same seed always draws the same thing. */
export function surface(id: SurfaceId, seed = 1): Surface {
  return SURFACES[id](seed)
}
