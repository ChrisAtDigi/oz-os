import * as THREE from 'three'
import { litCells } from '../sim/light'
import type { GameEvent, GameState } from '../sim/types'
import { createBoard, FRAME } from './board'
import { createBugs } from './bug'
import { CAVE_COLOURS, createCave, glowTexture } from './cave'
import { createEffects } from './effects'
import { cameraFit, followFit } from './fit'
import { createFood } from './food'
import { easeToward, shadeCells } from './light'
import { drawingKey, shouldDraw, type Drawn } from './redraw'
import { createSnake } from './snake'

/**
 * The SnakeSnake scene. Classic: a pale monochrome-LCD board in a low dark
 * frame, a chunky dark snake, a pulsing dot and a bonus beetle, all
 * cel-shaded with ink edges, seen whole from above and tilted a little
 * towards the player. Wild: a dark cave lit only by the snake's glow, with
 * glow-bugs and a crack, followed by the camera. One cell is one unit; the
 * board or cave is centred on the origin.
 */
export interface Rig {
  /**
   * Fit the picture to the window's content area, in CSS pixels; `pad` keeps
   * room at the bottom for the on-screen arrow pad. A zero size is ignored.
   */
  resize(width: number, height: number, pad?: boolean): void
  /**
   * Draw the game as it stands. `events` are what happened since the last draw;
   * `alpha` is how far into the next tick the game is (0 to 1), for gliding in Wild.
   */
  render(state: GameState, events: GameEvent[], reduced: boolean, alpha?: number): void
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

/** Wild: the camera leans a little more, and shows about this many cells across the shorter side. */
const WILD_VIEW = { tilt: 25, cells: 13, follow: 7, top: 96 }
/** Wild's two lights: a dim violet fill from the cave and a warm key from above, so the blocks keep their facets. */
const WILD_LIGHTS = { sky: 0xffe2b0, ground: 0x2a2250, hemi: 1.1, sun: 0xffd9a0, sunPower: 1.6 }
/** The longest frame step the light easing and camera take, so a stall does not jump. */
const MAX_DT = 0.1
/** Below these, the light's easing (0 to 1 per cell) and the camera or glide (cells) count as settled. */
const SETTLED = { light: 0.004, cells: 0.002 }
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
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a9a40, 1.3)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xfffbe8, 2.2)
  sun.position.set(-4, 10, 6)
  scene.add(sun)

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400)

  // Every part owns its geometries and materials, so closing this game never touches another's.
  const board = createBoard()
  const snake = createSnake()
  const food = createFood()
  const effects = createEffects()
  const classicGroup = new THREE.Group()
  classicGroup.add(board.group, snake.group, food.group)

  // Wild's parts, shown only while a Wild game is drawn.
  const glow = glowTexture()
  const cave = createCave(glow)
  const wildSnake = createSnake({
    body: 0x8fd16a,
    head: 0x74bd55,
    eye: 0xfff6dc,
    pupil: 0x1f1a24,
    emissive: 0x1d2a12,
    glide: true,
    glow,
  })
  const bugs = createBugs(glow)
  const wildGroup = new THREE.Group()
  wildGroup.add(cave.group, wildSnake.group, bugs.group)
  wildGroup.visible = false
  scene.add(classicGroup, wildGroup, effects.group)
  let wildMode = false
  /** The cells lit now, recomputed only when the snake moves or its glow changes noticeably. */
  let lit: Uint8Array = new Uint8Array(0)
  let litKey = ''
  let frameAt = -Infinity
  const follow = new THREE.Vector3()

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
    if (boardW === 0 || wildMode) return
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

  /** Switch between the Classic board and the Wild cave: what shows, the lights, the backdrop. */
  function setMode(wild: boolean) {
    if (wild === wildMode) return
    wildMode = wild
    classicGroup.visible = !wild
    wildGroup.visible = wild
    if (wild) {
      renderer.setClearColor(CAVE_COLOURS.dark)
      hemi.color.setHex(WILD_LIGHTS.sky)
      hemi.groundColor.setHex(WILD_LIGHTS.ground)
      hemi.intensity = WILD_LIGHTS.hemi
      sun.color.setHex(WILD_LIGHTS.sun)
      sun.intensity = WILD_LIGHTS.sunPower
    } else {
      renderer.setClearColor(BACKDROP)
      hemi.color.setHex(0xffffff)
      hemi.groundColor.setHex(0x8a9a40)
      hemi.intensity = 1.3
      sun.color.setHex(0xfffbe8)
      sun.intensity = 2.2
      boardW = boardH = 0
    }
  }

  /** Wild: glide the snake, ease the light, pose the bugs and crack, and follow the head. */
  function drawWild(state: GameState, reduced: boolean, now: number, alpha: number, snap: boolean): boolean {
    const w = state.wild!
    const dt = snap ? 10 : Math.min(MAX_DT, Math.max(0, now - frameAt))
    frameAt = now
    const was = { x: wildSnake.head.x, y: wildSnake.head.y, fx: follow.x, fz: follow.z }
    wildSnake.update(state, now, reduced, now - gulpAt, alpha)
    const head = wildSnake.head

    const key = `${state.ticks}:${state.snake.length}:${Math.round(w.glow * 20)}:${w.crack.open ? 1 : 0}`
    if (key !== litKey) {
      lit = litCells(state)
      litKey = key
    }
    const shaded = shadeCells(cave.shade, lit, w.seen, boardW, head, w.glow, dt)
    cave.update(state, now, reduced)
    bugs.update(state, cave.shade, head, now, reduced)

    // The camera trails the head a touch, and lands on it at once in a new cave.
    const hx = head.x - (boardW - 1) / 2
    const hz = head.y - (boardH - 1) / 2
    if (snap) follow.set(hx, 0, hz)
    else {
      follow.x = easeToward(follow.x, hx, dt, WILD_VIEW.follow)
      follow.z = easeToward(follow.z, hz, dt, WILD_VIEW.follow)
    }
    const fit = followFit({
      head: [follow.x, 0, follow.z],
      viewW: view.width,
      viewH: view.height,
      margins: { top: WILD_VIEW.top, bottom: view.pad ? MARGIN.bottomPad : MARGIN.bottom, side: MARGIN.side },
      cells: WILD_VIEW.cells,
      tilt: WILD_VIEW.tilt,
      fov: FOV,
    })
    camera.aspect = view.width / view.height
    camera.position.set(...fit.position)
    camera.lookAt(...fit.target)
    camera.updateProjectionMatrix()

    // Still moving: the glide, the light's easing or the camera has further to go.
    const glided = Math.max(Math.abs(head.x - was.x), Math.abs(head.y - was.y))
    const panned = Math.max(Math.abs(follow.x - was.fx), Math.abs(follow.z - was.fz))
    return shaded > SETTLED.light || glided > SETTLED.cells || panned > SETTLED.cells
  }

  let lastAlpha = 1
  /** What the last picture showed, and whether the size changed since. */
  let shown: Drawn | null = null
  let resized = false

  /** Pose everything for `now` (cheap, on the CPU); returns whether anything is still gliding or easing. */
  function pose(state: GameState, reduced: boolean, now: number, alpha = lastAlpha, snap = false): boolean {
    let moving = false
    if (wildMode) moving = drawWild(state, reduced, now, alpha, snap)
    else {
      snake.update(state, now, reduced, now - gulpAt)
      food.update(state, now, reduced)
    }
    effects.update(now, state.over !== null)
    return moving
  }

  /** The drawing the picture shows at `now`. */
  const drawingOf = (now: number) => drawingKey(now, !wildMode && food.critterShown() ? 1 : 0)

  /** Hand the picture to the GPU: the expensive part, done only when something changed. */
  function present(state: GameState, reduced: boolean, now: number) {
    renderer.render(scene, camera)
    shown = { state, ticks: state.ticks, drawing: drawingOf(now), reduced }
    resized = false
  }

  function draw(state: GameState, reduced: boolean, now: number) {
    pose(state, reduced, now)
    present(state, reduced, now)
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
      resized = true
      fitCamera()
    },

    render(state, events, reduced, alpha) {
      const now = seconds()
      const fresh = last?.state !== state
      const wild = state.config.wild !== undefined
      setMode(wild)
      const { width, height } = state.config
      if (wild) {
        // A new game or a new cave: lay it out and snap the light and camera to it.
        if (fresh || width !== boardW || height !== boardH) {
          boardW = width
          boardH = height
          cave.build(state)
          wildSnake.resize(width, height)
          bugs.resize(width, height)
          litKey = ''
        }
      } else if (width !== boardW || height !== boardH) {
        boardW = width
        boardH = height
        board.resize(width, height)
        snake.resize(width, height)
        food.resize(width, height)
        fitCamera()
      }
      if (fresh) {
        effects.clear()
        gulpAt = -Infinity
      }
      last = { state, reduced }
      // Without an alpha (a redraw while paused or over), the snake stays where it was last drawn.
      if (alpha !== undefined) lastAlpha = alpha

      for (const event of events) {
        if (event.type === 'ate' || event.type === 'ateBonus' || event.type === 'bug') {
          gulpAt = now
          effects.spawn('gulp', centre(event.cell.x, event.cell.y, EFFECT_LIFT.gulp), now, reduced)
        } else if (event.type === 'died' || event.type === 'bumped') {
          // Most of the way from the head to where it tried to go: on the wall, or on the body it bit.
          const head = state.snake[0]
          const x = head.x + (event.cell.x - head.x) * BONK_REACH
          const y = head.y + (event.cell.y - head.y) * BONK_REACH
          effects.spawn('bonk', centre(x, y, EFFECT_LIFT.bonk), now, reduced)
        } else if (event.type === 'bit') {
          effects.spawn('snip', centre(event.cell.x, event.cell.y, EFFECT_LIFT.bonk), now, reduced)
        } else if (event.type === 'crackOpened') {
          effects.spawn('sparkle', centre(event.cell.x, event.cell.y, EFFECT_LIFT.gulp), now, reduced)
        }
      }

      const moving = pose(state, reduced, now, lastAlpha, wild && fresh)
      const next: Drawn = { state, ticks: state.ticks, drawing: drawingOf(now), reduced }
      if (shouldDraw(shown, next, { events: events.length, resized, moving, effects: effects.playing(now) }))
        present(state, reduced, now)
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
      cave.dispose()
      wildSnake.dispose()
      bugs.dispose()
      glow.dispose()
      // The light bands and ink inside the cel-shaded parts are shared with other games: they are not disposed here.
      renderer.dispose()
      // Hand the WebGL context back now; browsers allow only a handful at once.
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
