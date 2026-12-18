import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import * as THREE from 'three'
import { LumenPage, useHeroStage } from '../../hero/LumenPage'
import { useFrameLoop } from '../../hero/useFrameLoop'
import { generatePortrait, type PortraitData } from './portrait'
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders'
import styles from './particles.module.css'

const CONFIG = {
  /** Points drawn per CSS pixel of hero area, before clamping to the range below. */
  pointsPerPixel: 0.028,
  /** Fewest points drawn, on a small hero. */
  minPoints: 12000,
  /** Most points drawn, on a large hero. Also how many are generated up front. */
  maxPoints: 30000,
  /** Diameter of an average point in scene units (the head is about 2 tall). */
  pointSize: 0.021,
  /** Camera field of view, degrees. */
  fov: 30,
  /** Height of the scene the camera frames, in scene units. Smaller means a bigger portrait. */
  frameHeight: 3.3,
  /** Height the camera is centred on; below zero so the shoulders are in shot. */
  frameCentreY: -0.42,
  /** On wide heroes the portrait sits this fraction of the width right of centre. */
  wideShift: 0.2,
  /** On narrow heroes the portrait sits this fraction of the height below centre. */
  narrowDrop: 0.1,
  /** Reach of the cursor's push around its line of sight, in scene units. */
  cursorRadius: 0.44,
  /** How far points right under the cursor are pushed, in scene units. */
  cursorStrength: 0.36,
  /** Strength of the slower wake that follows the cursor, relative to the cursor itself. */
  trailStrength: 0.5,
  /** How fast the push follows the pointer, per second. Lower feels heavier. */
  cursorFollow: 14,
  /** How fast the wake follows the pointer, per second. */
  trailFollow: 3.2,
  /** Spring that switches the push on and off as the pointer enters and leaves; lightly underdamped so points overshoot a little on the way home. */
  springStiffness: 110,
  springDamping: 11,
  /** Most the head turns toward the cursor, radians: left-right and up-down. */
  turnYaw: 0.34,
  turnPitch: 0.18,
  /** How fast the head turns toward the cursor, per second. */
  turnFollow: 3,
  /** Resting turn of the head, radians, so it is not seen dead-on. */
  restYaw: -0.2,
  /** Idle sway of the head, radians, and how fast it cycles. */
  driftYaw: 0.045,
  driftSpeed: 0.35,
  /** Idle in-and-out shimmer of each point along its surface direction, scene units. */
  breathe: 0.007,
  /** Upper limit on device pixel ratio. */
  maxPixelRatio: 2,
}

const BACKGROUND =
  'radial-gradient(90% 85% at 70% 42%, #151b30 0%, #0a0c14 52%, #050507 100%)'

/** Generating the points takes a moment, so do it once per page load. */
let cachedPortrait: PortraitData | null = null
function portrait(): PortraitData {
  if (!cachedPortrait) cachedPortrait = generatePortrait(CONFIG.maxPoints)
  return cachedPortrait
}

interface Rig {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  dispose(): void
}

function createRig(container: HTMLElement): Rig {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  const geometry = new THREE.BufferGeometry()
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1 },
      uPointSize: { value: CONFIG.pointSize },
      uCursor: { value: new THREE.Vector3(0, 0, 10) },
      uTrail: { value: new THREE.Vector3(0, 0, 10) },
      uRayDir: { value: new THREE.Vector3(0, 0, -1) },
      uRadius: { value: CONFIG.cursorRadius },
      uStrength: { value: CONFIG.cursorStrength },
      uTrailStrength: { value: CONFIG.trailStrength },
      uPresence: { value: 0 },
      uBreathe: { value: CONFIG.breathe },
      uLight: { value: new THREE.Vector3(-0.47, 0.5, 0.73).normalize() },
      uRim: { value: new THREE.Vector3(0.82, 0.15, -0.45).normalize() },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // Premultiplied colour with only part of its alpha: brighter where points
    // pile up, but without burning out to white the way pure additive does.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  })
  const dispose = () => {
    geometry.dispose()
    material.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  try {
    renderer.setClearColor(0x000000, 0)
    canvas.style.display = 'block'
    container.appendChild(canvas)

    const data = portrait()
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3))
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(data.seeds, 1))
    geometry.setDrawRange(0, data.count)
    // The points move in the shader, so give culling a generous fixed bound.
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.6, 0), 3)

    const points = new THREE.Points(geometry, material)
    points.rotation.y = CONFIG.restYaw
    const scene = new THREE.Scene()
    scene.add(points)
    const camera = new THREE.PerspectiveCamera(CONFIG.fov, 1, 0.1, 100)
    return { renderer, scene, camera, points, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

function ParticleHero() {
  const stage = useHeroStage()
  const host = useRef<HTMLDivElement>(null)
  const rig = useRef<Rig | null>(null)
  const [failed, setFailed] = useState(false)

  const narrow = stage.width < 720 || stage.width / stage.height < 1.15

  /** Everything that changes frame to frame; kept out of React state on purpose. */
  const sim = useRef({
    /** Pointer in normalised device coordinates (-1 to 1, y up), and whether it is over the hero. */
    pointerX: 0,
    pointerY: 0,
    inside: false,
    /** Smoothed copies the shader is driven by. */
    cursorX: 0,
    cursorY: 0,
    trailX: 0,
    trailY: 0,
    /** Spring state for switching the push on and off. */
    presence: 0,
    presenceVelocity: 0,
    yaw: CONFIG.restYaw,
    pitch: 0,
    time: 0,
    /** Where the head's centre lands on screen, in normalised device coordinates. */
    headX: 0,
    headY: 0,
  })
  const scratch = useRef({
    near: new THREE.Vector3(),
    far: new THREE.Vector3(),
    inverse: new THREE.Matrix4(),
  })

  /** Turn a screen position into a line of sight in the head's own space. */
  const aim = (r: Rig, x: number, y: number, target: THREE.Vector3, direction: THREE.Vector3 | null) => {
    const { near, far, inverse } = scratch.current
    near.set(x, y, -1).unproject(r.camera)
    far.set(x, y, 1).unproject(r.camera)
    inverse.copy(r.points.matrixWorld).invert()
    near.applyMatrix4(inverse)
    far.applyMatrix4(inverse)
    far.sub(near).normalize()
    // Report the point where the line crosses a plane just behind the face.
    const t = Math.abs(far.z) > 1e-5 ? (0.3 - near.z) / far.z : 0
    target.copy(near).addScaledVector(far, t)
    if (direction) direction.copy(far)
  }

  /** Push the simulation state into the scene and draw it. */
  const draw = () => {
    const r = rig.current
    if (!r) return
    const s = sim.current
    const u = r.points.material.uniforms
    r.points.rotation.set(s.pitch, s.yaw, 0)
    r.points.updateMatrixWorld()
    aim(r, s.cursorX, s.cursorY, u.uCursor.value as THREE.Vector3, u.uRayDir.value as THREE.Vector3)
    aim(r, s.trailX, s.trailY, u.uTrail.value as THREE.Vector3, null)
    u.uPresence.value = s.presence
    u.uTime.value = s.time
    r.renderer.render(r.scene, r.camera)
  }

  // Build the scene once; tear everything down on unmount.
  useEffect(() => {
    const el = host.current
    if (!el) return
    let made: Rig
    try {
      made = createRig(el)
    } catch {
      setFailed(true)
      return
    }
    rig.current = made
    setFailed(false)
    return () => {
      made.dispose()
      if (rig.current === made) rig.current = null
    }
  }, [])

  // Fit to the hero, and draw one frame. With reduced motion this is the only frame.
  useEffect(() => {
    const r = rig.current
    if (!r) return
    const width = Math.max(1, stage.width)
    const height = Math.max(1, stage.height)
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxPixelRatio)
    r.renderer.setPixelRatio(dpr)
    r.renderer.setSize(width, height, true)

    const aspect = width / height
    const t = Math.tan(THREE.MathUtils.degToRad(CONFIG.fov) / 2)
    // Stand back far enough for the frame height, and for the head's width on narrow heroes.
    const distance = Math.max(CONFIG.frameHeight / (2 * t), 2.7 / (2 * t * aspect))
    r.camera.aspect = aspect
    r.camera.position.set(0, CONFIG.frameCentreY, distance)
    r.camera.lookAt(0, CONFIG.frameCentreY, 0)
    const shiftX = narrow ? 0 : CONFIG.wideShift * width
    const shiftY = narrow ? CONFIG.narrowDrop * height : 0
    r.camera.setViewOffset(width, height, -shiftX, -shiftY, width, height)
    r.camera.updateProjectionMatrix()
    r.camera.updateMatrixWorld()

    const uniforms = r.points.material.uniforms
    uniforms.uScale.value = (height * dpr) / (2 * t)
    const wanted = Math.round(width * height * CONFIG.pointsPerPixel)
    const total = r.points.geometry.getAttribute('position').count
    r.points.geometry.setDrawRange(0, Math.min(total, CONFIG.maxPoints, Math.max(CONFIG.minPoints, wanted)))

    const s = sim.current
    const centre = scratch.current.near.set(0, 0, 0).project(r.camera)
    s.headX = centre.x
    s.headY = centre.y
    if (stage.reduced) {
      // The still: head at rest, nothing pushed, no shimmer.
      s.inside = false
      s.presence = 0
      s.presenceVelocity = 0
      s.yaw = CONFIG.restYaw
      s.pitch = 0
      s.time = 0
    }
    if (!s.inside) {
      s.cursorX = s.trailX = s.pointerX = s.headX
      s.cursorY = s.trailY = s.pointerY = s.headY
    }
    draw()
    // `draw` reads only refs, so it is safe to leave out of the dependencies.
  }, [stage.width, stage.height, narrow, stage.reduced, stage.active, failed])

  useFrameLoop((dt) => {
    const s = sim.current
    s.time += dt

    const follow = 1 - Math.exp(-dt * CONFIG.cursorFollow)
    s.cursorX += (s.pointerX - s.cursorX) * follow
    s.cursorY += (s.pointerY - s.cursorY) * follow
    const trail = 1 - Math.exp(-dt * CONFIG.trailFollow)
    s.trailX += (s.pointerX - s.trailX) * trail
    s.trailY += (s.pointerY - s.trailY) * trail

    const goal = s.inside ? 1 : 0
    s.presenceVelocity += (CONFIG.springStiffness * (goal - s.presence) - CONFIG.springDamping * s.presenceVelocity) * dt
    s.presence += s.presenceVelocity * dt

    // The head looks toward the cursor, measured from where the head is on screen.
    const lookX = s.inside ? Math.max(-1, Math.min(1, s.pointerX - s.headX)) : 0
    const lookY = s.inside ? Math.max(-1, Math.min(1, s.pointerY - s.headY)) : 0
    const sway = s.time * CONFIG.driftSpeed
    const yawGoal = CONFIG.restYaw + lookX * CONFIG.turnYaw + Math.sin(sway) * CONFIG.driftYaw
    const pitchGoal = -lookY * CONFIG.turnPitch + Math.cos(sway * 0.7) * CONFIG.driftYaw * 0.4
    const turn = 1 - Math.exp(-dt * CONFIG.turnFollow)
    s.yaw += (yawGoal - s.yaw) * turn
    s.pitch += (pitchGoal - s.pitch) * turn

    draw()
  }, stage.active && !stage.reduced && !failed)

  const track = (event: ReactPointerEvent<HTMLDivElement>) => {
    const r = rig.current
    if (!r || stage.reduced) return
    const rect = r.renderer.domElement.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const s = sim.current
    s.pointerX = ((event.clientX - rect.left) / rect.width) * 2 - 1
    s.pointerY = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
    s.inside = true
  }
  const release = () => {
    sim.current.inside = false
  }

  const headlineSize = Math.max(30, Math.min(88, stage.width * (narrow ? 0.095 : 0.06)))

  return (
    <div
      className={styles.root}
      data-narrow={narrow ? 'true' : 'false'}
      onPointerMove={track}
      onPointerDown={track}
      onPointerLeave={release}
      onPointerCancel={release}
      onPointerUp={(event) => {
        // A lifted finger has left; a mouse is still hovering.
        if (event.pointerType !== 'mouse') release()
      }}
    >
      <div ref={host} className={styles.canvas} aria-hidden="true" />

      <div className={styles.copy}>
        <p className={styles.eyebrow}>Lumen · spatial design</p>
        <h1 className={styles.headline} style={{ fontSize: headlineSize }}>
          I design
          <br />
          in <em>3D.</em>
        </h1>
        <p className={styles.lede}>
          Faces, products and rooms, built point by point.
          {stage.reduced || failed ? '' : ' Move across the portrait.'}
        </p>
      </div>

      {failed && (
        <p className={styles.fallback} role="status">
          This effect needs WebGL, which is not available here.
        </p>
      )}
    </div>
  )
}

/** 5.4 Particle portrait: a head made of points that react to the cursor. */
export function ParticlePortrait() {
  return (
    <LumenPage effect="Particle portrait" trigger="cursor" tone="dark" scrollLength={0} background={BACKGROUND}>
      <ParticleHero />
    </LumenPage>
  )
}
