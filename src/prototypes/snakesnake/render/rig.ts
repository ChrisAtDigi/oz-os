import * as THREE from 'three'
import { flatMaterial } from '../../appliance-defiance/render/parts'
import type { GameEvent, GameState } from '../sim/types'

/**
 * The SnakeSnake scene. For now plain cel-shaded blocks on a board (the full
 * Classic look comes later): one cell is one unit, the board centred on the
 * origin, seen from above and tilted a little towards the player.
 */
export interface Rig {
  /** Fit the picture to the window's content area, in CSS pixels. A zero size is ignored. */
  resize(width: number, height: number): void
  /** Draw the game as it stands. `events` are what happened since the last draw. */
  render(state: GameState, events: GameEvent[], reduced: boolean): void
  dispose(): void
}

const COLOURS = {
  backdrop: 0x9aa84a,
  board: 0xc8d65a,
  border: 0x7d8a32,
  ink: 0x24301a,
  head: 0x1a2312,
}

/** Degrees the camera leans from straight overhead. */
const TILT = 20
const FOV = 40
/** Room kept round the board, in cells, for the HUD and the arrow pad. */
const MARGIN = { side: 1, top: 2, bottom: 2 }
const MAX_PIXEL_RATIO = 2

/**
 * Build the scene inside `host`. Throws if WebGL is unavailable; the caller
 * shows a message instead.
 */
export function createRig(host: HTMLElement): Rig {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
  renderer.setClearColor(COLOURS.backdrop)
  renderer.domElement.style.display = 'block'
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a40, 1.2))
  const sun = new THREE.DirectionalLight(0xfffbe8, 2.4)
  sun.position.set(-4, 10, 6)
  scene.add(sun)

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400)

  // Geometries are this rig's own, so closing it never touches another game's.
  const geometries: THREE.BufferGeometry[] = []
  const own = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g)
  const cube = own(new THREE.BoxGeometry(0.86, 0.6, 0.86))
  const small = own(new THREE.BoxGeometry(0.5, 0.5, 0.5))
  const unit = own(new THREE.BoxGeometry(1, 1, 1))

  const boardMaterial = flatMaterial(COLOURS.board)
  const borderMaterial = flatMaterial(COLOURS.border)
  const inkMaterial = flatMaterial(COLOURS.ink)
  const headMaterial = flatMaterial(COLOURS.head)
  const materials = [boardMaterial, borderMaterial, inkMaterial, headMaterial]

  const board = new THREE.Group()
  scene.add(board)
  const boardTop = new THREE.Mesh(unit, boardMaterial)
  board.add(boardTop)
  const borders = [0, 1, 2, 3].map(() => {
    const mesh = new THREE.Mesh(unit, borderMaterial)
    board.add(mesh)
    return mesh
  })

  let body: THREE.InstancedMesh | null = null
  const head = new THREE.Mesh(cube, headMaterial)
  head.scale.y = 1.15
  scene.add(head)
  const food = new THREE.Mesh(small, inkMaterial)
  scene.add(food)
  const bonus = new THREE.Mesh(cube, inkMaterial)
  bonus.scale.set(0.9, 0.7, 0.9)
  scene.add(bonus)

  let boardW = 0
  let boardH = 0
  let view = { width: 1, height: 1 }
  const matrix = new THREE.Matrix4()
  const clock = new THREE.Clock()

  const at = (x: number, y: number, target: THREE.Vector3, lift: number) =>
    target.set(x - (boardW - 1) / 2, lift, y - (boardH - 1) / 2)

  /** Lay the board out for a new size, and make room for a snake that fills it. */
  function buildBoard(w: number, h: number) {
    boardW = w
    boardH = h
    boardTop.scale.set(w, 0.2, h)
    boardTop.position.set(0, -0.1, 0)
    const t = 0.5
    const wallH = 0.5
    const [north, south, west, east] = borders
    north.scale.set(w + t * 2, wallH, t)
    north.position.set(0, wallH / 2 - 0.2, -h / 2 - t / 2)
    south.scale.copy(north.scale)
    south.position.set(0, wallH / 2 - 0.2, h / 2 + t / 2)
    west.scale.set(t, wallH, h)
    west.position.set(-w / 2 - t / 2, wallH / 2 - 0.2, 0)
    east.scale.copy(west.scale)
    east.position.set(w / 2 + t / 2, wallH / 2 - 0.2, 0)

    if (body) {
      scene.remove(body)
      body.dispose()
    }
    body = new THREE.InstancedMesh(cube, inkMaterial, w * h)
    body.count = 0
    scene.add(body)
    fitCamera()
  }

  /** Back the camera off until the whole board, with its margins, fits the window. */
  function fitCamera() {
    if (boardW === 0) return
    const aspect = view.width / view.height
    const tilt = THREE.MathUtils.degToRad(TILT)
    const halfV = Math.tan(THREE.MathUtils.degToRad(FOV) / 2)
    const halfH = halfV * aspect
    const needW = boardW / 2 + 0.5 + MARGIN.side
    // The board's depth seen at a slant looks a little shorter.
    const needD = (boardH / 2 + 0.5) * Math.cos(tilt) + (MARGIN.top + MARGIN.bottom) / 2
    const distance = Math.max(needW / halfH, needD / halfV) + 1
    camera.aspect = aspect
    camera.position.set(0, distance * Math.cos(tilt), distance * Math.sin(tilt))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }

  const spot = new THREE.Vector3()

  return {
    resize(width, height) {
      if (width <= 0 || height <= 0) return
      renderer.setSize(width, height)
      view = { width, height }
      fitCamera()
    },

    render(state, _events, reduced) {
      const { width, height } = state.config
      if (width !== boardW || height !== boardH) buildBoard(width, height)

      const [first, ...rest] = state.snake
      at(first.x, first.y, head.position, 0.35)
      if (body) {
        body.count = rest.length
        for (let i = 0; i < rest.length; i++) {
          at(rest[i].x, rest[i].y, spot, 0.3)
          matrix.makeTranslation(spot.x, spot.y, spot.z)
          body.setMatrixAt(i, matrix)
        }
        body.instanceMatrix.needsUpdate = true
      }

      food.visible = state.food !== null
      if (state.food) at(state.food.x, state.food.y, food.position, 0.25)

      bonus.visible = state.bonus !== null
      if (state.bonus) {
        at(state.bonus.cell.x, state.bonus.cell.y, bonus.position, 0.25)
        // A plain blink in its last few ticks, at most about twice a second.
        if (state.bonus.left <= 8) bonus.visible = reduced ? true : Math.floor(clock.getElapsedTime() * 4) % 2 === 0
      }

      renderer.render(scene, camera)
    },

    dispose() {
      body?.dispose()
      for (const g of geometries) g.dispose()
      // The light-band texture inside these materials is shared with other games: it is not disposed here.
      for (const m of materials) m.dispose()
      renderer.dispose()
      // Hand the WebGL context back now; browsers allow only a handful at once.
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
