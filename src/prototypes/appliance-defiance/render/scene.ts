import * as THREE from 'three'
import { CONFIG } from '../config'
import { crateHitScale } from '../sim/damage'
import { buddyLane } from '../sim/game'
import { hasAbility } from '../sim/upgrades'
import { enemySpeed, hitLane, isAngry, SIDESTEP_WIND, sidestepProgress } from '../sim/enemies'
import { shotSpeed as shotSpeedOf } from '../sim/player'
import { stageSpec } from '../sim/stages'
import type { Enemy, EnemyKind, GameEvent, GameState, ProjectileKind, ThemeId, UpgradeKind, WeaponKind } from '../sim/types'
import { buildBlender, buildFridge, buildKettle, buildMicrowave, buildVacuum } from './appliances'
import { buildSarge, buildToaster, SARGE_STRIDE_RATE, type Character } from './characters'
import { bubbleTexture, createEffects, laneStripTexture, trailTexture } from './effects'
import { blinkOn, footfalls, hurtLook, onTwos, strideClock } from './timing'
import { buildCrate, crateColour, disposeCrateLabels, type CrateView } from './crate'
import { laneX, playerX } from './layout'
import {
  buildHole,
  disposeHole,
  disposeHoleMaterials,
  disposeThemes,
  SCENERY_PERIOD,
  scrollingSurface,
  SURFACE_METRES,
  THEMES,
  type Theme,
} from './themes'
import type { SurfaceId } from './surfaces'
import {
  addOutlines,
  blobShadow,
  boxGeometry,
  disposeAll,
  disposeShared,
  flatMaterial,
  lumpGeometry,
  prismGeometry,
} from './parts'

export { laneX, playerX } from './layout'

export interface Rig {
  /** Fit the picture to the window's content area, in CSS pixels. A zero size is ignored. */
  resize(width: number, height: number): void
  /**
   * Draw the game as it stands. `events` are what happened since the last
   * draw; `alpha` is how far (0 to 1) we are into the next step, so movement
   * is smooth between steps. With `reduced` on there is no shake and no burst.
   */
  render(state: GameState, events: GameEvent[], alpha: number, reduced: boolean): void
  dispose(): void
}

const COLOURS = {
  dart: 0xff7a1a,
  dartCup: 0xe23d3d,
  band: 0xe2557a,
  water: 0x9fe3ff,
  waterCore: 0xe6f8ff,
  bomb: 0x2b2a30,
  fuse: 0xc9a26b,
  spark: 0xffd23f,
  bubble: 0xc9b8ff,
  debris: [0xd3dae3, 0xe6ae63, 0x8d97a6],
}

/** Lane dashes repeat every this many metres. */
const DASH_PERIOD = 3.2
/** How far up the road scenery is laid, and how far behind the camera's near edge. */
const SCENERY_FAR = 80
const SCENERY_NEAR = 16

const ROAD_WIDTH = CONFIG.lanes * CONFIG.laneWidth
/** Height darts fly at: roughly the end of Sarge's blaster. */
const DART_HEIGHT = 0.78
/** A bomb hops up the road: this high at the top of each hop, this many metres from one bounce to the next. */
const BOMB_HOP = { height: 1.1, length: 6 }
const WEAPON_KINDS: WeaponKind[] = ['dart', 'spread', 'water', 'bomb']

interface Debris {
  mesh: THREE.Mesh
  velocity: THREE.Vector3
  spin: THREE.Vector3
  age: number
}
const DEBRIS_LIFE = 0.6
/** An enemy within this distance of a crate in its lane is in the air over it. */
const HOP_REACH = 1.5
const HOP_HEIGHT = 1.35

/** A model for each kind of appliance. Kinds not yet drawn stand in as toasters. */
const BUILDERS: Partial<Record<EnemyKind, () => Character>> = {
  toaster: buildToaster,
  kettle: buildKettle,
  vacuum: buildVacuum,
  microwave: buildMicrowave,
  fridge: buildFridge,
  blender: buildBlender,
}

/** Height each kind of projectile travels at: popcorn at head height, ice along the ground. */
const PROJECTILE_Y: Record<ProjectileKind, number> = { popcorn: 1.5, ice: 0.3, spray: 0.6 }
const POPCORN = [0xfff3d6, 0xffe08a]
const ICE = { cube: 0xbfeaff, glint: 0xffffff }
/** Metres of road one repeat of a lane strip (smoothie, warning) covers. */
const STRIP_REPEAT = 2
/** The warning on the road at Sarge's line, in the lane a shooter is about to fire down. */
const WARNING = { fill: 0xffd23f, alt: 0xff5a3c, ink: 0x1f1a24 }

/** A chevron pointing down the road at Sarge, as a flat shape: `grow` makes the ink one behind it. */
function chevronGeometry(grow: number): THREE.ShapeGeometry {
  const w = 0.62 + grow
  const h = 0.36 + grow * 0.6
  const t = 0.3 + grow * 1.4
  const shape = new THREE.Shape()
  shape.moveTo(-w, h)
  shape.lineTo(0, -h)
  shape.lineTo(w, h)
  shape.lineTo(w, h + t)
  shape.lineTo(0, -h + t)
  shape.lineTo(-w, h + t)
  shape.closePath()
  return new THREE.ShapeGeometry(shape)
}

/** How lit a shooter's tell is: on while it warns, dimming after the shot. Flickers on twos unless motion is reduced. */
function shooterMood(enemy: Enemy, now: number, reduced: boolean): number {
  if (enemy.state === 'tell') return reduced ? 1 : Math.floor(now * CONFIG.style.animationFps) % 3 === 0 ? 0.7 : 1
  if (enemy.state === 'fire') return 0.15
  if (enemy.state === 'sidestep') return 0.05
  return 0
}

/** Seconds the sky, ground and road take to change colour into a new stage's theme. */
const THEME_BLEND = 3
/** The colours of a theme that are blended rather than rebuilt. */
type Palette = Pick<Theme, 'sky' | 'fog' | 'ground' | 'path' | 'line' | 'kerb' | 'road' | 'field'>
const PALETTE_KEYS = ['sky', 'fog', 'ground', 'path', 'line', 'kerb'] as const

const SARGE_SCALE = 1.3
/** Seconds of the squash on landing, and of the drop into a hole and back out. */
const LAND_TIME = 0.2
const FALL_TIME = 0.6

const BLAST_RING = { colour: 0xff5a3c, ink: 0x1f1a24 }
/** Seconds between steam puffs from an angry kettle's spout. */
const STEAM_EVERY = 0.25

interface EnemyView {
  character: Character
  holder: THREE.Group
  /** The danger zone of a kettle's blast, drawn on the road once it is low. */
  ring: THREE.Group | null
  /** Game time of the next steam puff. */
  nextSteam: number
}

/**
 * The reach of a kettle's blast as a flat ring on the road: a red band with an
 * ink edge over a faint fill, exactly the blast radius so it never promises less
 * than the blast does.
 */
function blastRingGeometries(): THREE.BufferGeometry[] {
  const radius = CONFIG.blast.radius
  return [
    new THREE.CircleGeometry(radius, 36),
    new THREE.RingGeometry(radius - 0.16, radius, 36),
    new THREE.RingGeometry(radius, radius + 0.06, 36),
  ]
}

function buildBlastRing([fill, band, edge]: THREE.BufferGeometry[]): THREE.Group {
  const ring = new THREE.Group()
  const flat = (geometry: THREE.BufferGeometry, colour: number, opacity: number, y: number) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false }))
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = y
    mesh.renderOrder = 1
    ring.add(mesh)
    return mesh
  }
  flat(fill, BLAST_RING.colour, 0.12, 0.03)
  flat(band, BLAST_RING.colour, 0.75, 0.035)
  flat(edge, BLAST_RING.ink, 0.85, 0.035)
  return ring
}

/**
 * Build the scene inside `host`. Throws if WebGL is unavailable; the caller
 * shows a message instead.
 */
export function createRig(host: HTMLElement): Rig {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.maxPixelRatio))
  const firstTheme = THEMES.garden
  renderer.setClearColor(firstTheme.sky)
  renderer.domElement.style.display = 'block'
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const fog = new THREE.Fog(firstTheme.fog, CONFIG.roadLength * 0.9, CONFIG.roadLength * 1.9)
  scene.fog = fog

  const cam = CONFIG.camera
  const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.5, 200)
  const cameraHome = new THREE.Vector3(0, cam.height, cam.back)
  const lookAt = new THREE.Vector3(0, 0, -cam.lookAhead)
  camera.position.copy(cameraHome)
  camera.lookAt(lookAt)
  /** Distance from the camera to Sarge's line, measured along the view direction. */
  const depthToLine = cameraHome.clone().negate().dot(lookAt.clone().sub(cameraHome).normalize())

  scene.add(new THREE.HemisphereLight(0xffffff, 0x7fae6a, 1.1))
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.8)
  sun.position.set(-5, 10, 6)
  scene.add(sun)

  // Ground, path and kerbs. These do not move; the dashes and scenery slide over them, and the
  // hand-drawn surfaces painted on the ground and path scroll with the road.
  const groundMaterial = flatMaterial(firstTheme.ground)
  const pathMaterial = flatMaterial(firstTheme.path)
  const ROAD_LENGTH = 240
  const PATH_WIDTH = ROAD_WIDTH + 0.4
  const kerbMaterial = flatMaterial(firstTheme.kerb)
  const ground = new THREE.Mesh(boxGeometry(ROAD_LENGTH, 0.2, ROAD_LENGTH), groundMaterial)
  ground.position.y = -0.12
  scene.add(ground)
  const path = new THREE.Mesh(boxGeometry(PATH_WIDTH, 0.2, ROAD_LENGTH), pathMaterial)
  path.position.y = -0.1
  scene.add(path)
  for (const side of [-1, 1]) {
    const kerb = new THREE.Mesh(boxGeometry(0.3, 0.3, 240), kerbMaterial)
    kerb.position.set(side * (ROAD_WIDTH / 2 + 0.35), 0, 0)
    scene.add(kerb)
  }

  // Lane dashes, in a group that slides towards the camera and wraps.
  const dashes = new THREE.Group()
  const dashMaterial = flatMaterial(firstTheme.line)
  for (let z = -SCENERY_NEAR; z < SCENERY_FAR; z += DASH_PERIOD) {
    for (let line = 1; line < CONFIG.lanes; line++) {
      const dash = new THREE.Mesh(boxGeometry(0.14, 0.04, 1.5), dashMaterial)
      dash.position.set(laneX(line) - CONFIG.laneWidth / 2, 0.01, -z)
      dashes.add(dash)
    }
  }
  scene.add(dashes)

  // The scenery: a strip of stretches, dropped once behind the camera and built at the far
  // end as they come into view. Stretch k starts k periods along the road from where the run
  // began. When the theme changes, a front sweeps from the horizon to the camera over
  // THEME_BLEND seconds, rebuilding every stretch it passes in the new theme.
  const stretches = new Map<number, { group: THREE.Group; theme: ThemeId }>()
  let theme: ThemeId = 'garden'
  let sweepStart = -Infinity
  const clearStretches = () => {
    for (const stretch of stretches.values()) scene.remove(stretch.group)
    stretches.clear()
  }
  const buildStretch = (k: number) => {
    const group = new THREE.Group()
    THEMES[theme].build(group, 0)
    // Scenery shares its materials, geometry and ink, so a dropped stretch needs nothing freed.
    addOutlines(group, 0.03)
    scene.add(group)
    stretches.set(k, { group, theme })
  }
  const layScenery = (travelled: number, now: number) => {
    const first = Math.floor((travelled - SCENERY_NEAR) / SCENERY_PERIOD)
    const last = Math.floor((travelled + SCENERY_FAR) / SCENERY_PERIOD)
    /** How far ahead of Sarge the sweep has reached; stretches beyond it show the new theme. */
    const front = SCENERY_FAR - ((now - sweepStart) / THEME_BLEND) * (SCENERY_FAR + SCENERY_NEAR + SCENERY_PERIOD)
    for (const [k, stretch] of stretches) {
      const ahead = k * SCENERY_PERIOD - travelled
      if (k >= first && (stretch.theme === theme || ahead < front)) continue
      scene.remove(stretch.group)
      stretches.delete(k)
    }
    for (let k = first; k <= last; k++) {
      if (!stretches.has(k)) buildStretch(k)
      stretches.get(k)!.group.position.z = travelled - k * SCENERY_PERIOD
    }
  }

  // Sky, fog, ground and road colours blend from one theme's to the next.
  const paletteOf = (id: ThemeId): Palette => {
    const t = THEMES[id]
    return { sky: t.sky, fog: t.fog, ground: t.ground, path: t.path, line: t.line, kerb: t.kerb, road: t.road, field: t.field }
  }
  /**
   * Paint `material` with a surface, repeated to its real size in metres across `width` by
   * `length`, and slid along by the road run so it never slips against the scenery.
   */
  const lay = (material: THREE.MeshToonMaterial, use: 'road' | 'field', id: SurfaceId, width: number, travelled: number) => {
    const map = scrollingSurface(use, id)
    // The ground beside the road is seen across a wide sweep, so it is drawn at twice the size to hide the repeat.
    const metres = SURFACE_METRES[id] * (use === 'field' ? 2 : 1)
    if (material.map !== map) {
      map.repeat.set(width / metres, ROAD_LENGTH / metres)
      material.map = map
      material.needsUpdate = true
    }
    map.offset.y = (travelled / metres) % 1
  }
  let blendFrom = paletteOf('garden')
  let blendTo = blendFrom
  let blendStart = -Infinity
  const blended = new THREE.Color()
  const other = new THREE.Color()
  const paint = (now: number, travelled: number) => {
    const t = Math.min(1, Math.max(0, (now - blendStart) / THEME_BLEND))
    // The surfaces cannot blend, so they change over halfway through the colours'.
    const surfaces = t < 0.5 ? blendFrom : blendTo
    lay(pathMaterial, 'road', surfaces.road, PATH_WIDTH, travelled)
    lay(groundMaterial, 'field', surfaces.field, ROAD_LENGTH, travelled)
    const colour = (key: (typeof PALETTE_KEYS)[number]) =>
      blended.setHex(blendFrom[key]).lerp(other.setHex(blendTo[key]), t)
    renderer.setClearColor(colour('sky'))
    fog.color.copy(colour('fog'))
    groundMaterial.color.copy(colour('ground'))
    pathMaterial.color.copy(colour('path'))
    kerbMaterial.color.copy(colour('kerb'))
    dashMaterial.color.copy(colour('line'))
  }

  // Sarge faces up the road, away from the camera.
  const sarge = buildSarge()
  const sargeHolder = new THREE.Group()
  sarge.root.rotation.y = Math.PI
  sarge.root.scale.setScalar(SARGE_SCALE)
  const sargeShadow = blobShadow(0.72)
  sargeHolder.add(sarge.root, sargeShadow)
  scene.add(sargeHolder)

  // The buddy: a smaller Sarge with no moustache, beside him for a while.
  const buddy = buildSarge({ moustache: false })
  const buddyHolder = new THREE.Group()
  buddy.root.rotation.y = Math.PI
  buddyHolder.add(buddy.root, blobShadow(0.55))
  buddyHolder.position.z = 0.5
  buddyHolder.visible = false
  scene.add(buddyHolder)

  const holes = new Map<number, THREE.Group>()
  const enemies = new Map<number, EnemyView>()
  const crates = new Map<number, CrateView>()

  // Shots are pooled per weapon: made as needed, hidden when spare. Each weapon has its own look.
  const dartMaterial = flatMaterial(COLOURS.dart)
  const cupMaterial = flatMaterial(COLOURS.dartCup)
  const bandMaterial = flatMaterial(COLOURS.band)
  const waterMaterial = flatMaterial(COLOURS.water)
  const waterCoreMaterial = flatMaterial(COLOURS.waterCore)
  const bombMaterial = flatMaterial(COLOURS.bomb)
  const fuseMaterial = flatMaterial(COLOURS.fuse)
  const sparkMaterial = flatMaterial(COLOURS.spark)
  const bandGeometry = new THREE.TorusGeometry(0.2, 0.05, 4, 10)
  const bombGeometry = new THREE.IcosahedronGeometry(0.26, 1)
  const makeShot: Record<WeaponKind, () => THREE.Group> = {
    // A suction-cup dart.
    dart: () => {
      const dart = new THREE.Group()
      const shaft = new THREE.Mesh(prismGeometry(0.05, 0.05, 0.55, 5), dartMaterial)
      shaft.rotation.x = Math.PI / 2
      const cup = new THREE.Mesh(prismGeometry(0.16, 0.07, 0.14, 6), cupMaterial)
      cup.rotation.x = Math.PI / 2
      cup.position.z = -0.32
      dart.add(shaft, cup)
      return dart
    },
    // A rubber band: a thin loop facing back down the road, spinning as it goes.
    spread: () => {
      const band = new THREE.Group()
      const loop = new THREE.Mesh(bandGeometry, bandMaterial)
      loop.scale.set(1, 0.6, 1)
      band.add(loop)
      return band
    },
    // A slug of water: a long pale-blue drop with a brighter core, one segment of the stream.
    water: () => {
      const drop = new THREE.Group()
      const body = new THREE.Mesh(prismGeometry(0.11, 0.11, 1.1, 6), waterMaterial)
      body.rotation.x = Math.PI / 2
      const core = new THREE.Mesh(prismGeometry(0.05, 0.05, 0.7, 5), waterCoreMaterial)
      core.rotation.x = Math.PI / 2
      core.position.set(-0.03, 0.06, 0.1)
      drop.add(body, core)
      return drop
    },
    // A round black bomb with a fuse and a spark on the end.
    bomb: () => {
      const bomb = new THREE.Group()
      bomb.add(new THREE.Mesh(bombGeometry, bombMaterial))
      const fuse = new THREE.Mesh(prismGeometry(0.035, 0.035, 0.22, 5), fuseMaterial)
      fuse.position.set(0.06, 0.3, 0)
      fuse.rotation.z = -0.4
      const spark = new THREE.Mesh(boxGeometry(0.1, 0.1, 0.1), sparkMaterial)
      spark.position.set(0.11, 0.42, 0)
      spark.name = 'spark'
      bomb.add(fuse, spark)
      return bomb
    },
  }
  const shotPools = Object.fromEntries(WEAPON_KINDS.map((w) => [w, [] as THREE.Group[]])) as Record<WeaponKind, THREE.Group[]>
  const takeShot = (weapon: WeaponKind, index: number) => {
    const pool = shotPools[weapon]
    while (pool.length <= index) {
      const shot = makeShot[weapon]()
      addOutlines(shot, 0.025)
      scene.add(shot)
      pool.push(shot)
    }
    return pool[index]
  }

  // The shield bubble: a faint faceted globe round Sarge, ringed in ink by a card that always faces the camera.
  const bubble = new THREE.Group()
  const bubbleGlobe = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.05, 1),
    new THREE.MeshToonMaterial({ color: COLOURS.bubble, transparent: true, opacity: 0.28, depthWrite: false })
  )
  const bubbleRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }))
  bubbleRing.scale.setScalar(2.2)
  bubble.add(bubbleGlobe, bubbleRing)
  bubble.position.y = 0.95
  bubble.visible = false
  sargeHolder.add(bubble)

  const debrisMaterials = COLOURS.debris.map(flatMaterial)
  /** Splinters for an opened crate, in its own colour. Made once per kind. */
  const crateDebrisByKind = new Map<UpgradeKind, THREE.Material[]>()
  const crateDebris = (kind: UpgradeKind) => {
    let materials = crateDebrisByKind.get(kind)
    if (!materials) {
      materials = [flatMaterial(crateColour(kind)), debrisMaterials[1]]
      crateDebrisByKind.set(kind, materials)
    }
    return materials
  }
  const debris: Debris[] = []
  const effects = createEffects(scene)
  const steamAt = new THREE.Vector3()
  const ringGeometries = blastRingGeometries()

  // Projectiles: popcorn is a tumbling cluster of puffed kernels with drawn speed streaks behind it.
  const popcornMaterials = POPCORN.map((colour) => {
    const material = flatMaterial(colour)
    material.userData.shared = true
    return material
  })
  const trailGeometry = new THREE.PlaneGeometry(0.55, 2.2)
  const trailMaterial = new THREE.MeshBasicMaterial({ map: trailTexture(), transparent: true, depthWrite: false })
  trailMaterial.userData.shared = true
  const shots = new Map<number, { root: THREE.Group; cluster: THREE.Group; z: number }>()
  // Ice: a faceted pale-blue cube that slides along the ground with a glint on it.
  const iceMaterial = flatMaterial(ICE.cube)
  iceMaterial.userData.shared = true
  const glintMaterial = flatMaterial(ICE.glint)
  glintMaterial.userData.shared = true
  const iceGeometry = new THREE.IcosahedronGeometry(0.32, 0)
  const makeIce = () => {
    const root = new THREE.Group()
    const cluster = new THREE.Group()
    const cube = new THREE.Mesh(iceGeometry, iceMaterial)
    cube.scale.set(1, 0.8, 1)
    const glint = new THREE.Mesh(boxGeometry(0.1, 0.1, 0.1), glintMaterial)
    glint.position.set(-0.1, 0.16, 0.12)
    cluster.add(cube, glint)
    addOutlines(cluster, 0.03)
    const trail = new THREE.Mesh(trailGeometry, trailMaterial)
    trail.rotation.x = -Math.PI / 2
    trail.position.set(0, -0.2, -1.25)
    trail.renderOrder = 1
    root.add(cluster, trail)
    return { root, cluster }
  }

  // The blender's spray, and the stripe that warns of it: flat strips down a lane from the blender to the line.
  const stripMaterial = (kind: 'smoothie' | 'warning') => {
    const material = new THREE.MeshBasicMaterial({ map: laneStripTexture(kind), transparent: true, depthWrite: false })
    material.userData.shared = true
    return material
  }
  const smoothieMaterial = stripMaterial('smoothie')
  const stripeMaterial = stripMaterial('warning')
  /** A strip `length` metres long lying on the road, its near end at z = 0. Its geometry is its own. */
  const makeStrip = (material: THREE.MeshBasicMaterial, length: number, width: number, y: number) => {
    const geometry = new THREE.PlaneGeometry(width, length)
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (length / STRIP_REPEAT))
    const mesh = new THREE.Mesh(geometry, material)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(0, y, -length / 2)
    mesh.renderOrder = 1
    return mesh
  }
  const freeStrip = (mesh: THREE.Mesh) => {
    scene.remove(mesh)
    mesh.geometry.dispose()
  }
  const sprays = new Map<number, THREE.Mesh>()
  const stripes = new Map<number, THREE.Mesh>()
  const makePopcorn = () => {
    const root = new THREE.Group()
    const cluster = new THREE.Group()
    const kernels: [number, number, number, number][] = [
      [0, 0, 0, 0.17],
      [0.15, 0.08, 0.04, 0.12],
      [-0.13, 0.06, -0.05, 0.13],
      [0.02, -0.12, 0.1, 0.11],
      [-0.04, 0.14, 0.12, 0.1],
    ]
    kernels.forEach(([x, y, z, r], i) => {
      const kernel = new THREE.Mesh(lumpGeometry(r), popcornMaterials[i % 2])
      kernel.position.set(x, y, z)
      cluster.add(kernel)
    })
    addOutlines(cluster, 0.025)
    const trail = new THREE.Mesh(trailGeometry, trailMaterial)
    trail.rotation.x = -Math.PI / 2
    trail.position.set(0, -0.05, -1.25)
    trail.renderOrder = 1
    root.add(cluster, trail)
    return { root, cluster }
  }

  // Warning chevrons, one pair for each shooter showing its tell.
  const chevronFill = chevronGeometry(0)
  const chevronInk = chevronGeometry(0.08)
  const flat = (colour: number) => {
    const material = new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false })
    material.userData.shared = true
    return material
  }
  const warningFill = flat(WARNING.fill)
  const warningInk = flat(WARNING.ink)
  const warnings = new Map<number, THREE.Group>()
  const makeWarning = () => {
    const group = new THREE.Group()
    for (const z of [0, -0.85]) {
      for (const [geometry, material, y] of [
        [chevronInk, warningInk, 0.04],
        [chevronFill, warningFill, 0.05],
      ] as const) {
        const mesh = new THREE.Mesh(geometry, material)
        mesh.rotation.x = -Math.PI / 2
        mesh.position.set(0, y, z)
        mesh.renderOrder = 2
        group.add(mesh)
      }
    }
    scene.add(group)
    return group
  }

  /** Game time at the last draw, to work out how much time the effects should advance. */
  let lastTime = 0
  let shake = 0
  let squash = 0
  let kick = 0
  let buddyKick = 0
  /** Sarge's pose time at the last draw, and his slide, to spot footfalls and lane changes. */
  let lastPose = 0
  let lastSlide = 1
  /** Seconds since Sarge last landed and last fell in, counting up. */
  let sinceLand = Infinity
  let sinceFall = Infinity
  /** His pose as he left the ground, held through the jump. */
  let airPose = 0

  const clearDebris = () => {
    for (const piece of debris) scene.remove(piece.mesh)
    debris.length = 0
  }

  const burst = (x: number, z: number, materials: THREE.Material[] = debrisMaterials) => {
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(boxGeometry(0.24, 0.24, 0.24), materials[i % materials.length])
      mesh.position.set(x, 0.7, z)
      scene.add(mesh)
      const angle = (i / 8) * Math.PI * 2 + x + z
      debris.push({
        mesh,
        velocity: new THREE.Vector3(Math.cos(angle) * 3.2, 4.5 + (i % 3) * 1.4, Math.sin(angle) * 3.2 + 2),
        spin: new THREE.Vector3(6 + i, 4 + i * 2, 5),
        age: 0,
      })
    }
  }

  return {
    resize(width, height) {
      if (width <= 0 || height <= 0) return
      renderer.setSize(width, height)
      const aspect = width / height
      // Keep the whole width of the path (and a little garden) in view however narrow the window is.
      const neededTan = (ROAD_WIDTH / 2 + 1.4) / depthToLine
      const fitted = THREE.MathUtils.radToDeg(2 * Math.atan(neededTan / aspect))
      camera.fov = Math.min(110, Math.max(cam.fov, fitted))
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    },

    render(state, events, alpha, reduced) {
      const now = state.time + alpha * CONFIG.step
      // Time runs backwards only when a new game has started: drop leftovers from the old one.
      // (A resume can step back by a fraction of a step; that is not a new game.)
      if (now < lastTime - 0.5) {
        clearDebris()
        // A new run starts in its first theme at once, with no blend.
        clearStretches()
        theme = stageSpec(state.stage).theme
        blendFrom = blendTo = paletteOf(theme)
        blendStart = -Infinity
        sweepStart = -Infinity
        effects.clear()
        lastPose = 0
        shake = squash = kick = buddyKick = 0
        sinceLand = sinceFall = Infinity
      }
      const dt = Math.max(0, Math.min(0.1, now - lastTime))
      lastTime = now
      // How far the road has run: the scenery rides it, and Sarge's stride keeps time with it.
      const travelled = state.road + state.scroll * CONFIG.step * alpha

      for (const event of events) {
        if (event.type === 'dartFired') {
          if (event.by === 'sarge') kick = 1
          else buddyKick = 1
        } else if (event.type === 'crateOpened') {
          if (!reduced) burst(laneX(event.lane), -event.z, crateDebris(event.upgrade))
        }
        if (event.type === 'jumped') {
          airPose = strideClock(travelled, state.scroll, CONFIG.scrollSpeed, now, CONFIG.style.animationFps)
        } else if (event.type === 'landed') {
          sinceLand = 0
          if (!reduced) {
            for (const side of [-1, 1]) effects.spawn('dust', playerX(state.player) + side * 0.3, 0.3, 0.5, 1.2, side < 0)
          }
        } else if (event.type === 'fellIn') {
          sinceFall = 0
          effects.spawn('fall', laneX(event.lane), 0.6, -0.4, reduced ? 0.7 : 1)
        }
        if (event.type === 'damaged') {
          squash = 1
          if (!reduced) shake = 1
        } else if (event.type === 'shieldPopped') {
          squash = 0.6
          effects.spawn('pop', playerX(state.player), 1.1, 0.2, reduced ? 0.7 : 1)
        } else if (event.type === 'dashed') {
          // Speed lines streaking back to the lane he rolled from.
          const from = laneX(state.player.fromLane)
          const to = laneX(event.lane)
          effects.spawn('smear', (from + to) / 2, 0.8, 0.3, reduced ? 0.7 : 1, to < from)
        } else if (event.type === 'bombLanded') {
          // A bomb goes off: the boom, sized to its reach, with no steam ring.
          effects.spawn('boom', laneX(event.lane), 1.1, -event.z + 0.4, reduced ? 0.8 : 1.15)
          if (!reduced) shake = Math.max(shake, 0.35)
        } else if (event.type === 'enemyDefeated') {
          // Fire and smoke, drawn by hand, in place of the toaster. A kettle's blast is drawn for its own event.
          if (event.kind !== 'kettle') effects.spawn('boom', laneX(event.lane), 1.2, -event.z + 0.4, reduced ? 0.6 : 1)
        } else if (event.type === 'blast') {
          effects.spawn('blast', laneX(event.lane), 1.1, -event.z + 0.4, reduced ? 0.6 : 1)
          if (!reduced) shake = Math.max(shake, 0.7)
        } else if (event.type === 'enemyHit' || event.type === 'crateHit') {
          const target =
            event.type === 'enemyHit'
              ? state.enemies.find((e) => e.id === event.id)
              : state.crates.find((c) => c.id === event.id)
          // The water stream splashes rather than strikes.
          if (target && event.cause === 'water') effects.spawn('splash', laneX(target.lane), 0.9, -target.z + 0.5, reduced ? 0.6 : 0.8)
          else if (target) effects.spawn('impact', laneX(target.lane), 1, -target.z + 0.5, reduced ? 0.7 : 1)
        }
      }
      shake = Math.max(0, shake - dt / 0.3)
      squash = Math.max(0, squash - dt / 0.25)
      kick = Math.max(0, kick - dt / 0.1)
      sinceLand += dt
      sinceFall += dt
      buddyKick = Math.max(0, buddyKick - dt / 0.1)

      // Scenery slides towards the camera and wraps.
      dashes.position.z = travelled % DASH_PERIOD
      // A new stage's theme: new stretches use it from now on, and the colours start to blend.
      const wanted = stageSpec(state.stage).theme
      if (wanted !== theme) {
        theme = wanted
        // Stages are far longer than a blend, so the last blend has always finished.
        blendFrom = blendTo
        blendTo = paletteOf(theme)
        blendStart = now
        sweepStart = now
      }
      layScenery(travelled, now)
      paint(now, travelled)

      // Sarge.
      const p = state.player
      const x = playerX(p)
      sargeHolder.position.x = x
      // Lean into a lane change.
      sarge.root.rotation.z = p.slide < 1 ? Math.sign(laneX(p.lane) - laneX(p.fromLane)) * -0.25 * (1 - p.slide) : 0
      // He blinks while safe after a hit (a steady pale tint under reduced motion), but not through a dash.
      const hurtShow = hurtLook(p.safe, p.dashTime, state.over, now, reduced)
      sarge.root.visible = hurtShow.visible
      const fps = CONFIG.style.animationFps
      // His stride keeps time with the road, so his feet match the ground as it speeds up.
      const pose = strideClock(travelled, state.scroll, CONFIG.scrollSpeed, now, fps)
      // Jumps, ducks, landings and falls are posed on twos like everything else he does.
      let lift = 0
      let stretch = 1
      let lean = 0
      if (p.move === 'jump') {
        const t = Math.min(1, onTwos(CONFIG.moves.jump - p.moveTime + alpha * CONFIG.step, fps) / CONFIG.moves.jump)
        lift = CONFIG.moves.jumpHeight * 4 * t * (1 - t)
        // Stretched tall as he springs up, then tucked a little at the top.
        stretch = t < 0.2 ? 1.2 : t < 0.7 ? 0.95 : 1.05
      } else if (p.move === 'duck') {
        // Down flat at once, helmet first, and back up in the last drawing.
        const left = onTwos(p.moveTime, fps)
        stretch = left > 1 / fps ? 0.55 : 0.8
        lean = -0.4 * (stretch === 0.55 ? 1 : 0.5)
      }
      const landing = onTwos(sinceLand, fps)
      if (landing < LAND_TIME) stretch *= 0.72 + 0.28 * (landing / LAND_TIME)
      const falling = onTwos(sinceFall, fps)
      if (falling < FALL_TIME) lift = -0.95 * Math.sin((falling / FALL_TIME) * Math.PI)
      sarge.root.position.y = lift
      // Squashing widens him and stretching narrows him, so he keeps his bulk.
      const wide = 1 / Math.sqrt(stretch)
      sarge.root.scale.set(SARGE_SCALE * wide, SARGE_SCALE * stretch, SARGE_SCALE * wide)
      sarge.root.rotation.x = lean
      // His shadow stays on the road, shrinking and fading as he rises.
      const height = Math.max(0, lift) / CONFIG.moves.jumpHeight
      sargeShadow.scale.setScalar(0.72 * (1 - 0.45 * height))
      ;(sargeShadow.material as THREE.MeshBasicMaterial).opacity = 0.2 * (1 - 0.5 * height)
      sarge.animate(p.move === 'jump' ? airPose : pose, hurtShow.tint, squash, kick)
      if (!reduced && !state.over && p.move !== 'jump') {
        // A puff of dust each time a foot comes down, and a sweep of it on a lane change.
        const steps = footfalls(lastPose, pose, SARGE_STRIDE_RATE)
        for (let i = 0; i < Math.min(steps, 2); i++) {
          const left = Math.floor((pose * SARGE_STRIDE_RATE) / Math.PI) % 2 === 0
          effects.spawn('dust', x + (left ? -0.22 : 0.22), 0.3, 0.55, 1, left)
        }
        if (lastSlide === 1 && p.slide < 1) {
          const goingRight = p.lane > p.fromLane
          effects.spawn('skid', laneX(p.fromLane) + (goingRight ? -0.4 : 0.4), 0.45, 0.6, 1, goingRight)
        }
      }
      lastPose = pose
      lastSlide = p.slide

      // The shield bubble, while he holds one: bobbing a little on twos, and moving with his jumps and ducks.
      bubble.visible = hasAbility(p, 'shield') && !state.over
      if (bubble.visible) {
        bubble.position.y = 0.95 + lift * 0.9 + (reduced ? 0 : Math.sin(pose * 3) * 0.05)
        bubble.scale.set(wide, Math.max(0.75, stretch), wide)
      }

      // The buddy keeps to the lane beside Sarge, and flickers when about to leave (steady under reduced motion).
      const hasBuddy = p.buddyTime > 0
      if (hasBuddy) {
        const target = laneX(buddyLane(p))
        buddyHolder.position.x = buddyHolder.visible
          ? buddyHolder.position.x + (target - buddyHolder.position.x) * Math.min(1, dt * 16)
          : target
        buddy.root.visible = p.buddyTime > 2 || blinkOn(now, 8, reduced)
        // He runs beside Sarge, so he keeps the same pace, a little out of step.
        buddy.animate(pose + 0.25, 0, 0, buddyKick)
      }
      buddyHolder.visible = hasBuddy

      // Holes ride the road, each dressed for the theme it was dug in.
      const holesSeen = new Set<number>()
      for (const hole of state.holes) {
        holesSeen.add(hole.id)
        let view = holes.get(hole.id)
        if (!view) {
          view = buildHole(theme, hole.length, hole.id)
          scene.add(view)
          holes.set(hole.id, view)
        }
        view.position.set(laneX(hole.lane), 0, -(hole.z - state.scroll * CONFIG.step * alpha))
      }
      for (const [id, view] of holes) {
        if (holesSeen.has(id)) continue
        scene.remove(view)
        disposeHole(view)
        holes.delete(id)
      }

      // Crates ride the road.
      const cratesSeen = new Set<number>()
      for (const crate of state.crates) {
        cratesSeen.add(crate.id)
        let view = crates.get(crate.id)
        if (!view) {
          view = buildCrate(crate.upgrade)
          scene.add(view.root)
          crates.set(crate.id, view)
        }
        view.root.position.set(laneX(crate.lane), 0, -(crate.z - state.scroll * CONFIG.step * alpha))
        // The number shown is darts still needed: halved, rounded up, with the magnet.
        view.setHits(Math.ceil(crate.hits / crateHitScale(p) - 1e-6))
        view.setFlash(crate.flash)
      }
      for (const [id, view] of crates) {
        if (cratesSeen.has(id)) continue
        scene.remove(view.root)
        disposeAll(view.root.children[0])
        crates.delete(id)
      }

      // Enemies: make the new, move the living, remove the gone.
      const seen = new Set<number>()
      for (const enemy of state.enemies) {
        seen.add(enemy.id)
        let entry = enemies.get(enemy.id)
        if (!entry) {
          const character = (BUILDERS[enemy.kind] ?? buildToaster)()
          const holder = new THREE.Group()
          holder.add(character.root, blobShadow(0.72))
          scene.add(holder)
          entry = { character, holder, ring: null, nextSteam: now }
          enemies.set(enemy.id, entry)
        }
        const z = enemy.z - enemySpeed(state, enemy) * CONFIG.step * alpha
        // An enemy that catches a crate hops over it.
        let hop = 0
        for (const crate of state.crates) {
          if (crate.lane !== hitLane(enemy)) continue
          const gap = Math.abs(crate.z - enemy.z) / HOP_REACH
          if (gap < 1) hop = Math.max(hop, (1 - gap * gap) * HOP_HEIGHT)
        }
        // A sidestep: first a wind-up, leaning back away from where it is going, then a quick dash across.
        let x = laneX(enemy.lane)
        let lean = 0
        if (enemy.state === 'sidestep') {
          const from = laneX(enemy.fromLane)
          const dir = Math.sign(x - from)
          const progress = sidestepProgress(enemy)
          if (progress < SIDESTEP_WIND) {
            const wind = progress / SIDESTEP_WIND
            x = from - dir * 0.18 * wind
            lean = dir * 0.3 * wind
          } else {
            const dash = (progress - SIDESTEP_WIND) / (1 - SIDESTEP_WIND)
            const eased = 1 - (1 - dash) * (1 - dash)
            x = from - dir * 0.18 * (1 - eased) + (x - from) * eased
            lean = -dir * 0.35 * (1 - dash)
          }
        }
        entry.character.root.rotation.z = lean
        entry.holder.position.set(x, hop, -z)
        const angry = isAngry(enemy)
        const mood = enemy.kind === 'kettle' ? (angry ? 1 : 0) : shooterMood(enemy, now, reduced)
        // Each one is a little out of step with the others.
        entry.character.animate(
          onTwos(now + enemy.id * 0.37, CONFIG.style.animationFps),
          enemy.flash,
          enemy.flash * 0.5,
          0,
          mood
        )

        // A kettle at half health or below shows how far its blast will reach.
        const showRing = enemy.kind === 'kettle' && enemy.hp <= enemy.maxHp / 2
        if (showRing && !entry.ring) {
          entry.ring = buildBlastRing(ringGeometries)
          entry.holder.add(entry.ring)
        }
        if (entry.ring) {
          entry.ring.visible = showRing
          // Stays on the road while the kettle hops, and throbs on twos (steady with reduced motion).
          entry.ring.position.y = -hop
          const beat = reduced ? 1 : 0.7 + 0.3 * (Math.floor(now * CONFIG.style.animationFps) % 3 === 0 ? 1 : 0)
          const band = entry.ring.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
          band.material.opacity = 0.75 * beat
        }

        // Steam puffs from the spout of an angry kettle; fewer and smaller with reduced motion.
        const vent = entry.character.vent
        if (angry && vent && !state.over && now >= entry.nextSteam) {
          entry.nextSteam = now + STEAM_EVERY * (reduced ? 2 : 1)
          vent.getWorldPosition(steamAt)
          effects.spawn('steam', steamAt.x, steamAt.y, steamAt.z, reduced ? 0.7 : 1, enemy.id % 2 === 0)
        }
      }
      for (const [id, entry] of enemies) {
        if (seen.has(id)) continue
        scene.remove(entry.holder)
        disposeAll(entry.holder)
        enemies.delete(id)
      }

      // A flashing warning at Sarge's line in every lane a shooter is about to fire down.
      const warned = new Set<number>()
      for (const enemy of state.enemies) {
        if (enemy.state !== 'tell' || state.over) continue
        warned.add(enemy.id)
        let warning = warnings.get(enemy.id)
        if (!warning) {
          warning = makeWarning()
          warnings.set(enemy.id, warning)
        }
        // Far enough ahead of Sarge that his own body never hides it.
        warning.position.set(laneX(enemy.lane), 0, -4.2)
        // A blender also paints a warning stripe down the whole lane it is about to spray.
        if (enemy.kind === 'blender' && !stripes.has(enemy.id)) {
          const stripe = makeStrip(stripeMaterial, enemy.z, CONFIG.laneWidth * 0.5, 0.03)
          stripe.position.x = laneX(enemy.lane)
          scene.add(stripe)
          stripes.set(enemy.id, stripe)
        }
      }
      for (const [id, stripe] of stripes) {
        if (warned.has(id)) continue
        freeStrip(stripe)
        stripes.delete(id)
      }
      // The stripe flashes on twos; held steady with reduced motion.
      stripeMaterial.opacity = reduced ? 0.85 : Math.floor((now * CONFIG.style.animationFps) / 2) % 2 ? 0.45 : 0.95
      for (const [id, warning] of warnings) {
        if (warned.has(id)) continue
        scene.remove(warning)
        warnings.delete(id)
      }
      // Yellow and red by turns, a drawing at a time; held yellow with reduced motion.
      const alternate = !reduced && Math.floor(now * CONFIG.style.animationFps / 2) % 2 === 1
      warningFill.color.setHex(alternate ? WARNING.alt : WARNING.fill)

      // Projectiles.
      const shotsSeen = new Set<number>()
      const spraysSeen = new Set<number>()
      for (const shot of state.projectiles) {
        if (shot.kind === 'spray') {
          spraysSeen.add(shot.id)
          if (!sprays.has(shot.id)) {
            const strip = makeStrip(smoothieMaterial, shot.z, CONFIG.laneWidth * 0.85, 0.05)
            strip.position.x = laneX(shot.lane)
            scene.add(strip)
            sprays.set(shot.id, strip)
            // Splashes thrown up all along the lane as it hits.
            for (let z = 1; z < shot.z; z += reduced ? 5 : 2.5) {
              effects.spawn('smoothie', laneX(shot.lane), 0.7, -z, reduced ? 0.6 : 0.9 + (z % 2) * 0.1, z % 5 < 2.5)
            }
          }
          // The smoothie surges down the lane towards Sarge, a drawing at a time.
          const strip = sprays.get(shot.id)!
          const map = (strip.material as THREE.MeshBasicMaterial).map!
          if (!reduced) map.offset.y = -onTwos(now, CONFIG.style.animationFps) * 2
          continue
        }
        shotsSeen.add(shot.id)
        let view = shots.get(shot.id)
        if (!view) {
          view = { ...(shot.kind === 'ice' ? makeIce() : makePopcorn()), z: shot.z }
          scene.add(view.root)
          shots.set(shot.id, view)
        }
        const z = shot.z - CONFIG.projectiles[shot.kind].speed * CONFIG.step * alpha
        view.z = z
        view.root.position.set(laneX(shot.lane), PROJECTILE_Y[shot.kind], -z)
        // Popcorn tumbles; ice slides, turning slowly and wobbling. Both on twos.
        const spin = onTwos(now, CONFIG.style.animationFps) * 9 + shot.id
        if (shot.kind === 'ice') view.cluster.rotation.set(0, spin * 0.3, Math.sin(spin) * 0.1)
        else view.cluster.rotation.set(spin, spin * 0.7, 0)
      }
      for (const [id, strip] of sprays) {
        if (spraysSeen.has(id)) continue
        freeStrip(strip)
        sprays.delete(id)
      }
      for (const [id, view] of shots) {
        if (shotsSeen.has(id)) continue
        // One that reached the line bursts there, whether it hit or not.
        if (view.z < 1.5) effects.spawn('impact', view.root.position.x, view.root.position.y, 0.3, reduced ? 0.5 : 0.75)
        scene.remove(view.root)
        shots.delete(id)
      }

      // Darts, bands, water and bombs, each from its own pool.
      const used: Record<WeaponKind, number> = { dart: 0, spread: 0, water: 0, bomb: 0 }
      const spin = onTwos(now, CONFIG.style.animationFps)
      for (const dart of state.darts) {
        const view = takeShot(dart.weapon, used[dart.weapon]++)
        view.visible = true
        const z = dart.z + shotSpeedOf(dart.weapon) * CONFIG.step * alpha
        let y = DART_HEIGHT
        if (dart.weapon === 'bomb') {
          // Hopping up the road, its spark flickering on twos.
          y = 0.3 + BOMB_HOP.height * Math.abs(Math.sin((z / BOMB_HOP.length) * Math.PI))
          view.rotation.x = -spin * 6
          const spark = view.getObjectByName('spark')
          if (spark) spark.scale.setScalar(blinkOn(spin, 12, reduced) ? 0.8 : 1.5)
        } else if (dart.weapon === 'spread') {
          view.rotation.z = spin * 8 + dart.id
        } else if (dart.weapon === 'water') {
          y = DART_HEIGHT - 0.05 + Math.sin(dart.id) * 0.04
        }
        view.position.set(laneX(dart.lane) + dart.dx, y, -z)
      }
      for (const weapon of WEAPON_KINDS) {
        const pool = shotPools[weapon]
        for (let i = used[weapon]; i < pool.length; i++) pool[i].visible = false
      }

      // Bits of toaster.
      for (let i = debris.length - 1; i >= 0; i--) {
        const piece = debris[i]
        piece.age += dt
        if (piece.age >= DEBRIS_LIFE) {
          scene.remove(piece.mesh)
          debris.splice(i, 1)
          continue
        }
        piece.velocity.y -= 18 * dt
        piece.mesh.position.addScaledVector(piece.velocity, dt)
        if (piece.mesh.position.y < 0.12) {
          piece.mesh.position.y = 0.12
          piece.velocity.y *= -0.45
        }
        piece.mesh.rotation.x += piece.spin.x * dt
        piece.mesh.rotation.y += piece.spin.y * dt
        piece.mesh.scale.setScalar(1 - (piece.age / DEBRIS_LIFE) ** 2)
      }

      effects.update(dt, state.scroll * dt)

      camera.position.set(
        cameraHome.x + Math.sin(now * 95) * 0.16 * shake,
        cameraHome.y + Math.cos(now * 80) * 0.12 * shake,
        cameraHome.z
      )

      renderer.render(scene, camera)
    },

    dispose() {
      effects.dispose()
      for (const material of [...popcornMaterials, warningFill, warningInk, iceMaterial, glintMaterial]) material.dispose()
      for (const material of [smoothieMaterial, stripeMaterial]) {
        material.map?.dispose()
        material.dispose()
      }
      for (const strip of [...sprays.values(), ...stripes.values()]) strip.geometry.dispose()
      iceGeometry.dispose()
      trailMaterial.map?.dispose()
      trailMaterial.dispose()
      for (const geometry of [trailGeometry, chevronFill, chevronInk, bandGeometry, bombGeometry, bubbleGlobe.geometry]) geometry.dispose()
      bubbleRing.material.map?.dispose()
      for (const geometry of ringGeometries) geometry.dispose()
      for (const view of holes.values()) disposeHole(view)
      disposeThemes()
      disposeHoleMaterials()
      disposeAll(scene)
      disposeShared()
      disposeCrateLabels()
      renderer.dispose()
      // Hand the WebGL context back now; browsers allow only a handful at once.
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
