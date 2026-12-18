import * as THREE from 'three'
import type { GameEvent, GameState } from '../sim/types'
import { createBoard, FRAME } from './board'
import { createEffects } from './effects'
import { cameraFit } from './fit'
import { createFood } from './food'
import { createSnake } from './snake'

/**
 * The SnakeSnake scene, in the Classic look: a pale monochrome-LCD board in
 * a low dark frame, a chunky dark snake, a pulsing dot and a bonus beetle,
 * all cel-shaded with ink edges. One cell is one unit; the board is centred
 * on the origin, seen whole from above and tilted a little towards the player.
 */
export interface Rig {
  /**
   * Fit the picture to the window's content area, in CSS pixels; `pad` keeps
   * room at the bottom for the on-screen arrow pad. A zero size is ignored.
   */
  resize(width: number, height: number, pad?: boolean): void
  /** Draw the game as it stands. `events` are what happened since the last draw. */
  render(state: GameState, events: GameEvent[], reduced: boolean): void
  dispose(): void
}

/** Round the board, behind everything. Matches the shell's background. */
const BACKDROP = 0x9aa84a

/** Degrees the camera leans from straight overhead. */
const TILT = 20
const FOV = 35
/** Room kept clear for the HUD and the arrow pad, in CSS pixels. */
const MARGIN = { top: 58, bottom: 14, bottomPad: 142, side: 12 }
/** The tallest thing on the board (the snake's eyes), kept in view. */
const TOP = 0.85
/** Where effects float above the board. */
const EFFECT_LIFT = { gulp: 0.6, bonk: 0.9 }
/** How far from the head towards what it hit the bonk star sits, so it marks the spot without hiding the face. */
const BONK_REACH = 0.85
const MAX_PIXEL_RATIO = 2
/** If the game has drawn within this many seconds, it is driving the picture and the rig need not. */
const DRIVEN = 0.05

/**
 * Build the scene inside `host`. Throws if WebGL is unavailable; the caller
 * shows a message instead.
 */
export function createRig(host: HTMLElement): Rig {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
  renderer.setClearColor(BACKDROP)
  renderer.domElement.style.display = 'block'
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a40, 1.3))
  const sun = new THREE.DirectionalLight(0xfffbe8, 2.2)
  sun.position.set(-4, 10, 6)
  scene.add(sun)

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400)

  // Every part owns its geometries and materials, so closing this game never touches another's.
  const board = createBoard()
  const snake = createSnake()
  const food = createFood()
  const effects = createEffects()
  scene.add(board.group, snake.group, food.group, effects.group)

  let boardW = 0
  let boardH = 0
  let view = { width: 1, height: 1, pad: false }
  // Seconds since the rig was made (THREE.Clock is deprecated).
  const started = performance.now()
  const seconds = () => (performance.now() - started) / 1000
  const spot = new THREE.Vector3()

  /** The last game drawn, so a new game clears the old one's effects, and the rig can redraw it itself. */
  let last: { state: GameState; reduced: boolean } | null = null
  let drawnAt = -Infinity
  let gulpAt = -Infinity
  let settle = 0

  const centre = (x: number, y: number, lift: number) => spot.set(x - (boardW - 1) / 2, lift, y - (boardH - 1) / 2)

  function fitCamera() {
    if (boardW === 0) return
    const t = FRAME.thickness
    const fit = cameraFit({
      width: boardW + t * 2,
      depth: boardH + t * 2,
      bottom: -FRAME.slab,
      top: TOP,
      viewW: view.width,
      viewH: view.height,
      margins: { top: MARGIN.top, bottom: view.pad ? MARGIN.bottomPad : MARGIN.bottom, side: MARGIN.side },
      tilt: TILT,
      fov: FOV,
    })
    camera.aspect = view.width / view.height
    camera.position.set(...fit.position)
    camera.lookAt(...fit.target)
    camera.updateProjectionMatrix()
  }

  function draw(state: GameState, reduced: boolean, now: number) {
    snake.update(state, now, reduced, now - gulpAt)
    food.update(state, now, reduced)
    effects.update(now, state.over !== null)
    renderer.render(scene, camera)
  }

  /** Keeps a drawn effect playing after the game stops drawing (a crash ends the game loop at once). */
  function settleLoop() {
    settle = 0
    if (!last) return
    const now = seconds()
    if (!effects.playing(now)) {
      // One last picture, so a finished effect is not left on its middle drawing.
      if (now - drawnAt >= DRIVEN) draw(last.state, last.reduced, now)
      return
    }
    if (now - drawnAt >= DRIVEN) draw(last.state, last.reduced, now)
    settle = requestAnimationFrame(settleLoop)
  }

  return {
    resize(width, height, pad = false) {
      if (width <= 0 || height <= 0) return
      renderer.setSize(width, height)
      view = { width, height, pad }
      fitCamera()
    },

    render(state, events, reduced) {
      const now = seconds()
      const { width, height } = state.config
      if (width !== boardW || height !== boardH) {
        boardW = width
        boardH = height
        board.resize(width, height)
        snake.resize(width, height)
        food.resize(width, height)
        fitCamera()
      }
      if (last?.state !== state) {
        effects.clear()
        gulpAt = -Infinity
      }
      last = { state, reduced }

      for (const event of events) {
        if (event.type === 'ate' || event.type === 'ateBonus') {
          gulpAt = now
          effects.spawn('gulp', centre(event.cell.x, event.cell.y, EFFECT_LIFT.gulp), now, reduced)
        } else if (event.type === 'died') {
          // Most of the way from the head to where it tried to go: on the wall, or on the body it bit.
          const head = state.snake[0]
          const x = head.x + (event.cell.x - head.x) * BONK_REACH
          const y = head.y + (event.cell.y - head.y) * BONK_REACH
          effects.spawn('bonk', centre(x, y, EFFECT_LIFT.bonk), now, reduced)
        }
      }

      draw(state, reduced, now)
      drawnAt = now
      if (!settle && effects.playing(now)) settle = requestAnimationFrame(settleLoop)
    },

    dispose() {
      if (settle) cancelAnimationFrame(settle)
      settle = 0
      last = null
      board.dispose()
      snake.dispose()
      food.dispose()
      effects.dispose()
      // The light bands and ink inside the cel-shaded parts are shared with other games: they are not disposed here.
      renderer.dispose()
      // Hand the WebGL context back now; browsers allow only a handful at once.
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
