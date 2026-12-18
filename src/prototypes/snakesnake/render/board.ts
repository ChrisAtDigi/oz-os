import * as THREE from 'three'
import { addOutlines, canvasTexture, flatMaterial } from '../../appliance-defiance/render/parts'

/**
 * The Classic board: a pale green-yellow screen with a faint pixel grid, set
 * in a low dark frame. One cell is one unit; the board is centred on the
 * origin with its surface at y = 0.
 */

export const BOARD_COLOURS = {
  /** The screen itself. */
  lcd: '#c8d65a',
  /** The ghost of the unlit pixels, a shade darker than the screen. */
  ghost: '#bfcd53',
  /** The faint line between cells. */
  grid: '#adbc47',
  /** The slab the screen sits in. */
  slab: 0x95a540,
  /** The raised frame round the edge. */
  wall: 0x3f4f24,
}

/** How the frame is built, in cells. */
export const FRAME = { thickness: 0.5, height: 0.45, slab: 0.3 }

/** Pixels across one cell of the grid texture: small, it repeats once a cell. */
const TILE_PX = 64
/** Unlit "pixels" across one cell, drawn as faint squares. */
const GHOSTS = 4

export interface Board {
  group: THREE.Group
  /** Lay the board out for `w` by `h` cells. */
  resize(w: number, h: number): void
  dispose(): void
}

function drawTile(ctx: CanvasRenderingContext2D) {
  const s = ctx.canvas.width
  ctx.fillStyle = BOARD_COLOURS.lcd
  ctx.fillRect(0, 0, s, s)
  // Faint unlit pixels, as on a monochrome screen.
  const step = s / GHOSTS
  ctx.fillStyle = BOARD_COLOURS.ghost
  for (let i = 0; i < GHOSTS; i++)
    for (let j = 0; j < GHOSTS; j++) ctx.fillRect(i * step + 2, j * step + 2, step - 4, step - 4)
  // A thin line round the cell; two neighbouring tiles make it two pixels wide.
  ctx.fillStyle = BOARD_COLOURS.grid
  ctx.fillRect(0, 0, s, 1)
  ctx.fillRect(0, s - 1, s, 1)
  ctx.fillRect(0, 0, 1, s)
  ctx.fillRect(s - 1, 0, 1, s)
}

export function createBoard(): Board {
  const group = new THREE.Group()
  const texture = canvasTexture(TILE_PX, drawTile)
  const screenMaterial = flatMaterial(0xffffff)
  screenMaterial.map = texture
  const slabMaterial = flatMaterial(BOARD_COLOURS.slab)
  const wallMaterial = flatMaterial(BOARD_COLOURS.wall)

  // Rebuilt for each size; every geometry here is the board's own.
  let parts: THREE.Mesh[] = []

  function clear() {
    for (const mesh of parts) {
      group.remove(mesh)
      mesh.geometry.dispose()
    }
    parts = []
  }

  function add(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    group.add(mesh)
    parts.push(mesh)
    return mesh
  }

  return {
    group,

    resize(w, h) {
      clear()
      const { thickness: t, height: wallH, slab } = FRAME
      texture.repeat.set(w, h)

      const screen = add(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), screenMaterial, 0, 0, 0)
      // The screen is inked by its grid; only the solid parts get outlines.
      screen.userData.noOutline = true

      add(new THREE.BoxGeometry(w + t * 2, slab, h + t * 2), slabMaterial, 0, -slab / 2 - 0.002, 0)
      const across = new THREE.BoxGeometry(w + t * 2, wallH, t)
      const along = new THREE.BoxGeometry(t, wallH, h)
      add(across, wallMaterial, 0, wallH / 2, -h / 2 - t / 2)
      add(across.clone(), wallMaterial, 0, wallH / 2, h / 2 + t / 2)
      add(along, wallMaterial, -w / 2 - t / 2, wallH / 2, 0)
      add(along.clone(), wallMaterial, w / 2 + t / 2, wallH / 2, 0)
      for (const mesh of parts) addOutlines(mesh)
    },

    dispose() {
      clear()
      texture.dispose()
      // The light bands inside these materials are shared with other games and stay.
      screenMaterial.dispose()
      slabMaterial.dispose()
      wallMaterial.dispose()
    },
  }
}
