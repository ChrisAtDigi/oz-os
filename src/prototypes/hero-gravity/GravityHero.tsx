import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import Matter from 'matter-js'
import { LumenPage, useFrameLoop, useHeroStage } from '../../hero'
import type { PrototypeProps } from '../manifest'
import { LETTER_FAMILY, LETTER_WEIGHT, layoutWord } from './layout'
import styles from './gravity.module.css'

const WORD = 'GRAVITY'

const CONFIG = {
  /** Downward pull, in matter-js gravity units (1 is its "earth" default). */
  gravity: 1.5,
  /** Bounciness of a letter, 0 (dead) to 1 (perfectly elastic). */
  restitution: 0.32,
  /** Grip between letters, and between letters and the floor. */
  friction: 0.55,
  /** Air drag; higher makes letters fall and spin more lazily. */
  frictionAir: 0.011,
  /** Mass per area. Heavier letters shrug off the cursor more. */
  density: 0.0022,
  /** Corner rounding of each letter's collision box, as a fraction of its short side. */
  cornerRadius: 0.06,
  /** Fraction of the hero width the word takes when lined up in a row. */
  rowFill: 0.9,
  /** Tallest a letter may be, as a fraction of the hero height. */
  maxLetterHeight: 0.4,
  /** Gap between letters in the tidy row, in ems. */
  rowGap: 0.05,
  /** Vertical distance between one letter's start and the next, in ems, so they land one after another. */
  spawnStagger: 0.85,
  /** How far a letter may start to the side of its place in the row, as a fraction of hero width. */
  spawnScatter: 0.08,
  /** Largest starting tilt, in radians. */
  spawnTilt: 0.6,
  /** Largest starting spin, in radians per step. */
  spawnSpin: 0.05,
  /** Radius of the invisible puck under the cursor that shoves letters, in ems. */
  pusherRadius: 0.2,
  /** Fastest the puck may travel in one physics step, in px; stops it tunnelling through letters. */
  pusherMaxStep: 26,
  /** Pull of the spring that holds a grabbed letter to the cursor (0 to 1). */
  grabStiffness: 0.12,
  /** Damping of that spring; higher swings less. */
  grabDamping: 0.12,
  /** Top speed of a letter, in px per step; keeps a hard throw inside the walls. */
  maxSpeed: 46,
  /** Length of one physics step, in ms. Fixed, so the result does not depend on frame rate. */
  stepMs: 1000 / 120,
  /** Most physics steps run in one frame; beyond this the simulation slows down instead of spiralling. */
  maxSubSteps: 4,
  /** Thickness of the invisible walls and floor, in px. */
  wallThickness: 240,
  /** A letter slower than this (px per step) counts as resting. */
  restSpeed: 0.12,
  /** A letter spinning slower than this (radians per step) counts as resting. */
  restSpin: 0.004,
  /** Seconds everything must rest, with no cursor movement, before the loop stops. */
  restDelay: 0.8,
}

interface LetterState {
  x: number
  y: number
  angle: number
  vx: number
  vy: number
  spin: number
}

interface Carry {
  width: number
  height: number
  states: LetterState[]
}

interface Sim {
  engine: Matter.Engine
  letters: Matter.Body[]
  pusher: Matter.Body
  pusherLive: boolean
  grab: Matter.Constraint | null
  acc: number
  restFor: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const spread = (amount: number) => (Math.random() * 2 - 1) * amount

function GravityField() {
  const { width, height, active, reduced } = useHeroStage()
  const root = useRef<HTMLDivElement>(null)
  const letterEls = useRef<(HTMLDivElement | null)[]>([])
  const ring = useRef<HTMLDivElement>(null)
  const sim = useRef<Sim | null>(null)
  const carry = useRef<Carry | null>(null)
  const skipCarry = useRef(false)
  const pointer = useRef({ x: 0, y: 0, inside: false })
  const awakeRef = useRef(true)
  const [awake, setAwake] = useState(true)
  const [dropKey, setDropKey] = useState(0)
  const [grabbing, setGrabbing] = useState(false)

  const layout = useMemo(
    () => layoutWord(WORD, Math.max(1, width), Math.max(1, height), CONFIG.rowFill, CONFIG.maxLetterHeight, CONFIG.rowGap),
    [width, height]
  )

  const wake = useCallback(() => {
    if (awakeRef.current) return
    awakeRef.current = true
    setAwake(true)
  }, [])

  const paint = useCallback(() => {
    const s = sim.current
    if (!s) return
    s.letters.forEach((body, i) => {
      const el = letterEls.current[i]
      const box = layout.letters[i]
      if (!el || !box) return
      el.style.transform = `translate3d(${body.position.x - box.w / 2}px, ${body.position.y - box.h / 2}px, 0) rotate(${body.angle}rad)`
    })
    const el = ring.current
    if (el) {
      const r = layout.fontSize * CONFIG.pusherRadius
      el.style.opacity = s.pusherLive ? '1' : '0'
      if (s.pusherLive) {
        el.style.transform = `translate3d(${s.pusher.position.x - r}px, ${s.pusher.position.y - r}px, 0)`
      }
    }
  }, [layout])

  // Build the world. Rebuilt when the hero resizes (walls and letter sizes
  // follow it) and on "Drop again". Letters keep their place across a resize.
  useEffect(() => {
    if (reduced) {
      // One still frame: the word resting in a tidy row on the floor.
      layout.letters.forEach((box, i) => {
        const el = letterEls.current[i]
        if (el) el.style.transform = `translate3d(${box.restX - box.w / 2}px, ${box.restY - box.h / 2}px, 0)`
      })
      if (ring.current) ring.current.style.opacity = '0'
      carry.current = null
      return
    }

    const { Bodies, Body, Composite, Engine } = Matter
    const engine = Engine.create()
    engine.gravity.y = CONFIG.gravity

    const t = CONFIG.wallThickness
    const walls = [
      Bodies.rectangle(width / 2, height + t / 2, width + t * 2, t, { isStatic: true, friction: CONFIG.friction }),
      // Side walls run far above the hero so a letter thrown upwards comes back.
      Bodies.rectangle(-t / 2, -2 * height, t, 6 * height, { isStatic: true }),
      Bodies.rectangle(width + t / 2, -2 * height, t, 6 * height, { isStatic: true }),
    ]

    const kept = skipCarry.current ? null : carry.current
    skipCarry.current = false

    // Random order of arrival for a fresh drop.
    const order = layout.letters.map((_, i) => i)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }

    const letters = layout.letters.map((box, i) => {
      const body = Bodies.rectangle(0, 0, box.w, box.h, {
        restitution: CONFIG.restitution,
        friction: CONFIG.friction,
        frictionAir: CONFIG.frictionAir,
        density: CONFIG.density,
        chamfer: { radius: Math.min(box.w, box.h) * CONFIG.cornerRadius },
      })
      const prev = kept?.states[i]
      if (kept && prev) {
        Body.setPosition(body, {
          x: clamp((prev.x * width) / kept.width, box.w / 2, Math.max(box.w / 2, width - box.w / 2)),
          y: Math.min((prev.y * height) / kept.height, height - box.h / 2),
        })
        Body.setAngle(body, prev.angle)
        Body.setVelocity(body, { x: prev.vx, y: prev.vy })
        Body.setAngularVelocity(body, prev.spin)
      } else {
        Body.setPosition(body, {
          x: clamp(box.restX + spread(width * CONFIG.spawnScatter), box.w / 2, Math.max(box.w / 2, width - box.w / 2)),
          y: -box.h - order[i] * layout.fontSize * CONFIG.spawnStagger,
        })
        Body.setAngle(body, spread(CONFIG.spawnTilt))
        Body.setAngularVelocity(body, spread(CONFIG.spawnSpin))
      }
      return body
    })

    const pusher = Bodies.circle(-10000, -10000, layout.fontSize * CONFIG.pusherRadius, { isStatic: true })

    Composite.add(engine.world, [...walls, ...letters, pusher])
    sim.current = { engine, letters, pusher, pusherLive: false, grab: null, acc: 0, restFor: 0 }
    paint()
    wake()

    return () => {
      carry.current = {
        width,
        height,
        states: letters.map((b) => ({
          x: b.position.x,
          y: b.position.y,
          angle: b.angle,
          vx: b.velocity.x,
          vy: b.velocity.y,
          spin: b.angularVelocity,
        })),
      }
      sim.current = null
      setGrabbing(false)
      Composite.clear(engine.world, false, true)
      Engine.clear(engine)
    }
  }, [layout, width, height, reduced, dropKey, paint, wake])

  useFrameLoop((dt) => {
    const s = sim.current
    if (!s) return
    const { Body, Engine } = Matter
    const ptr = pointer.current

    s.acc = Math.min(s.acc + dt * 1000, CONFIG.stepMs * CONFIG.maxSubSteps)
    while (s.acc >= CONFIG.stepMs) {
      s.acc -= CONFIG.stepMs

      // The puck follows the cursor. Giving it a velocity as well as a
      // position is what lets it knock letters away instead of just nudging.
      if (ptr.inside && !s.grab) {
        if (!s.pusherLive) {
          Body.setPosition(s.pusher, { x: ptr.x, y: ptr.y })
          Body.setVelocity(s.pusher, { x: 0, y: 0 })
          s.pusherLive = true
        } else {
          let dx = ptr.x - s.pusher.position.x
          let dy = ptr.y - s.pusher.position.y
          const dist = Math.hypot(dx, dy)
          if (dist > CONFIG.pusherMaxStep) {
            dx *= CONFIG.pusherMaxStep / dist
            dy *= CONFIG.pusherMaxStep / dist
          }
          Body.setPosition(s.pusher, { x: s.pusher.position.x + dx, y: s.pusher.position.y + dy })
          Body.setVelocity(s.pusher, { x: dx, y: dy })
        }
      } else if (s.pusherLive) {
        Body.setPosition(s.pusher, { x: -10000, y: -10000 })
        Body.setVelocity(s.pusher, { x: 0, y: 0 })
        s.pusherLive = false
      }

      Engine.update(s.engine, CONFIG.stepMs)

      for (const body of s.letters) {
        if (body.speed > CONFIG.maxSpeed) {
          const k = CONFIG.maxSpeed / body.speed
          Body.setVelocity(body, { x: body.velocity.x * k, y: body.velocity.y * k })
        }
      }
    }

    paint()

    // Once the pile has settled and the cursor is still, stop the loop.
    const busy =
      s.grab !== null ||
      s.letters.some((b) => b.speed > CONFIG.restSpeed || Math.abs(b.angularVelocity) > CONFIG.restSpin)
    s.restFor = busy ? 0 : s.restFor + dt
    if (s.restFor > CONFIG.restDelay) {
      s.restFor = 0
      awakeRef.current = false
      setAwake(false)
    }
  }, active && !reduced && awake)

  const locate = (e: ReactPointerEvent) => {
    const rect = root.current?.getBoundingClientRect()
    if (!rect) return null
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const release = () => {
    const s = sim.current
    if (s?.grab) {
      Matter.Composite.remove(s.engine.world, s.grab)
      s.grab = null
    }
    setGrabbing(false)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = locate(e)
    const s = sim.current
    if (!p || !s) return
    pointer.current = { x: p.x, y: p.y, inside: true }
    if (s.grab) {
      s.grab.pointA.x = clamp(p.x, 0, width)
      s.grab.pointA.y = clamp(p.y, -height, height)
    }
    s.restFor = 0
    wake()
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.target instanceof Element && e.target.closest('button')) return
    const p = locate(e)
    const s = sim.current
    if (!p || !s || s.grab) return
    pointer.current = { x: p.x, y: p.y, inside: true }
    const hit = Matter.Query.point(s.letters, p)[0]
    if (!hit) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    s.grab = Matter.Constraint.create({
      pointA: { x: p.x, y: p.y },
      bodyB: hit,
      pointB: { x: p.x - hit.position.x, y: p.y - hit.position.y },
      length: 0,
      stiffness: CONFIG.grabStiffness,
      damping: CONFIG.grabDamping,
    })
    Matter.Composite.add(s.engine.world, s.grab)
    setGrabbing(true)
    wake()
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    release()
    // A finger that lifts is gone; a mouse is still hovering.
    if (e.pointerType !== 'mouse') pointer.current.inside = false
    wake()
  }

  const onPointerLeave = () => {
    pointer.current.inside = false
    if (sim.current) sim.current.restFor = 0
    wake()
  }

  const dropAgain = () => {
    skipCarry.current = true
    setDropKey((k) => k + 1)
  }

  const ringSize = layout.fontSize * CONFIG.pusherRadius * 2

  return (
    <div
      ref={root}
      className={`${styles.field} ${grabbing ? styles.grabbing : ''}`}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerLeave}
    >
      <p className={styles.copy}>
        Type with real weight.
        <span>{reduced ? 'Motion is reduced, so the letters are already at rest.' : 'Shove it, grab it, throw it across the room.'}</span>
      </p>

      <h1 className={styles.srOnly}>{WORD}</h1>

      <div className={styles.letters} aria-hidden="true">
        {layout.letters.map((box, i) => (
          <div
            key={i}
            ref={(el) => {
              letterEls.current[i] = el
            }}
            className={styles.letter}
            style={{ width: box.w, height: box.h }}
          >
            <svg width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`}>
              <text
                x={box.originX}
                y={box.originY}
                fontSize={layout.fontSize}
                fontWeight={LETTER_WEIGHT}
                style={{ fontFamily: LETTER_FAMILY }}
              >
                {box.char}
              </text>
            </svg>
          </div>
        ))}
        <div ref={ring} className={styles.ring} style={{ width: ringSize, height: ringSize }} />
      </div>

      <button type="button" className={styles.drop} onClick={dropAgain} disabled={reduced}>
        <span aria-hidden="true">↓</span> Drop again
      </button>
    </div>
  )
}

export function GravityHero(_props: PrototypeProps) {
  return (
    <LumenPage effect="Gravity headline" trigger="on load + cursor" tone="light" background="#c8f31d">
      <GravityField />
    </LumenPage>
  )
}
