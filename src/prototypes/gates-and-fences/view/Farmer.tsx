import { useEffect, useRef } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import { ANIMAL_COLOURS, FARMER_CELLS_TALL, FARMER_COLOURS, HAMMER_SWING, WAVE_MS, WAVE_SWING, type FarmerColour } from '../config'
import { useMotion } from '../../../motion'
import { walkPath } from '../core/geometry'

const O = ANIMAL_COLOURS.outline
const line = { stroke: O, strokeWidth: 2, vectorEffect: 'non-scaling-stroke' as const, strokeLinejoin: 'round' as const }
/** Drawn with feet at (0, 0); the hat's top is this many units up. Scaled to FARMER_CELLS_TALL cells. */
const DRAWN_TALL = 64

/** Plays `keyframes` on `rotate` each time `counter` changes (never on mount, never when reduced). */
function useActionOnChange(counter: number, reduced: boolean, swing: { angles: number[]; times: number[] }, seconds: number) {
  const controls = useAnimationControls()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (reduced) return
    void controls.start({ rotate: swing.angles, transition: { duration: seconds, times: swing.times } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counter])
  return controls
}

export function Farmer(p: {
  colour: FarmerColour
  at: { x: number; y: number }
  /** Where the last walk started; each new walk (`walks` going up) goes from here to `at`. */
  from: { x: number; y: number }
  /** The paddock's cell size in px; the farmer is drawn to match it. */
  cell: number
  walkMs: number
  hammer: number
  /** Goes up with each walk: to a new gap, or home. */
  walks: number
  wave: number
  reduced: boolean
}) {
  const { t } = useMotion()
  const c = FARMER_COLOURS[p.colour]
  const scale = (p.cell * FARMER_CELLS_TALL) / DRAWN_TALL
  const hammerCtl = useActionOnChange(p.hammer, p.reduced, HAMMER_SWING, t.seconds(p.walkMs))
  const waveCtl = useActionOnChange(p.wave, p.reduced, WAVE_SWING, t.seconds(WAVE_MS))
  const posCtl = useAnimationControls()
  const lastWalk = useRef(p.walks)
  // A walk (to a gap, or home) follows an L along the fence lines from `from` to `at`. Anything else (a new game,
  // Undo, the window resizing) puts the farmer straight there; so does reduced motion.
  useEffect(() => {
    const walking = p.walks !== lastWalk.current
    lastWalk.current = p.walks
    if (!walking || p.reduced) {
      posCtl.set({ x: p.at.x, y: p.at.y })
      return
    }
    const path = walkPath(p.from, p.at)
    void posCtl.start({
      x: path.x,
      y: path.y,
      transition: { duration: t.seconds(p.walkMs), times: path.times, ease: t.move.ease },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.at.x, p.at.y, p.walks])
  return (
    <motion.g data-farmer={p.colour} initial={{ x: p.at.x, y: p.at.y }} animate={posCtl}>
      <g transform={`scale(${scale}) translate(0 -2)`}>
        <ellipse cx={0} cy={0} rx={13} ry={4} fill={O} opacity={0.18} />
        <rect x={-12} y={-34} width={24} height={30} rx={11} fill={c} {...line} />
        <rect x={-12} y={-22} width={24} height={8} fill={ANIMAL_COLOURS.wool} opacity={0.5} />
        <motion.g animate={waveCtl} style={{ originX: 0.5, originY: 0.1 }}>
          <rect x={10} y={-34} width={7} height={17} rx={3.5} fill={c} {...line} />
        </motion.g>
        <motion.g animate={hammerCtl} style={{ originX: 0.7, originY: 0.45 }}>
          <rect x={-18} y={-34} width={7} height={17} rx={3.5} fill={c} {...line} />
          <rect x={-17} y={-44} width={5} height={13} rx={2} fill={ANIMAL_COLOURS.cowPatch} {...line} />
          <rect x={-23} y={-48} width={14} height={8} rx={3} fill={ANIMAL_COLOURS.cowPatch} {...line} />
        </motion.g>
        <circle cx={0} cy={-44} r={11} fill={ANIMAL_COLOURS.wool} {...line} />
        <circle cx={-4} cy={-44} r={1.8} fill={O} />
        <circle cx={4} cy={-44} r={1.8} fill={O} />
        <ellipse cx={0} cy={-53} rx={17} ry={4.5} fill={c} {...line} />
        <path d="M-10 -53 C-10 -66 10 -66 10 -53 Z" fill={c} {...line} />
      </g>
    </motion.g>
  )
}
