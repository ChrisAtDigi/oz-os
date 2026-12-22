import * as THREE from 'three'
import { TAU } from '../config'
import { ADD, glowMat } from './assets'
import { paintSkin, skinById, type SkinId } from './skins'

/*
 * Light levels. three now lights physically (r155+) and manages colour, where
 * the original ran on r128's legacy lights (1.7 and 2.1 with a soft linear
 * fade). These use inverse-square falloff, tuned by eye so the warm glow
 * covers the same few cells and the maze stays dark violet.
 */
export const LIGHT = {
  orb: { intensity: 16, distance: 15 },
  orbHat: { intensity: 24, distance: 22 },
}

/*
 * The Galaxy skin is a window, not a paint job. Its fragment shader looks
 * through the ball into a sky that is fixed to the world: the view ray is bent
 * as if through glass at three depths, so the far nebula, the mid stars and
 * the near stars slide past each other as the ball rolls and the camera moves.
 * The ball spins; the sky inside it does not.
 */
const GALAXY_GLSL = /* glsl */ `
uniform float uGalaxy;
uniform float uTime;
uniform float uBoost;
uniform vec3 uPos;
float gHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float gNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(gHash(i), gHash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(gHash(i + vec3(0.0, 1.0, 0.0)), gHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(gHash(i + vec3(0.0, 0.0, 1.0)), gHash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(gHash(i + vec3(0.0, 1.0, 1.0)), gHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
float gFbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * gNoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return v;
}
// one layer of stars: a few cells of a 3D grid hold a star each
vec3 gStars(vec3 d, float scale, float density, float size) {
  vec3 p = d * scale;
  vec3 c = floor(p);
  vec3 f = fract(p);
  float h = gHash(c);
  if (h > density) return vec3(0.0);
  vec3 at = vec3(gHash(c + 3.1), gHash(c + 7.7), gHash(c + 1.3)) * 0.6 + 0.2;
  float r = length(f - at);
  float twinkle = 0.65 + 0.35 * sin(uTime * (1.5 + h * 9.0) + h * 40.0);
  float core = smoothstep(size, 0.0, r);
  float halo = smoothstep(size * 4.0, 0.0, r) * 0.25;
  vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.82, 0.7), gHash(c + 5.5));
  return tint * (core + halo) * twinkle;
}
vec3 galaxyColour(vec3 I, vec3 N) {
  // the view ray bent through the glass, more for nearer layers, turned into world space
  vec3 far = normalize((vec4(-I - N * 0.7, 0.0) * viewMatrix).xyz);
  vec3 mid = normalize((vec4(-I - N * 1.1, 0.0) * viewMatrix).xyz);
  vec3 near = normalize((vec4(-I - N * 1.8, 0.0) * viewMatrix).xyz);
  // the whole sky turns, slowly
  float a = uTime * 0.05;
  mat2 spin = mat2(cos(a), -sin(a), sin(a), cos(a));
  far.xz = spin * far.xz;
  mid.xz = spin * mid.xz;
  near.xz = spin * near.xz;
  // a tilted milky band with a bright heart
  vec3 bandN = normalize(vec3(0.9, 0.25, 0.4));
  float band = exp(-pow(dot(far, bandN) * 3.0, 2.0));
  vec3 q = far * 6.0 + uPos * 0.01;
  float n = gFbm(q + vec3(0.0, uTime * 0.02, 0.0));
  float m = gFbm(q * 1.7 + vec3(5.2, 1.3, 8.4));
  vec3 col = vec3(0.012, 0.008, 0.04);
  col += mix(vec3(0.32, 0.06, 0.5), vec3(0.95, 0.25, 0.55), m) * smoothstep(0.42, 0.9, n) * (0.25 + band * 1.6);
  col += vec3(0.08, 0.25, 0.75) * pow(gFbm(q * 0.8 + 11.0), 4.0) * 0.9;
  // dust lanes cut dark threads through the band
  col *= 1.0 - smoothstep(0.55, 0.75, gFbm(q * 3.1 + 2.0)) * band * 0.75;
  float heart = pow(max(dot(far, normalize(vec3(0.15, -0.85, -0.5))), 0.0), 10.0);
  col += vec3(1.0, 0.8, 0.6) * heart * band * 2.2;
  // stars at three depths, each drifting its own amount as the ball travels
  col += gStars(far + uPos * 0.002, 30.0, 0.3, 0.1) * 0.8;
  col += gStars(mid + uPos * 0.008, 16.0, 0.2, 0.09) * (0.9 + band);
  col += gStars(near + uPos * 0.025, 8.0, 0.12, 0.07) * 1.6;
  // a thin bright rim where the glass turns away
  float rim = pow(1.0 - max(dot(I, N), 0.0), 3.0);
  col += vec3(0.45, 0.35, 1.0) * rim * 0.35;
  return col;
}
`

/** What the orb needs to know each frame to dress itself. */
export interface OrbLook {
  moving: boolean
  shield: boolean
  chomp: boolean
  turbo: boolean
  magnet: boolean
  /** Seconds of shell left; 0 for none. */
  shell: number
  cape: boolean
  hat: boolean
  charm: boolean
  reduced: boolean
}

/** The player's orb, its lamp, and everything power-ups and gear add to it. */
export function createOrb(orbTex: THREE.Texture) {
  const pivot = new THREE.Group()
  const orbMat = new THREE.MeshStandardMaterial({ map: orbTex, emissive: 0xffb400, emissiveIntensity: 0.45, roughness: 0.4 })
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 20), orbMat)
  pivot.add(orb)
  // the galaxy window, off until the Galaxy skin is worn
  const galaxy = { uGalaxy: { value: 0 }, uTime: { value: 0 }, uBoost: { value: 1 }, uPos: { value: new THREE.Vector3() } }
  orbMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, galaxy)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GALAXY_GLSL}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uGalaxy > 0.5) {
          vec3 gI = normalize(vViewPosition);
          vec3 gN = normalize(normal);
          totalEmissiveRadiance = galaxyColour(gI, gN) * uBoost;
          diffuseColor.rgb *= 0.06;
        }`,
      )
  }
  orbMat.customProgramCacheKey = () => 'chomp-orb-galaxy'
  const light = new THREE.PointLight(0xffc94a, LIGHT.orb.intensity, LIGHT.orb.distance, 2)
  light.position.set(0, 1.3, 0)
  pivot.add(light)

  // the ball's look: Classic uses the texture it was made with; any other skin paints its own maps
  let baseGlow = 0.45
  let skinMaps: THREE.Texture[] = []
  const toTex = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }
  /** Re-dress the ball in a skin: colour, glow, shine and the tint of the lamp it carries. */
  const setSkin = (id: SkinId) => {
    const skin = skinById(id)
    for (const t of skinMaps) t.dispose()
    skinMaps = []
    orbMat.bumpMap = null
    if (skin.id === 'classic') {
      orbMat.map = orbTex
      orbMat.emissiveMap = null
    } else {
      const { color, glow, height } = paintSkin(skin.id)
      const map = toTex(color)
      const glowMap = glow ? toTex(glow) : null
      skinMaps = glowMap ? [map, glowMap] : [map]
      orbMat.map = map
      orbMat.emissiveMap = glowMap ?? map
      if (height) {
        // the height map is data, not colour
        const bump = new THREE.CanvasTexture(height)
        bump.colorSpace = THREE.NoColorSpace
        bump.anisotropy = 4
        skinMaps.push(bump)
        orbMat.bumpMap = bump
        orbMat.bumpScale = skin.bump
      }
    }
    galaxy.uGalaxy.value = skin.shader === 'galaxy' ? 1 : 0
    orbMat.emissive.setHex(skin.emissive)
    orbMat.roughness = skin.roughness
    orbMat.metalness = skin.metalness
    baseGlow = skin.glow
    orbMat.emissiveIntensity = baseGlow
    orbMat.needsUpdate = true
    light.color.setHex(skin.lamp)
  }

  // shield: glowing barrier
  const shield = new THREE.Group()
  shield.add(new THREE.Mesh(new THREE.SphereGeometry(0.86, 28, 18), glowMat(0x8fb2ff, 0.16)))
  shield.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), glowMat(0xb8ccff, 0.5, { wireframe: true })))
  shield.visible = false
  pivot.add(shield)

  // chomp: spikes that grow out of the rolling ball
  const spikes = new THREE.Group()
  const spikeG = new THREE.ConeGeometry(0.09, 0.38, 6)
  spikeG.translate(0, 0.19, 0)
  const spikeM = new THREE.MeshStandardMaterial({ color: 0xf2eeff, emissive: 0xff3d6e, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.3 })
  const UP = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < 18; i++) {
    const y = 1 - (2 * (i + 0.5)) / 18
    const r = Math.sqrt(1 - y * y)
    const ph = i * 2.39996
    const v = new THREE.Vector3(Math.cos(ph) * r, y, Math.sin(ph) * r)
    const c = new THREE.Mesh(spikeG, spikeM)
    c.position.copy(v).multiplyScalar(0.5)
    c.quaternion.setFromUnitVectors(UP, v)
    spikes.add(c)
  }
  spikes.scale.setScalar(0.001)
  spikes.visible = false
  orb.add(spikes)

  // turbo: yellow speed streaks and crackling bolts trailing behind
  const speed = new THREE.Group()
  speed.visible = false
  pivot.add(speed)
  const streakM = glowMat(0xffe14d, 0.85)
  const streakG = new THREE.BoxGeometry(0.035, 0.035, 1)
  const resetStreak = (s: THREE.Object3D, z?: number) => {
    s.position.set((Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 1.1, z !== undefined ? z : 0.3 + Math.random() * 2.6)
    s.scale.z = 0.6 + Math.random() * 1.3
  }
  const streaks: THREE.Mesh[] = []
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Mesh(streakG, streakM)
    resetStreak(s)
    speed.add(s)
    streaks.push(s)
  }
  const boltM = new THREE.LineBasicMaterial({ color: 0xfff6a0, transparent: true, opacity: 0.95, blending: ADD, depthWrite: false })
  const bolts = [0, 1, 2].map(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3))
    const l = new THREE.Line(g, boltM)
    speed.add(l)
    return l
  })
  const zap = (l: THREE.Line) => {
    const a = l.geometry.attributes.position as THREE.BufferAttribute
    let x = (Math.random() - 0.5) * 0.9
    let y = (Math.random() - 0.5) * 0.9
    let z = 0.35
    for (let i = 0; i < 8; i++) {
      a.setXYZ(i, x, y, z)
      x += (Math.random() - 0.5) * 0.5
      y += (Math.random() - 0.5) * 0.5
      z += 0.25 + Math.random() * 0.2
    }
    a.needsUpdate = true
  }
  let zapT = 0

  // magnet: spinning ring
  const magnet = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.025, 8, 40), glowMat(0xc77dff, 0.85))
  magnet.visible = false
  pivot.add(magnet)

  // protective shell: big bubble
  const shellFill = glowMat(0x7ff0ff, 0.1)
  const shellWire = glowMat(0x7ff0ff, 0.45, { wireframe: true })
  const shell = new THREE.Group()
  shell.add(new THREE.Mesh(new THREE.SphereGeometry(1.7, 28, 18), shellFill))
  shell.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), shellWire))
  shell.visible = false
  pivot.add(shell)

  // gear: cape. A curved cloak round the back of the ball, pinned to a gold
  // collar just outside it. Each frame the cloth bends towards a resting drape
  // or, when rolling, streams out behind; any point that would end up inside
  // the ball is pushed back out to its surface, so it can never clip through.
  const BALL = 0.55
  const CLEAR = BALL + 0.05
  const COLS = 10
  const ROWS = 8
  const capeG = new THREE.PlaneGeometry(1, 1, COLS, ROWS)
  const capeRest: THREE.Vector3[] = []
  {
    const pos = capeG.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5 // 0..1 across
      const v = 0.5 - pos.getY(i) // 0 at the collar, 1 at the hem
      const ang = (u - 0.5) * Math.PI * 0.8 // wraps the back of the ball, leaving its sides showing, centred on the back (+z)
      const y = 0.36 - v * 0.75
      const r = Math.max(Math.sqrt(Math.max(0, CLEAR * CLEAR - y * y)), 0.46 + v * 0.16)
      capeRest.push(new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r))
    }
  }
  const capeMat = new THREE.MeshStandardMaterial({ color: 0xb3263a, emissive: 0x3a0610, side: THREE.DoubleSide, roughness: 0.8 })
  const cape = new THREE.Mesh(capeG, capeMat)
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.035, 8, 24, Math.PI * 0.9),
    new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.6, roughness: 0.3, emissive: 0x7a4a00, emissiveIntensity: 0.6 }),
  )
  collar.rotation.set(Math.PI / 2, 0, Math.PI * 0.05)
  collar.position.y = 0.36
  const capeRig = new THREE.Group()
  capeRig.add(cape, collar)
  capeRig.visible = false
  pivot.add(capeRig)
  let capeStream = 0
  const cp = new THREE.Vector3()

  // gear: miner's hat with lamp
  const hat = new THREE.Group()
  const hatM = new THREE.MeshStandardMaterial({ color: 0xd9d2c3, roughness: 0.5 })
  hat.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, TAU, 0, Math.PI / 2), hatM))
  hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.035, 24), hatM))
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.1, 12), new THREE.MeshBasicMaterial({ color: 0xfff3c0 }))
  lamp.rotation.x = Math.PI / 2
  lamp.position.set(0, 0.18, -0.34)
  hat.add(lamp)
  hat.position.y = 0.44
  hat.visible = false
  pivot.add(hat)

  // gear: coin charm orbiting the ball
  const charm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.6, roughness: 0.3, emissive: 0x7a4a00, emissiveIntensity: 0.9 }),
  )
  charm.visible = false
  pivot.add(charm)

  /** Animate the power-up and gear dressing for this frame. */
  const update = (dt: number, look: OrbLook) => {
    const time = performance.now() / 1000
    if (!look.reduced) galaxy.uTime.value += dt
    galaxy.uPos.value.copy(pivot.position)
    shield.visible = look.shield
    if (look.shield) {
      shield.scale.setScalar(1 + Math.sin(time * 4) * 0.035)
      shield.rotation.y = time * 0.6
      shield.rotation.x = time * 0.3
    }
    const want = look.chomp ? 1 : 0
    const cur = spikes.scale.x
    const nx = cur + (want - cur) * Math.min(1, dt * 12)
    spikes.scale.setScalar(Math.max(0.001, nx))
    spikes.visible = nx > 0.02

    const fast = look.turbo && look.moving
    speed.visible = fast
    if (fast) {
      for (const s of streaks) {
        s.position.z += dt * (look.reduced ? 3 : 10)
        if (s.position.z > 3.2) resetStreak(s, 0.3)
      }
      zapT -= dt
      if (zapT <= 0) {
        zapT = look.reduced ? 0.3 : 0.06
        bolts.forEach(zap)
      }
    }
    orbMat.emissiveIntensity = fast ? baseGlow * 1.9 : baseGlow
    galaxy.uBoost.value = fast ? 1.6 : 1

    magnet.visible = look.magnet
    if (look.magnet) {
      magnet.rotation.set(Math.PI / 2 + Math.sin(time * 2) * 0.4, time * 2, 0)
      magnet.scale.setScalar(1 + Math.sin(time * 6) * 0.06)
    }

    shell.visible = look.shell > 0
    if (shell.visible) {
      shell.rotation.y = -time * 0.8
      const fade = Math.min(1, look.shell * 2)
      shellWire.opacity = 0.45 * fade
      shellFill.opacity = 0.1 * fade
    }

    capeRig.visible = look.cape
    if (look.cape) {
      // how far the cape streams out behind: none at rest, more at turbo
      const want = look.moving ? (look.turbo ? 1 : 0.75) : 0
      capeStream += (want - capeStream) * Math.min(1, dt * 5)
      const pos = capeG.attributes.position as THREE.BufferAttribute
      const amp = look.reduced ? 0 : look.moving ? 0.07 : 0.025
      const sp = look.moving ? 12 : 3
      for (let i = 0; i < pos.count; i++) {
        const rest = capeRest[i]
        const v = (0.36 - rest.y) / 0.75
        cp.copy(rest)
        // stream back and lift, more towards the hem
        cp.z += capeStream * v * 0.9
        cp.y += capeStream * v * v * 0.55
        cp.z += Math.sin(time * sp + v * 5 + rest.x * 3) * amp * v
        // keep it outside the ball and above the floor
        const d = cp.length()
        if (d < CLEAR) cp.multiplyScalar(CLEAR / d)
        if (cp.y < -BALL + 0.04) cp.y = -BALL + 0.04
        pos.setXYZ(i, cp.x, cp.y, cp.z)
      }
      pos.needsUpdate = true
      capeG.computeVertexNormals()
    }
    hat.visible = look.hat
    charm.visible = look.charm
    if (look.charm) {
      charm.position.set(Math.cos(time * 2.2) * 0.95, 0.35 + Math.sin(time * 3) * 0.1, Math.sin(time * 2.2) * 0.95)
      charm.rotation.y = time * 4
    }
    const l = look.hat ? LIGHT.orbHat : LIGHT.orb
    light.distance = l.distance
    light.intensity = l.intensity
  }

  const dispose = () => {
    for (const t of skinMaps) t.dispose()
    skinMaps = []
  }

  return { pivot, orb, update, setSkin, dispose }
}
