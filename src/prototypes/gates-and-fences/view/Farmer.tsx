import { useEffect, useRef } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import { ANIMAL_COLOURS, FARMER_COLOURS, type FarmerColour } from '../config'
import { useMotion } from '../../../motion'

const O = ANIMAL_COLOURS.outline
const line = { stroke: O, strokeWidth: 2, vectorEffect: 'non-scaling-stroke' as const, strokeLinejoin: 'round' as const }
/** px height of the farmer; drawn in a 40 x 56 box with feet at (0, 0). */
const FARMER_SCALE = 0.72
const HAMMER_SWING = [0, -50, 12, 0]
const WAVE_SWING = [0, -35, -10, -35, 0]
const SWING_TIMES = [0, 0.35, 0.65, 1]
const WAVE_TIMES = [0, 0.25, 0.5, 0.75, 1]

/** Plays `keyframes` on `rotate` each time `counter` changes (never on mount, never when reduced). */
function useActionOnChange(counter: number, reduced: boolean, keyframes: number[], times: number[], seconds: number) {
  const controls = useAnimationControls()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (reduced) return
    void controls.start({ rotate: keyframes, transition: { duration: seconds, times } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counter])
  return controls
}

export function Farmer(p: {
  colour: FarmerColour
  at: { x: number; y: number }
  walkMs: number
  hammer: number
  wave: number
  reduced: boolean
}) {
  const { t } = useMotion()
  const c = FARMER_COLOURS[p.colour]
  const hammerCtl = useActionOnChange(p.hammer, p.reduced, HAMMER_SWING, SWING_TIMES, t.seconds(p.walkMs))
  const waveCtl = useActionOnChange(p.wave, p.reduced, WAVE_SWING, WAVE_TIMES, t.seconds(p.walkMs * 2))
  return (
    <motion.g
      data-farmer={p.colour}
      initial={false}
      animate={{ x: p.at.x, y: p.at.y }}
      transition={p.reduced ? { duration: 0 } : { duration: t.seconds(p.walkMs), ease: 'easeInOut' }}
    >
      <g transform={`scale(${FARMER_SCALE}) translate(0 -2)`}>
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
