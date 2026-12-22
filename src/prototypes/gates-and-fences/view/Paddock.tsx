import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ANIMAL_COLOURS, ANIMAL_POINTS, BOB_MS, FARMER_COLOURS, FENCE_POP_FROM, MIN_CELL_PX, type FarmerColour } from '../config'
import { allGaps, gapKey, type Game, type Gap, type Player } from '../core/board'
import { gapMid, type Layout } from '../core/geometry'
import { useMotion } from '../../../motion'
import { Animal } from './Animal'
import styles from '../gates.module.css'

const TINT_OPACITY = 0.25
const PEN_INSET = 4
const POST_FRACTION = 0.07
const FENCE_FRACTION = 0.09
const HIT_MIN_PX = 44
const FLOAT_RISE_PX = 28
const POINTS_FRACTION = 0.3
const ANIMAL_FRACTION = 0.7

const gapEnds = (l: Layout, g: Gap) => {
  const x = l.x0 + g.c * l.cell
  const y = l.y0 + g.r * l.cell
  return g.dir === 'h' ? { x1: x, y1: y, x2: x + l.cell, y2: y } : { x1: x, y1: y, x2: x, y2: y + l.cell }
}

/** "Fence between posts 1,2 and 1,3": 1-based (row, column) of the two end posts. */
const gapLabel = (g: Gap) => {
  const a = `${g.r + 1},${g.c + 1}`
  const b = g.dir === 'h' ? `${g.r + 1},${g.c + 2}` : `${g.r + 2},${g.c + 1}`
  return `Fence between posts ${a} and ${b}`
}

function GateMark({ l, g, colour }: { l: Layout; g: Gap; colour: string }) {
  const { x1, y1, x2, y2 } = gapEnds(l, g)
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const w = l.cell * FENCE_FRACTION
  const horizontal = g.dir === 'h'
  const dx = horizontal ? l.cell * 0.28 : 0
  const dy = horizontal ? 0 : l.cell * 0.28
  const across = horizontal ? { x: 0, y: w * 1.1 } : { x: w * 1.1, y: 0 }
  return (
    <g data-gate="true">
      <line className={styles.fence} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ANIMAL_COLOURS.outline} strokeWidth={w + 4} />
      <line className={styles.fence} x1={x1} y1={y1} x2={x2} y2={y2} stroke={colour} strokeWidth={w} />
      <line
        className={styles.fence}
        x1={mx - dx}
        y1={my - dy}
        x2={mx + dx}
        y2={my + dy}
        stroke={ANIMAL_COLOURS.wool}
        strokeWidth={w * 0.5}
      />
      <circle cx={mx + across.x} cy={my + across.y} r={w * 0.55} fill={ANIMAL_COLOURS.gooseGold} stroke={ANIMAL_COLOURS.outline} strokeWidth={2} />
    </g>
  )
}

export function Paddock(p: {
  game: Game
  layout: Layout
  colours: [FarmerColour, FarmerColour]
  ghost: Gap | null
  ghostBy: Player
  focus: Gap | null
  lastClosed: number[]
  reduced: boolean
  animate: boolean
  /** Drawn over the posts and under the focus ring and tap areas (the farmers). */
  children?: ReactNode
}) {
  const { t, timeScale } = useMotion()
  const { game: g, layout: l } = p
  const c = [FARMER_COLOURS[p.colours[0]], FARMER_COLOURS[p.colours[1]]]
  const w = l.cell * FENCE_FRACTION
  const hit = Math.max(HIT_MIN_PX, MIN_CELL_PX * 0.8)
  const side = l.cell * g.n
  const fade = t.fast
  const posts: { r: number; c: number }[] = []
  for (let r = 0; r <= g.n; r++) for (let cc = 0; cc <= g.n; cc++) posts.push({ r, c: cc })

  return (
    <svg
      className={styles.paddock}
      role="group"
      aria-label="Paddock"
      style={{ ['--gf-bob-ms' as string]: `${BOB_MS * timeScale}ms` }}
    >
      <defs>
        <pattern id="gf-dots" width={10} height={10} patternUnits="userSpaceOnUse">
          <circle cx={5} cy={5} r={1.8} fill={c[0]} opacity={0.55} />
        </pattern>
        <pattern id="gf-stripes" width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={8} height={2.4} fill={c[1]} opacity={0.5} />
        </pattern>
      </defs>
      <rect className={styles.ground} x={l.x0} y={l.y0} width={side} height={side} rx={l.cell * 0.12} />

      {g.owners.map((owner, i) => {
        const r = Math.floor(i / g.n)
        const cc = i % g.n
        const x = l.x0 + cc * l.cell
        const y = l.y0 + r * l.cell
        if (owner === null) return null
        return (
          <motion.g key={`pen${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={fade} data-owner={owner}>
            <rect x={x + PEN_INSET} y={y + PEN_INSET} width={l.cell - 2 * PEN_INSET} height={l.cell - 2 * PEN_INSET} rx={l.cell * 0.14} fill={c[owner]} opacity={TINT_OPACITY} />
            <rect x={x + PEN_INSET} y={y + PEN_INSET} width={l.cell - 2 * PEN_INSET} height={l.cell - 2 * PEN_INSET} rx={l.cell * 0.14} fill={owner === 0 ? 'url(#gf-dots)' : 'url(#gf-stripes)'} />
          </motion.g>
        )
      })}

      {g.animals.map((kind, i) => {
        const r = Math.floor(i / g.n)
        const cc = i % g.n
        const closed = p.lastClosed.includes(i)
        const cx = l.x0 + (cc + 0.5) * l.cell
        const cy = l.y0 + (r + 0.5) * l.cell
        return (
          <g key={`an${i}`}>
            <Animal kind={kind} x={cx} y={cy} size={l.cell * ANIMAL_FRACTION} hop={closed && p.animate} idle={p.animate} reduced={p.reduced} />
            {closed && !p.reduced && p.animate && (
              <motion.text
                className={styles.points}
                x={cx}
                y={cy - l.cell * 0.2}
                fontSize={l.cell * POINTS_FRACTION}
                initial={{ y: 0, opacity: 1 }}
                animate={{ y: -FLOAT_RISE_PX, opacity: 0 }}
                transition={t.slow}
              >
                +{ANIMAL_POINTS[kind]}
              </motion.text>
            )}
          </g>
        )
      })}

      {allGaps(g.n).map((gap) => {
        const key = gapKey(gap)
        const fence = g.fences[key]
        if (!fence) return null
        const e = gapEnds(l, gap)
        return (
          <motion.g
            key={`f${key}`}
            style={{ originX: 0.5, originY: 0.5 }}
            initial={p.reduced ? { opacity: 0 } : { opacity: 0, scale: FENCE_POP_FROM }}
            animate={p.reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            transition={p.reduced ? t.fast : { opacity: t.fast, scale: t.spring.bouncy }}
          >
            {fence.gate ? (
              <GateMark l={l} g={gap} colour={c[fence.by]} />
            ) : (
              <>
                <line className={styles.fence} {...e} stroke={ANIMAL_COLOURS.outline} strokeWidth={w + 4} />
                <line className={styles.fence} {...e} stroke="var(--color-text)" strokeWidth={w} />
              </>
            )}
          </motion.g>
        )
      })}

      {p.ghost && (
        <line className={styles.ghost} {...gapEnds(l, p.ghost)} stroke={c[p.ghostBy]} strokeWidth={w} data-ghost="true" />
      )}

      {posts.map((post) => (
        <circle
          key={`p${post.r},${post.c}`}
          className={styles.post}
          cx={l.x0 + post.c * l.cell}
          cy={l.y0 + post.r * l.cell}
          r={l.cell * POST_FRACTION}
        />
      ))}

      {p.children}

      {p.focus && (() => {
        const m = gapMid(l, p.focus)
        return <rect className={styles.focusRing} x={m.x - hit / 2} y={m.y - hit / 2} width={hit} height={hit} rx={hit / 4} />
      })()}

      {allGaps(g.n).map((gap) => {
        const m = gapMid(l, gap)
        return (
          <rect
            key={`h${gapKey(gap)}`}
            className={styles.hit}
            data-gap={gapKey(gap)}
            role="button"
            aria-label={gapLabel(gap)}
            x={m.x - hit / 2}
            y={m.y - hit / 2}
            width={hit}
            height={hit}
          />
        )
      })}
    </svg>
  )
}
