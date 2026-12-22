import * as THREE from 'three'
import { loadBest, saveBest } from './best'
import {
  ABIL,
  ABIL_KINDS,
  COLOURS,
  DIRS,
  MINI_SIZE,
  PU,
  PU_KINDS,
  T,
  TAU,
  TIMED,
  WH,
  type AbilityKind,
  type PowerUpKind,
  type TimedKind,
} from './config'
import { bfs, genMaze, isOpen, neighbour, shuffle, type Cell, type Grid } from './maze'
import { themeForLevel } from './render/themes'
import { createAssets } from './render/assets'
import { buildDecor } from './render/decor'
import { buildDressing } from './render/dressing'
import { BOX_COLOR } from './render/powerbox'
import { buildDoorway } from './render/doorway'
import { createEffects } from './render/effects'
import { buildMob, mobMix, MOB_KINDS, poseMob, type MobKind, type MobParts } from './render/mobs'
import { createOrb } from './render/orb'
import { easeThrottle } from './controls'
import { createPauldrons } from './render/armour'
import { createWeapon } from './render/weapons'
import {
  ARMOUR_PRICE,
  RANGE,
  REACH,
  SHOT_COOLDOWN,
  SWING_COOLDOWN,
  WEAPON_IDS,
  absorbHit,
  buyWeapon,
  inLineOfFire,
  nearestInReach,
  slotOf,
  spendHit,
  tierOf,
  weaponOffer,
  type Held,
  type WeaponId,
} from './arsenal'
import type { SkinId } from './render/skins'

/** The HUD elements the game writes to directly; they change every frame. */
export interface HudEls {
  coins: HTMLElement
  lvl: HTMLElement
  lives: HTMLElement
  shield: HTMLElement
  /** The melee weapon tag: its name and hits left. */
  weapon: HTMLElement
  /** The ranged weapon tag: its name and shots left. */
  ranged: HTMLElement
  timer: HTMLElement
  mini: HTMLCanvasElement
  chips: Record<TimedKind, HTMLElement>
  chipBars: Record<TimedKind, HTMLElement>
  abilities: Record<AbilityKind, HTMLButtonElement>
  hint: HTMLElement
  toast: HTMLElement
  vig: HTMLElement
  fade: HTMLElement
}

export interface ShopRow {
  index: number
  cat: 'Gear' | 'Weapons' | 'Skills' | 'Magic'
  name: string
  desc: string
  price: number
  /** "Owned", "Maxed" and so on, or null if it can be bought. */
  owned: string | null
  affordable: boolean
}

/** The card shown over the game, drawn by React. */
export type Card =
  | { kind: 'menu' }
  | { kind: 'clear'; level: number; coins: number; kills: number; bonus: number; wallet: number; shopNext: boolean }
  | { kind: 'shop'; level: number; wallet: number; rows: ShopRow[] }
  | { kind: 'over'; why: 'buried' | 'caught'; earned: number; level: number; best: number; isBest: boolean }
  | { kind: 'paused'; level: number; secs: number }

export type InputKind = 'left' | 'right' | 'back' | 'fwd'

export interface ChompRun {
  resize(width: number, height: number): void
  frame(dt: number): void
  setReduced(reduced: boolean): void
  input(kind: InputKind): void
  cast(k: AbilityKind): void
  /** Auto-roll on (the ball keeps rolling) or off (it rolls only while driven). */
  setAutoRoll(on: boolean): void
  /** With auto-roll off: how hard the player is pushing, 0 (let go) to 1 (full speed). */
  setThrottle(v: number): void
  /** Pause if playing; anything else is left alone. */
  pause(): void
  resume(): void
  start(): void
  /** The clear and shop cards' button: the shop after an even level, otherwise down to the next level. */
  proceed(): void
  buy(index: number): void
  /** Whether a card is over the game, so pointers should not steer. */
  cardOpen(): boolean
  /** Dress the ball in a skin; the choice is the caller's to keep. */
  setSkin(id: SkinId): void
  dispose(): void
}

type State = 'menu' | 'play' | 'paused' | 'clear' | 'shop' | 'over' | 'collapse'

interface Mover {
  tx: number
  ty: number
  x: number
  z: number
  dir: number
  target: Cell | null
}

interface Mob extends Mover {
  group: THREE.Group
  parts: MobParts
  kind: MobKind
  home: Cell
  dead: number
  yaw: number
  aggr: number
  spin: number
  lastD?: number
}

interface Pickup extends Cell {
  type: PowerUpKind
  group: THREE.Group
  mesh: THREE.Mesh
  glow: THREE.Sprite
  alive: boolean
  ph: number
}

interface Coin {
  x: number
  z: number
  alive: boolean
  ph: number
}

interface Rock {
  m: THREE.Mesh
  vy: number
  s: number
  life: number
}

interface Fireball {
  g: THREE.Group
  flame: THREE.Sprite
  dx: number
  dz: number
  life: number
}

interface Run {
  maxLives: number
  speedRank: number
  shieldRegen: boolean
  gear: { cape: boolean; hat: boolean; charm: boolean }
  /** Spiked Pauldrons: every heart takes two hits. */
  armour: boolean
  /** The melee weapon floating beside the ball; it lasts across levels until it breaks. */
  weapon: Held | null
  /** The ranged weapon, behind the other shoulder; it lasts until its shots run out. */
  ranged: Held | null
  skills: Record<AbilityKind, boolean>
}

const newRun = (): Run => ({
  maxLives: 3,
  speedRank: 0,
  shieldRegen: false,
  gear: { cape: false, hat: false, charm: false },
  armour: false,
  weapon: null,
  ranged: null,
  skills: { fireball: false, seek: false, shell: false },
})

const yawOf = (d: number) => Math.atan2(-DIRS[d][0], -DIRS[d][1])
const lerpAng = (a: number, b: number, k: number) => {
  const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI
  return a + d * k
}

/**
 * Chomp Run: the scene, the game and the HUD writes, inside `host`.
 * Cards (menu, shop and the rest) are handed to `onCard` for React to draw.
 * Throws if WebGL is unavailable.
 */
export function createChompRun(host: HTMLElement, hud: HudEls, onCard: (card: Card | null) => void): ChompRun {
  let reduce = false

  // ---------- renderer ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.domElement.style.display = 'block'
  host.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COLOURS.fog)
  const fog = new THREE.Fog(COLOURS.fog, 7, 28)
  scene.fog = fog
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 150)

  const mctx = hud.mini.getContext('2d')
  const MS = MINI_SIZE

  // three lights physically and converts colours now, which lifts dark tones; these levels
  // bring back the original r128 look (0.5, 0.35 and 0.22 there).
  scene.add(new THREE.AmbientLight(0x8a7fb0, 0.9))
  scene.add(new THREE.HemisphereLight(0xb9a8ff, 0x1a1020, 0.6))
  const sun = new THREE.DirectionalLight(0xffffff, 0.35)
  sun.position.set(5, 10, 3)
  scene.add(sun)

  const A = createAssets()
  const fx = createEffects(scene)
  const orbParts = createOrb(A.orbTex)
  const orbPivot = orbParts.pivot
  const orb = orbParts.orb
  scene.add(orbPivot)
  const pauldrons = createPauldrons()
  orbPivot.add(pauldrons)
  const weapon = createWeapon('melee')
  const gun = createWeapon('ranged')
  scene.add(weapon.root, gun.root, gun.shots)

  // One fireball light, lent to whichever fireball is flying. Adding and removing
  // lights makes three rebuild every shader, a visible stutter on phones.
  const fbLight = new THREE.PointLight(0xff7a2a, 0, 6, 2)
  scene.add(fbLight)
  let fireballs: Fireball[] = []

  // ---------- state ----------
  let state: State = 'menu'
  let level = 1
  let lives = 3
  let shield = false
  /** With armour, whether the top heart has taken its first hit. */
  let cracked = false
  /** Seconds until the weapon can swing again, and until the ranged one can shoot. */
  let swingCd = 0
  let shotCd = 0
  /** Auto-roll, and with it off the push asked for and the speed actually reached (0 to 1). */
  let autoRoll = true
  let throttle = 0
  let drive = 0
  let wallet = 0
  let earned = 0
  let best = loadBest()
  let run = newRun()
  const cd: Record<AbilityKind, number> = { fireball: 0, seek: 0, shell: 0 }
  let grid: Grid = []
  let n = 0
  let coins: Coin[] = []
  let coinMesh: THREE.InstancedMesh | null = null
  let coinGlow: THREE.InstancedMesh | null = null
  const glowBack = new THREE.Vector3()
  let pickups: Pickup[] = []
  let mobs: Mob[] = []
  let rocks: Rock[] = []
  let stairs: Cell = { tx: 1, ty: 1 }
  let levelGroup: THREE.Group | null = null
  let decor: THREE.Group | null = null
  let timeLeft = 0
  let t = 0
  let invuln = 0
  let roll = 0
  let camYaw = 0
  let stats = { coins: 0, kills: 0 }
  let hintShown = false
  let rockTimer = 0
  let collapseT = 0
  const effects: Record<TimedKind, number> = { chomp: 0, turbo: 0, xray: 0, magnet: 0, compass: 0, shell: 0 }
  const player = { tx: 1, ty: 1, x: T, z: T, dir: 2, target: null as Cell | null, queue: null as number | null, queueT: 0, yaw: 0 }
  const timers = new Set<number>()
  let wakeLock: { release(): Promise<void> } | null = null
  let disposed = false

  const playing = () => state === 'play'
  const open = (x: number, y: number) => isOpen(grid, x, y)
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id)
      fn()
    }, ms)
    timers.add(id)
  }

  function makeMob(kind: MobKind) {
    const parts = buildMob(A.mobKit, kind)
    return { group: parts.group, parts, kind }
  }

  /** Free what this level made for itself; shared assets stay. */
  function disposeLevel() {
    if (!levelGroup) return
    scene.remove(levelGroup)
    levelGroup.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose()
      const mesh = o as THREE.Mesh
      if (mesh.material && o.userData.own) (mesh.material as THREE.Material).dispose()
      if (mesh.geometry && o.userData.ownGeo) mesh.geometry.dispose()
    })
    levelGroup = null
  }

  function buildLevel() {
    disposeLevel()
    const lg = new THREE.Group()
    levelGroup = lg
    scene.add(lg)
    n = Math.min(31, 13 + level * 2)
    grid = genMaze(n)
    const theme = themeForLevel(level)
    A.applyTheme(theme, n)
    scene.background = new THREE.Color(theme.fog)
    fog.color.setHex(theme.fog)
    const dist = bfs(grid, 1, 1)
    const floors: (Cell & { d: number })[] = []
    let far = { tx: 1, ty: 1, d: 0 }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (grid[y][x] === 0) {
          floors.push({ tx: x, ty: y, d: dist[y][x] })
          if (dist[y][x] > far.d) far = { tx: x, ty: y, d: dist[y][x] }
        }
    stairs = { tx: far.tx, ty: far.ty }

    // walls
    let wc = 0
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (grid[y][x] === 1) wc++
    const walls = new THREE.InstancedMesh(A.wallGeo, A.wallMat, wc)
    const caps = new THREE.InstancedMesh(A.capGeo, A.capMat, wc)
    walls.frustumCulled = caps.frustumCulled = false
    const m4 = new THREE.Matrix4()
    let i = 0
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (grid[y][x] === 1) {
          m4.makeTranslation(x * T, WH / 2, y * T)
          walls.setMatrixAt(i, m4)
          m4.makeTranslation(x * T, WH + 0.035, y * T)
          caps.setMatrixAt(i, m4)
          i++
        }
    lg.add(walls, caps)

    const fGeo = new THREE.PlaneGeometry(n * T, n * T)
    fGeo.rotateX(-Math.PI / 2)
    const floor = new THREE.Mesh(fGeo, A.floorMat)
    floor.userData.ownGeo = true
    floor.position.set(((n - 1) * T) / 2, 0, ((n - 1) * T) / 2)
    lg.add(floor)

    // stairwell: a stone doorway against the back of its cell, its portal facing the open corridor.
    // It faces an open neighbour, preferring one with a wall behind the door (the stairs are usually a dead end)
    const openTo = (d: number) => {
      const c = neighbour(stairs.tx, stairs.ty, d)
      return open(c.tx, c.ty)
    }
    const dirs = [0, 1, 2, 3].filter(openTo)
    const face = dirs.find((d) => !openTo((d + 2) % 4)) ?? dirs[0] ?? 2
    const [fx0, fz0] = DIRS[face]
    const yaw = Math.atan2(fx0, fz0)
    const dx = stairs.tx * T - fx0 * 0.72
    const dz = stairs.ty * T - fz0 * 0.72
    const door = buildDoorway()
    door.position.set(dx, 0, dz)
    door.rotation.y = yaw
    // r128 gave 1.5 with a soft linear fade over 8; this inverse-square light lights the same cells.
    const sl = new THREE.PointLight(0xff4fd8, 14, 8, 2)
    sl.position.set(stairs.tx * T + fx0 * 0.2, 1.1, stairs.ty * T + fz0 * 0.2)
    lg.add(door, sl)
    fx.clear()
    fx.portal(dx, dz, yaw)

    // torches along the corridors, and on lava floors molten streams down the walls
    decor = buildDecor(A.decorKit, {
      grid,
      n,
      themeId: theme.id,
      skip: [{ tx: 1, ty: 1 }, stairs],
      door: { x: dx, z: dz, yaw },
    })
    // vines, scratches, rocks, grass and the like, on the faces the torches left
    decor.add(
      buildDressing(A.dressingKit, {
        grid,
        n,
        themeId: theme.id,
        skip: [{ tx: 1, ty: 1 }, stairs],
        busy: decor.userData.busy as Set<string>,
      }),
    )
    lg.add(decor)

    const used = new Set([`1,1`, `${stairs.tx},${stairs.ty}`])

    // pickups
    pickups = []
    const bag: PowerUpKind[] = []
    for (const k of PU_KINDS) for (let w = 0; w < PU[k].w; w++) bag.push(k)
    const pcount = Math.min(11, 4 + level)
    const pc = shuffle(floors.filter((f) => f.d >= 4 && !used.has(`${f.tx},${f.ty}`)))
    for (let k = 0; k < pcount && k < pc.length; k++) {
      const f = pc[k]
      used.add(`${f.tx},${f.ty}`)
      const type = bag[(Math.random() * bag.length) | 0]
      const col = new THREE.Color(BOX_COLOR[type])
      // a glowing box in the power-up's colour, its symbol on every side
      const mesh = new THREE.Mesh(A.boxKit.geo, A.boxKit.mats[type])
      const glow = new THREE.Sprite(A.boxKit.glowMats[type])
      glow.scale.setScalar(1.5)
      const ring = new THREE.Mesh(A.ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false }))
      ring.userData.own = true
      ring.position.y = 0.02
      const g = new THREE.Group()
      g.add(glow, mesh, ring)
      g.position.set(f.tx * T, 0, f.ty * T)
      lg.add(g)
      pickups.push({ tx: f.tx, ty: f.ty, type, group: g, mesh, glow, alive: true, ph: Math.random() * TAU })
    }

    // mobs
    mobs = []
    const mcount = Math.min(8, 2 + level)
    const mc = shuffle(floors.filter((f) => f.d >= 9 &&  !(f.tx === stairs.tx && f.ty === stairs.ty)))
    const kinds = mobMix(level, Math.min(mcount, mc.length), Math.random, theme.id)
    for (let k = 0; k < kinds.length; k++) {
      const f = mc[k]
      const mm = makeMob(kinds[k])
      mm.group.traverse((o) => {
        if ((o as THREE.Mesh).material) o.userData.own = true
      })
      lg.add(mm.group)
      mobs.push({
        ...mm,
        tx: f.tx,
        ty: f.ty,
        x: f.tx * T,
        z: f.ty * T,
        dir: (Math.random() * 4) | 0,
        target: null,
        home: f,
        dead: 0,
        yaw: 0,
        aggr: Math.max(0.2, Math.min(0.95, 0.55 + Math.min(0.3, level * 0.05) + MOB_KINDS[kinds[k]].aggr)),
        spin: Math.random() * TAU,
      })
    }

    // coins
    coins = []
    for (const f of floors) if (!used.has(`${f.tx},${f.ty}`) && Math.random() < 0.72) coins.push({ x: f.tx * T, z: f.ty * T, alive: true, ph: Math.random() * TAU })
    coinMesh = new THREE.InstancedMesh(A.coinKit.geo, A.coinKit.mats, Math.max(1, coins.length))
    coinGlow = new THREE.InstancedMesh(A.coinKit.glowGeo, A.coinKit.glowMat, Math.max(1, coins.length))
    coinMesh.frustumCulled = coinGlow.frustumCulled = false
    coinGlow.renderOrder = 2
    lg.add(coinMesh, coinGlow)

    // player
    Object.assign(player, { tx: 1, ty: 1, x: T, z: T, target: null, queue: null, queueT: 0 })
    player.dir = open(1, 2) ? 2 : 1
    player.yaw = camYaw = yawOf(player.dir)
    for (const k of TIMED) effects[k] = 0
    timeLeft = Math.round(45 + n * n * 0.14)
    stats = { coins: 0, kills: 0 }
    invuln = 0
    rockTimer = 0
    lives = run.maxLives
    cracked = false
    swingCd = shotCd = 0
    throttle = drive = 0
    if (run.shieldRegen) shield = true
    clearRocks()
    clearFireballs()
    hud.lvl.textContent = 'Level ' + level
    hud.fade.style.opacity = '0'
    hud.vig.style.opacity = '0'
    renderLives()
  }

  // ---------- movement ----------
  function moveEntity<E extends Mover>(e: E, speed: number, dt: number, onArrive: (e: E) => void) {
    if (!e.target) {
      onArrive(e)
      if (!e.target) return
    }
    let step = speed * dt
    let guard = 0
    while (step > 0 && e.target && guard++ < 4) {
      const tx = e.target.tx * T
      const tz = e.target.ty * T
      const dx = tx - e.x
      const dz = tz - e.z
      const d = Math.hypot(dx, dz)
      if (d <= step) {
        e.x = tx
        e.z = tz
        e.tx = e.target.tx
        e.ty = e.target.ty
        e.target = null
        step -= d
        onArrive(e)
        if (!playing()) return
      } else {
        e.x += (dx / d) * step
        e.z += (dz / d) * step
        step = 0
      }
    }
  }

  function playerArrive(p: typeof player) {
    if (p.tx === stairs.tx && p.ty === stairs.ty) {
      levelClear()
      return
    }
    if (p.queue !== null) {
      const q = neighbour(p.tx, p.ty, p.queue)
      if (open(q.tx, q.ty)) {
        p.dir = p.queue
        p.queue = null
      }
    }
    const f = neighbour(p.tx, p.ty, p.dir)
    p.target = open(f.tx, f.ty) ? f : null
  }

  function mobArrive(m: Mob) {
    const back = (m.dir + 2) % 4
    let opts = [0, 1, 2, 3].filter((d) => {
      const q = neighbour(m.tx, m.ty, d)
      return d !== back && open(q.tx, q.ty)
    })
    if (!opts.length) opts = [back]
    const ptx = Math.round(player.x / T)
    const pty = Math.round(player.z / T)
    const md = (d: number) => {
      const q = neighbour(m.tx, m.ty, d)
      return Math.abs(q.tx - ptx) + Math.abs(q.ty - pty)
    }
    let d: number
    if (effects.chomp > 0) d = opts.reduce((a, b) => (md(b) > md(a) ? b : a))
    else if (Math.abs(m.tx - ptx) + Math.abs(m.ty - pty) <= 7 && Math.random() < m.aggr) d = opts.reduce((a, b) => (md(b) < md(a) ? b : a))
    else d = opts[(Math.random() * opts.length) | 0]
    m.dir = d
    m.target = neighbour(m.tx, m.ty, d)
  }

  function reverse(e: Mover) {
    e.dir = (e.dir + 2) % 4
    if (e.target) {
      const o = { tx: e.tx, ty: e.ty }
      e.tx = e.target.tx
      e.ty = e.target.ty
      e.target = o
    }
  }

  function input(kind: InputKind) {
    if (!playing()) return
    if (hintShown) hud.hint.style.opacity = '0'
    const p = player
    if (kind === 'back') {
      p.queue = null
      if (p.target) reverse(p)
      else {
        p.dir = (p.dir + 2) % 4
        const b = neighbour(p.tx, p.ty, p.dir)
        if (open(b.tx, b.ty)) p.target = b
      }
      return
    }
    if (kind === 'fwd') {
      if (!p.target) {
        const f = neighbour(p.tx, p.ty, p.dir)
        if (open(f.tx, f.ty)) p.target = f
      }
      return
    }
    const nd = kind === 'left' ? (p.dir + 3) % 4 : (p.dir + 1) % 4
    const side = neighbour(p.tx, p.ty, nd)
    // forgiveness: swiped just after passing a junction, or while stopped
    if (Math.hypot(p.x - p.tx * T, p.z - p.ty * T) < T * 0.35 && open(side.tx, side.ty)) {
      p.x = p.tx * T
      p.z = p.ty * T
      p.dir = nd
      p.target = side
      p.queue = null
      return
    }
    p.queue = nd
    p.queueT = 1.4
  }

  // ---------- effects & feedback ----------
  let toastAnim: Animation | null = null
  function toast(text: string, color?: string) {
    const el = hud.toast
    el.textContent = text
    el.style.setProperty('--c', color || COLOURS.ink)
    // The HUD styles hits as a red warning plate and rewards as loot notices.
    el.dataset.tone = color === COLOURS.danger ? 'warn' : color === COLOURS.gold ? 'loot' : 'sys'
    toastAnim?.cancel()
    if (typeof el.animate !== 'function') return
    toastAnim = el.animate(
      reduce
        ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
        : [
            { opacity: 0, transform: 'translate(-50%,-30%) scale(0.8)' },
            { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.15 },
            { opacity: 1, offset: 0.75 },
            { opacity: 0, transform: 'translate(-50%,-70%)' },
          ],
      { duration: 1100, easing: 'ease-out', fill: 'forwards' },
    )
  }

  function addCoins(k: number) {
    wallet += k
    earned += k
    stats.coins += k
  }
  function killMob(m: Mob, msg?: string) {
    m.dead = 7
    m.group.visible = false
    if (!msg) fx.spawn('poof', m.x, 0.7 * MOB_KINDS[m.kind].scale, m.z, MOB_KINDS[m.kind].scale)
    const prize = 25 * MOB_KINDS[m.kind].score
    addCoins(prize)
    stats.kills++
    toast(msg || (m.kind === 'boss' ? `Boss munched! +${prize}` : m.kind === 'golem' ? `Golem smashed! +${prize}` : `Munched! +${prize}`), COLOURS.gold)
  }

  function applyPickup(type: PowerUpKind) {
    const d = PU[type]
    if (type === 'time') {
      timeLeft += 20
      toast('+20 seconds', d.color)
      return
    }
    if (type === 'shield') {
      if (shield) {
        addCoins(10)
        toast('Shield full: +10', d.color)
      } else {
        shield = true
        toast('Shield equipped', d.color)
      }
      renderLives()
      return
    }
    effects[type] = d.dur
    toast(d.name, d.color)
  }

  function renderLives() {
    const el = hud.lives
    while (el.children.length > run.maxLives) el.lastElementChild?.remove()
    while (el.children.length < run.maxLives) el.appendChild(document.createElement('i'))
    Array.from(el.children).forEach((c, i) => {
      c.toggleAttribute('data-gone', i >= lives)
      c.toggleAttribute('data-cracked', cracked && i === lives - 1)
    })
    hud.shield.hidden = !shield
    const w = run.weapon
    hud.weapon.hidden = !w
    if (w) hud.weapon.textContent = `${tierOf(w).name} · ${w.hits}`
    const r = run.ranged
    hud.ranged.hidden = !r
    if (r) hud.ranged.textContent = `${tierOf(r).name} · ${r.hits}`
  }

  /** What the ball holds in the slot this weapon goes in. */
  const heldIn = (id: WeaponId) => (slotOf(id) === 'ranged' ? run.ranged : run.weapon)

  /** Shoot the nearest mob straight down the corridor, if the ranged weapon is ready. Close mobs are melee's. */
  function fireRanged(dt: number) {
    shotCd = Math.max(0, shotCd - dt)
    const held = run.ranged
    if (!held || shotCd > 0) return
    const p = player
    const minD = run.weapon ? REACH : 0
    const i = inLineOfFire(mobs.map((m) => ({ x: m.x, z: m.z, alive: m.dead <= 0 })), p, open, T, minD, RANGE)
    if (i < 0) return
    const m = mobs[i]
    const tier = tierOf(held)
    const water = held.id === 'gun'
    gun.shoot(m.x, m.z)
    fx.spawn('poof', m.x, 0.7 * MOB_KINDS[m.kind].scale, m.z, MOB_KINDS[m.kind].scale)
    fx.spawn('zap', m.x, 0.7, m.z, 0.9, water ? '#5ac8ff' : COLOURS.gold)
    shotCd = SHOT_COOLDOWN
    run.ranged = spendHit(held)
    const prize = 25 * MOB_KINDS[m.kind].score
    const word = water ? 'Splash!' : 'Ping!'
    if (!run.ranged) {
      const at = gun.where()
      fx.spawn('poof', at.x, at.y, at.z, 0.8)
      killMob(m, `${word} +${prize} · ${tier.breakMsg}`)
    } else {
      killMob(m, `${word} +${prize}`)
    }
    renderLives()
  }

  /** Swing at the nearest mob in reach, if the weapon is ready. One hit, one kill. */
  function swingWeapon(dt: number) {
    swingCd = Math.max(0, swingCd - dt)
    const held = run.weapon
    if (!held || swingCd > 0) return
    const p = player
    const i = nearestInReach(mobs.map((m) => ({ x: m.x, z: m.z, alive: m.dead <= 0 })), p.x, p.z, REACH)
    if (i < 0) return
    const m = mobs[i]
    const tier = tierOf(held)
    weapon.strike(m.x, m.z)
    fx.spawn('poof', m.x, 0.7 * MOB_KINDS[m.kind].scale, m.z, MOB_KINDS[m.kind].scale)
    fx.spawn('zap', m.x, 0.7, m.z, 0.9, held.id === 'sword' && held.tier === 1 ? '#ffa531' : COLOURS.gold)
    swingCd = SWING_COOLDOWN
    run.weapon = spendHit(held)
    const prize = 25 * MOB_KINDS[m.kind].score
    if (!run.weapon) {
      const at = weapon.where()
      fx.spawn('poof', at.x, at.y, at.z, 0.8)
      killMob(m, `Whack! +${prize} · ${tier.breakMsg}`)
    } else {
      killMob(m, `Whack! +${prize}`)
    }
    renderLives()
  }

  // ---------- magic skills ----------
  function syncAbilities() {
    for (const k of ABIL_KINDS) hud.abilities[k].hidden = !run.skills[k]
  }
  function cast(k: AbilityKind) {
    if (!playing() || !run.skills[k] || cd[k] > 0) return
    cd[k] = ABIL[k].cd
    if (k === 'fireball') shootFireball()
    if (k === 'seek') {
      effects.compass = Math.max(effects.compass, 8)
      toast('Seeking the portal', ABIL.seek.color)
    }
    if (k === 'shell') {
      effects.shell = PU.shell.dur
      toast('Protective shell', ABIL.shell.color)
    }
  }
  function shootFireball() {
    const d = DIRS[player.dir]
    const g = new THREE.Group()
    const flame = fx.flame()
    g.add(flame)
    g.position.set(player.x + d[0] * 0.7, 0.65, player.z + d[1] * 0.7)
    scene.add(g)
    fireballs.push({ g, flame, dx: d[0], dz: d[1], life: 2.5 })
  }
  function updateFireballs(dt: number) {
    for (let i = fireballs.length - 1; i >= 0; i--) {
      const f = fireballs[i]
      const p = f.g.position
      p.x += f.dx * 18 * dt
      p.z += f.dz * 18 * dt
      f.life -= dt
      f.g.scale.setScalar(1 + Math.sin(performance.now() / 40) * 0.12)
      let done = f.life <= 0 || !open(Math.round(p.x / T), Math.round(p.z / T))
      if (!done)
        for (const m of mobs)
          if (m.dead <= 0 && Math.hypot(m.x - p.x, m.z - p.z) < 1.0) {
            killMob(m, `Fireball! +${25 * MOB_KINDS[m.kind].score}`)
            fx.spawn('boom', m.x, 0.8, m.z, MOB_KINDS[m.kind].scale)
            done = true
            break
          }
      if (done) {
        if (f.life > 0 && !open(Math.round(p.x / T), Math.round(p.z / T))) fx.spawn('boom', p.x - f.dx * 0.6, 0.7, p.z - f.dz * 0.6, 0.6)
        scene.remove(f.g)
        fx.dropFlame(f.flame)
        fireballs.splice(i, 1)
      }
    }
    syncFireballLight()
  }
  function syncFireballLight() {
    const f = fireballs[fireballs.length - 1]
    if (f) {
      fbLight.position.copy(f.g.position)
      fbLight.intensity = 8
    } else fbLight.intensity = 0
  }
  function clearFireballs() {
    for (const f of fireballs) {
      scene.remove(f.g)
      fx.dropFlame(f.flame)
    }
    fireballs = []
    syncFireballLight()
  }

  // ---------- shop ----------
  interface ShopItem {
    cat: ShopRow['cat']
    name: string | (() => string)
    desc: string | (() => string)
    price: () => number
    state: () => string | null
    buy: () => void
  }
  const SHOP: ShopItem[] = [
    { cat: 'Gear', name: 'Shield', desc: 'Glowing barrier that blocks one hit', price: () => 50, state: () => (shield ? 'Equipped' : null), buy: () => { shield = true } },
    { cat: 'Gear', name: "Runner's Cape", desc: 'Always 10% faster', price: () => 120, state: () => (run.gear.cape ? 'Owned' : null), buy: () => { run.gear.cape = true } },
    { cat: 'Gear', name: "Miner's Hat", desc: 'Brighter lamp and a wider mini-map', price: () => 100, state: () => (run.gear.hat ? 'Owned' : null), buy: () => { run.gear.hat = true } },
    { cat: 'Gear', name: 'Coin Charm', desc: 'Pulls in coins close by', price: () => 140, state: () => (run.gear.charm ? 'Owned' : null), buy: () => { run.gear.charm = true } },
    {
      cat: 'Gear',
      name: 'Spiked Pauldrons',
      desc: 'Every heart takes two hits',
      price: () => ARMOUR_PRICE,
      state: () => (run.armour ? 'Owned' : null),
      buy: () => {
        run.armour = true
        cracked = false
      },
    },
    ...WEAPON_IDS.map(
      (id): ShopItem => ({
        cat: 'Weapons',
        name: () => weaponOffer(heldIn(id), id).name,
        desc: () => weaponOffer(heldIn(id), id).desc,
        price: () => weaponOffer(heldIn(id), id).price,
        state: () => weaponOffer(heldIn(id), id).owned,
        buy: () => {
          if (slotOf(id) === 'ranged') run.ranged = buyWeapon(run.ranged, id)
          else run.weapon = buyWeapon(run.weapon, id)
        },
      }),
    ),
    {
      cat: 'Skills',
      name: 'Extra Heart',
      desc: () => `+1 max life (${run.maxLives} of 5)`,
      price: () => 150 + (run.maxLives - 3) * 75,
      state: () => (run.maxLives >= 5 ? 'Maxed' : null),
      buy: () => {
        run.maxLives++
        lives = run.maxLives
      },
    },
    {
      cat: 'Skills',
      name: 'Quick Roll',
      desc: () => `+8% speed per rank (${run.speedRank} of 3)`,
      price: () => 90 + run.speedRank * 60,
      state: () => (run.speedRank >= 3 ? 'Maxed' : null),
      buy: () => { run.speedRank++ },
    },
    { cat: 'Skills', name: 'Shield Mastery', desc: 'Start every level with a shield', price: () => 180, state: () => (run.shieldRegen ? 'Learned' : null), buy: () => { run.shieldRegen = true } },
    { cat: 'Magic', name: 'Fireball', desc: 'Blasts the first mob down the corridor. 8s recharge', price: () => 200, state: () => (run.skills.fireball ? 'Learned' : null), buy: () => { run.skills.fireball = true } },
    { cat: 'Magic', name: 'Seek Stairwell', desc: 'Map points to the stairs for 8s. 30s recharge', price: () => 150, state: () => (run.skills.seek ? 'Learned' : null), buy: () => { run.skills.seek = true } },
    { cat: 'Magic', name: 'Protective Shell', desc: 'Bubble that repels mobs for 5s. 20s recharge', price: () => 180, state: () => (run.skills.shell ? 'Learned' : null), buy: () => { run.skills.shell = true } },
  ]
  function showShop() {
    state = 'shop'
    const rows: ShopRow[] = SHOP.map((it, index) => {
      const price = it.price()
      return {
        index,
        cat: it.cat,
        name: typeof it.name === 'function' ? it.name() : it.name,
        desc: typeof it.desc === 'function' ? it.desc() : it.desc,
        price,
        owned: it.state(),
        affordable: wallet >= price,
      }
    })
    onCard({ kind: 'shop', level, wallet, rows })
  }
  function buy(index: number) {
    const it = SHOP[index]
    if (state !== 'shop' || !it) return
    const p = it.price()
    if (it.state() || wallet < p) return
    // the name before buying: an upgrade changes the row's name
    const name = typeof it.name === 'function' ? it.name() : it.name
    wallet -= p
    it.buy()
    renderLives()
    syncAbilities()
    lastHud = ''
    showShop()
    toast(name, COLOURS.gold)
  }
  function nextLevel() {
    level++
    buildLevel()
    onCard(null)
    state = 'play'
    lastHud = ''
  }

  function spawnRock(x: number, z: number, y: number, s: number) {
    const m = new THREE.Mesh(A.rockGeo, A.rockMat)
    m.position.set(x, y, z)
    m.scale.setScalar(s)
    m.rotation.set(Math.random() * 3, Math.random() * 3, 0)
    scene.add(m)
    rocks.push({ m, vy: 0, s, life: 1.2 })
  }
  function clearRocks() {
    for (const r of rocks) scene.remove(r.m)
    rocks = []
  }

  // ---------- per-frame ----------
  function updatePlay(dt: number) {
    t += dt
    timeLeft -= dt
    if (timeLeft <= 0) {
      timeLeft = 0
      startCollapse()
      return
    }
    for (const k of TIMED) effects[k] = Math.max(0, effects[k] - dt)
    invuln = Math.max(0, invuln - dt)
    for (const k of ABIL_KINDS) cd[k] = Math.max(0, cd[k] - dt)
    // with auto-roll off, the ball goes only as fast as the player pushes
    drive = autoRoll ? 1 : easeThrottle(drive, throttle, dt)
    // a queued turn waits while the ball is held still, and runs out only while it rolls
    if (player.queue !== null) {
      player.queueT -= dt * drive
      if (player.queueT <= 0) player.queue = null
    }

    const p = player
    const px0 = p.x
    const pz0 = p.z
    const speed = 3.4 * T * (1 + 0.08 * run.speedRank) * (run.gear.cape ? 1.1 : 1) * (effects.turbo > 0 ? 1.9 : 1) * drive
    moveEntity(p, speed, dt, playerArrive)
    if (!playing()) return
    roll += Math.hypot(p.x - px0, p.z - pz0) / 0.55
    updateFireballs(dt)

    swingWeapon(dt)
    fireRanged(dt)
    const scared = effects.chomp > 0
    const shelled = effects.shell > 0
    for (const m of mobs) {
      if (m.dead > 0) {
        m.dead -= dt
        if (m.dead <= 0) {
          Object.assign(m, { tx: m.home.tx, ty: m.home.ty, x: m.home.tx * T, z: m.home.ty * T, target: null })
          m.group.visible = true
        }
        continue
      }
      moveEntity(m, (2.0 + level * 0.18) * T * MOB_KINDS[m.kind].speed * (scared ? 0.6 : 1), dt, mobArrive)
      const d = Math.hypot(m.x - p.x, m.z - p.z)
      if (shelled && !scared && d < T * 1.1 && m.lastD !== undefined && d < m.lastD) {
        reverse(m)
        fx.spawn('zap', (m.x + p.x) / 2, 0.7, (m.z + p.z) / 2, 0.8, ABIL.shell.color)
      }
      m.lastD = d
      if (d < 1.1) {
        if (scared) {
          killMob(m)
        } else if (shelled) {
          // bubble keeps you safe
        } else if (invuln <= 0) {
          reverse(m)
          fx.spawn('zap', p.x, 0.6, p.z, shield ? 1 : 0.8, shield ? PU.shield.color : COLOURS.danger)
          const hit = absorbHit({ lives, cracked, armour: run.armour, shield })
          ;({ lives, cracked, shield } = hit)
          renderLives()
          if (hit.result === 'shield') {
            invuln = 1.5
            toast('Shield broke', PU.shield.color)
          } else if (hit.result === 'crack') {
            invuln = 2
            toast('Clang! The armour took it', '#c9cbc6')
          } else {
            invuln = 2
            if (lives <= 0) {
              gameOver('caught')
              return
            }
            toast(lives === 1 ? 'Last life' : 'Ouch', COLOURS.danger)
          }
        }
      }
    }

    // coins
    const magR = effects.magnet > 0 ? T * 3 : run.gear.charm ? T * 1.3 : 0
    for (const c of coins) {
      if (!c.alive) continue
      const dx = p.x - c.x
      const dz = p.z - c.z
      const d = Math.hypot(dx, dz)
      if (d < 0.95) {
        c.alive = false
        addCoins(1)
        fx.spawn('pop', c.x, 0.65, c.z, 0.7)
        continue
      }
      if (d < magR) {
        const s = Math.min(d, 14 * dt)
        c.x += (dx / d) * s
        c.z += (dz / d) * s
      }
    }
    for (const u of pickups) {
      if (u.alive && Math.hypot(p.x - u.tx * T, p.z - u.ty * T) < 1.0) {
        u.alive = false
        u.group.visible = false
        fx.spawn('sparkle', u.tx * T, 0.8, u.ty * T, 1.1, BOX_COLOR[u.type])
        applyPickup(u.type)
      }
    }

    // low time pressure
    let shake = 0
    if (timeLeft < 15) {
      const f = 1 - timeLeft / 15
      hud.vig.style.opacity = (f * 0.6 * (0.7 + 0.3 * Math.sin(t * 8))).toFixed(3)
      shake = reduce ? 0 : f * 0.07
      rockTimer -= dt
      if (rockTimer <= 0) {
        rockTimer = 0.5 - f * 0.35
        spawnRock(p.x + (Math.random() - 0.5) * T * 1.5, p.z + (Math.random() - 0.5) * T * 1.5, WH + 1.5, 0.6 + Math.random())
      }
    }
    updateCamera(dt, shake)
    updateHud()
  }

  function updateCamera(dt: number, shake: number) {
    const p = player
    const ty = yawOf(p.dir)
    p.yaw = lerpAng(p.yaw, ty, 1 - Math.exp(-14 * dt))
    camYaw = lerpAng(camYaw, ty, 1 - Math.exp(-(reduce ? 20 : 6) * dt))
    orbPivot.position.set(p.x, 0.6, p.z)
    orbPivot.rotation.y = p.yaw
    orb.rotation.x = -roll
    orb.visible = invuln > 0 ? ((t * 12) | 0) % 2 === 0 : true
    const back = 3.2
    const up = 3.4
    const sx = shake ? (Math.random() - 0.5) * shake * 2 : 0
    const sy = shake ? (Math.random() - 0.5) * shake * 2 : 0
    camera.position.set(p.x + Math.sin(camYaw) * back + sx, up + sy, p.z + Math.cos(camYaw) * back)
    camera.lookAt(p.x - Math.sin(camYaw) * 2.6, 0.3, p.z - Math.cos(camYaw) * 2.6)
    orbParts.update(dt, {
      moving: !!player.target && drive > 0.05 && (state === 'play' || state === 'collapse'),
      shield,
      chomp: effects.chomp > 0,
      turbo: effects.turbo > 0,
      magnet: effects.magnet > 0,
      shell: effects.shell,
      cape: run.gear.cape,
      hat: run.gear.hat,
      charm: run.gear.charm,
      reduced: reduce,
    })
    pauldrons.visible = run.armour
    weapon.update(dt, { held: run.weapon, x: p.x, z: p.z, yaw: p.yaw, reduced: reduce })
    gun.update(dt, { held: run.ranged, x: p.x, z: p.z, yaw: p.yaw, reduced: reduce })
  }

  const tmp = new THREE.Object3D()
  function updateCommon(dt: number) {
    const time = performance.now() / 1000
    fx.update(dt)
    A.decorKit.update(dt, reduce)
    if (coinMesh && coinGlow) {
      const cm = coinMesh
      const gm = coinGlow
      camera.getWorldDirection(glowBack).multiplyScalar(0.34)
      coins.forEach((c, i) => {
        tmp.position.set(c.x, 0.75 + Math.sin(time * 2 + c.ph) * 0.06, c.z)
        tmp.rotation.set(0, time * 2.6 + c.ph, 0)
        tmp.scale.setScalar(c.alive ? 1 : 0)
        tmp.updateMatrix()
        cm.setMatrixAt(i, tmp.matrix)
        // the glow always faces the camera, so it reads even when the coin is edge-on,
        // and sits just behind the coin so it never lights the coin's own face
        tmp.quaternion.copy(camera.quaternion)
        tmp.position.add(glowBack)
        tmp.updateMatrix()
        gm.setMatrixAt(i, tmp.matrix)
      })
      cm.instanceMatrix.needsUpdate = true
      gm.instanceMatrix.needsUpdate = true
    }
    for (const u of pickups)
      if (u.alive) {
        // reduced motion: the box holds still, turned corner-on like the reference
        u.mesh.position.y = 0.8 + (reduce ? 0 : Math.sin(time * 2.4 + u.ph) * 0.1)
        u.mesh.rotation.set(0.32, reduce ? Math.PI / 4 : time * 1.2 + u.ph, 0)
        // the glow sits behind the box as the camera sees it, so it never washes over the front
        camera.getWorldDirection(u.glow.position).multiplyScalar(0.55)
        u.glow.position.y += u.mesh.position.y
      }

    // mob visuals
    const scared = effects.chomp > 0
    const flicker = scared && effects.chomp < 2 && ((time * 8) | 0) % 2 === 0
    const xray = effects.xray > 0
    for (const m of mobs) {
      if (!m.group.visible) continue
      m.yaw = lerpAng(m.yaw, yawOf(m.dir), 1 - Math.exp(-10 * dt))
      m.group.position.set(m.x, 0, m.z)
      m.group.rotation.y = m.yaw
      poseMob(m.parts, time, m.spin, scared, flicker, reduce)
      if (m.parts.mats[0].depthTest === xray) for (const mat of m.parts.mats) mat.depthTest = !xray
    }
    const targetOp = xray ? 0.16 : 1
    A.wallMat.opacity += (targetOp - A.wallMat.opacity) * Math.min(1, dt * 8)
    A.capMat.opacity = A.wallMat.opacity
    A.wallMat.depthWrite = A.capMat.depthWrite = A.wallMat.opacity > 0.95
    // wall dressing hangs on the walls, so it goes when they fade
    if (decor) decor.visible = A.wallMat.opacity > 0.6

    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i]
      const floorY = 0.2 * r.s
      if (r.m.position.y > floorY) {
        r.vy -= 30 * dt
        r.m.position.y = Math.max(floorY, r.m.position.y + r.vy * dt)
        r.m.rotation.x += dt * 4
      } else if (state !== 'collapse') {
        r.life -= dt
        if (r.life <= 0) {
          scene.remove(r.m)
          rocks.splice(i, 1)
        }
      }
    }
  }

  let lastHud = ''
  function updateHud() {
    const s = Math.ceil(timeLeft)
    const tt = timeLeft < 10 ? timeLeft.toFixed(1) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
    const key = wallet + '|' + tt
    if (key !== lastHud) {
      lastHud = key
      hud.coins.textContent = String(wallet)
      hud.timer.textContent = tt
      hud.timer.dataset.low = timeLeft < 15 ? 'true' : 'false'
    }
    for (const k of TIMED) {
      const on = effects[k] > 0
      hud.chips[k].hidden = !on
      if (on) hud.chipBars[k].style.width = ((effects[k] / PU[k].dur) * 100).toFixed(1) + '%'
    }
    for (const k of ABIL_KINDS) {
      if (!run.skills[k]) continue
      const f = cd[k] / ABIL[k].cd
      hud.abilities[k].style.setProperty('--p', f.toFixed(3))
      hud.abilities[k].dataset.cool = f > 0 ? 'true' : 'false'
    }
    drawMini()
  }

  function drawMini() {
    const c = mctx
    if (!c) return
    const S = MS
    const p = player
    const R = (effects.xray > 0 ? 9 : 4.6) + (run.gear.hat ? 1.5 : 0)
    const k = S / 2 / R
    const cx = p.x / T
    const cz = p.z / T
    c.clearRect(0, 0, S, S)
    c.fillStyle = '#15111f'
    c.fillRect(0, 0, S, S)
    c.save()
    c.translate(S / 2, S / 2)
    c.rotate(camYaw)
    const x0 = Math.floor(cx - R - 1)
    const x1 = Math.ceil(cx + R + 1)
    const y0 = Math.floor(cz - R - 1)
    const y1 = Math.ceil(cz + R + 1)
    c.fillStyle = '#4a3f66'
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (y < 0 || x < 0 || y >= n || x >= n || grid[y][x] === 1) c.fillRect((x - cx - 0.5) * k, (y - cz - 0.5) * k, k + 0.6, k + 0.6)
      }
    const inR = (x: number, z: number) => Math.abs(x - cx) <= R + 1 && Math.abs(z - cz) <= R + 1
    c.fillStyle = COLOURS.gold
    for (const co of coins)
      if (co.alive && inR(co.x / T, co.z / T)) {
        c.beginPath()
        c.arc((co.x / T - cx) * k, (co.z / T - cz) * k, 1.3, 0, TAU)
        c.fill()
      }
    for (const u of pickups)
      if (u.alive && inR(u.tx, u.ty)) {
        c.fillStyle = BOX_COLOR[u.type]
        c.beginPath()
        c.arc((u.tx - cx) * k, (u.ty - cz) * k, 3.2, 0, TAU)
        c.fill()
      }
    if (inR(stairs.tx, stairs.ty)) {
      c.fillStyle = COLOURS.exit
      c.shadowColor = COLOURS.exit
      c.shadowBlur = 8
      c.fillRect((stairs.tx - cx) * k - 4.5, (stairs.ty - cz) * k - 4.5, 9, 9)
      c.shadowBlur = 0
    }
    for (const m of mobs)
      if (m.dead <= 0 && inR(m.x / T, m.z / T)) {
        c.fillStyle = effects.chomp > 0 ? '#9fb0b6' : COLOURS.danger
        c.beginPath()
        c.arc((m.x / T - cx) * k, (m.z / T - cz) * k, 3.6, 0, TAU)
        c.fill()
      }
    c.restore()
    // player marker
    c.fillStyle = '#ffd43d'
    c.beginPath()
    c.moveTo(S / 2, S / 2 - 6)
    c.lineTo(S / 2 + 5, S / 2 + 5)
    c.lineTo(S / 2, S / 2 + 2)
    c.lineTo(S / 2 - 5, S / 2 + 5)
    c.closePath()
    c.fill()
    // compass
    if (effects.compass > 0) {
      const vx = stairs.tx - cx
      const vz = stairs.ty - cz
      const cs = Math.cos(camYaw)
      const sn = Math.sin(camYaw)
      const rx = vx * cs - vz * sn
      const rz = vx * sn + vz * cs
      const a = Math.atan2(rz, rx)
      const rr = S / 2 - 10
      c.save()
      c.translate(S / 2 + Math.cos(a) * rr, S / 2 + Math.sin(a) * rr)
      c.rotate(a)
      c.fillStyle = COLOURS.exit
      c.beginPath()
      c.moveTo(7, 0)
      c.lineTo(-5, 5)
      c.lineTo(-5, -5)
      c.closePath()
      c.fill()
      c.restore()
    }
  }

  function updateMenu() {
    const time = performance.now() / 1000
    const c = ((n - 1) * T) / 2
    const R = n * T * 0.55
    camera.position.set(c + Math.cos(time * 0.12) * R, n * 1.3, c + Math.sin(time * 0.12) * R)
    camera.lookAt(c, 0, c)
    orbPivot.position.set(player.x, 0.6, player.z)
  }

  function startCollapse() {
    state = 'collapse'
    collapseT = 0
    hud.vig.style.opacity = '0.8'
    const p = player
    for (let i = 0; i < 40; i++) spawnRock(p.x + (Math.random() - 0.5) * T * 2.2, p.z + (Math.random() - 0.5) * T * 2.2, 3 + Math.random() * 7, 2.5 + Math.random() * 3)
    toast('The corridors are caving in', COLOURS.danger)
  }
  function updateCollapse(dt: number) {
    collapseT += dt
    t += dt
    updateCamera(dt, reduce ? 0 : 0.25)
    hud.fade.style.opacity = Math.max(0, (collapseT - 0.9) / 1).toFixed(3)
    if (collapseT > 2) gameOver('buried')
  }

  // ---------- screens ----------
  function startGame() {
    hud.fade.style.opacity = '0'
    level = 1
    run = newRun()
    lives = run.maxLives
    shield = false
    cracked = false
    swingCd = shotCd = 0
    wallet = 0
    earned = 0
    for (const k of ABIL_KINDS) cd[k] = 0
    syncAbilities()
    buildLevel()
    onCard(null)
    state = 'play'
    lastHud = ''
    if (!hintShown) {
      hintShown = true
      const h = hud.hint
      h.hidden = false
      h.style.opacity = '1'
      later(() => (h.style.opacity = '0'), 7000)
    }
    requestWakeLock()
  }

  function requestWakeLock() {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } }
      nav.wakeLock
        ?.request('screen')
        .then((lock) => {
          if (disposed) lock.release().catch(() => {})
          else wakeLock = lock
        })
        .catch(() => {})
    } catch {
      // Not supported: the screen may dim, nothing more.
    }
  }

  function levelClear() {
    state = 'clear'
    const bonus = Math.ceil(timeLeft)
    const levelCoins = stats.coins
    addCoins(bonus)
    clearFireballs()
    onCard({ kind: 'clear', level, coins: levelCoins, kills: stats.kills, bonus, wallet, shopNext: level % 2 === 0 })
  }

  function gameOver(why: 'buried' | 'caught') {
    state = 'over'
    const isBest = earned > best
    if (isBest) {
      best = earned
      saveBest(best)
    }
    onCard({ kind: 'over', why, earned, level, best, isBest })
  }

  function pause() {
    if (state !== 'play') return
    state = 'paused'
    throttle = drive = 0
    onCard({ kind: 'paused', level, secs: Math.ceil(timeLeft) })
  }

  // ---------- start ----------
  buildLevel()
  hud.timer.textContent = ''
  drawMini()
  syncAbilities()
  onCard({ kind: 'menu' })

  // Dev server only (stripped from builds): open the shop with coins, to try gear without playing two floors.
  if (import.meta.env.DEV) {
    ;(globalThis as { __chomp?: unknown }).__chomp = {
      shop(coins = 1000) {
        wallet = coins
        showShop()
      },
      /** Where the ball is and how hard it is being driven. */
      where: () => ({ x: player.x, z: player.z, drive, throttle }),
    }
  }

  return {
    resize(w, h) {
      if (w <= 0 || h <= 0) return
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.fov = w < h ? 78 : 62
      camera.updateProjectionMatrix()
      const d = Math.min(window.devicePixelRatio || 1, 2)
      hud.mini.width = MS * d
      hud.mini.height = MS * d
      mctx?.setTransform(d, 0, 0, d, 0, 0)
      if (state !== 'play') drawMini()
    },
    frame(dt) {
      fog.far = state === 'menu' ? 140 : 28
      if (state === 'play') updatePlay(dt)
      else if (state === 'collapse') updateCollapse(dt)
      else if (state === 'menu') updateMenu()
      updateCommon(dt)
      renderer.render(scene, camera)
    },
    setReduced(r) {
      reduce = r
      fx.setReduced(r)
    },
    input,
    cast,
    pause,
    resume() {
      if (state !== 'paused') return
      onCard(null)
      state = 'play'
    },
    start() {
      if (state === 'menu' || state === 'over') startGame()
    },
    proceed() {
      if (state === 'shop') nextLevel()
      else if (state === 'clear') {
        if (level % 2 === 0) showShop()
        else nextLevel()
      }
    },
    buy,
    setAutoRoll(on) {
      autoRoll = on
      throttle = drive = 0
    },
    setThrottle(v) {
      throttle = Math.min(1, Math.max(0, v))
    },
    cardOpen: () => state !== 'play' && state !== 'collapse',
    setSkin: (id) => orbParts.setSkin(id),
    dispose() {
      disposed = true
      if (import.meta.env.DEV) delete (globalThis as { __chomp?: unknown }).__chomp
      for (const id of timers) window.clearTimeout(id)
      timers.clear()
      toastAnim?.cancel()
      wakeLock?.release().catch(() => {})
      clearRocks()
      clearFireballs()
      disposeLevel()
      // Everything left in the scene: the orb and its dressing.
      const mats = new Set<THREE.Material>()
      const geos = new Set<THREE.BufferGeometry>()
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (mesh.geometry) geos.add(mesh.geometry)
        const m = mesh.material
        if (Array.isArray(m)) m.forEach((x) => mats.add(x))
        else if (m) mats.add(m)
      })
      geos.forEach((g) => g.dispose())
      mats.forEach((m) => m.dispose())
      fx.dispose()
      orbParts.dispose()
      weapon.dispose()
      gun.dispose()
      A.dispose()
      scene.clear()
      renderer.dispose()
      // Hand the WebGL context back now; browsers allow only a handful at once.
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
