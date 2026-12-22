import { motion } from 'framer-motion'
import { ANIMAL_COLOURS, type AnimalKind } from '../config'
import { useMotion } from '../../../motion'
import styles from '../gates.module.css'

const O = ANIMAL_COLOURS.outline
/** Drawn in a 100 x 100 box centred on (0, 0); 2 px outline at any size. */
const line = { stroke: O, strokeWidth: 2, vectorEffect: 'non-scaling-stroke' as const, strokeLinejoin: 'round' as const }
const HOP_FRACTION = 0.22
const HOP_TIMES = [0, 0.4, 1]

function Sheep() {
  return (
    <>
      <ellipse cx={-18} cy={30} rx={7} ry={11} fill={ANIMAL_COLOURS.cowPatch} {...line} />
      <ellipse cx={18} cy={30} rx={7} ry={11} fill={ANIMAL_COLOURS.cowPatch} {...line} />
      <circle cx={0} cy={-6} r={34} fill={ANIMAL_COLOURS.wool} {...line} />
      <circle cx={-26} cy={4} r={18} fill={ANIMAL_COLOURS.wool} {...line} />
      <circle cx={26} cy={4} r={18} fill={ANIMAL_COLOURS.wool} {...line} />
      <circle cx={0} cy={-6} r={31} fill={ANIMAL_COLOURS.wool} />
      <ellipse cx={0} cy={12} rx={19} ry={17} fill={ANIMAL_COLOURS.cowPatch} {...line} />
      <circle cx={-7} cy={8} r={3} fill={ANIMAL_COLOURS.wool} />
      <circle cx={7} cy={8} r={3} fill={ANIMAL_COLOURS.wool} />
      <ellipse cx={0} cy={19} rx={5} ry={3} fill={ANIMAL_COLOURS.wool} />
    </>
  )
}

function Cow() {
  return (
    <>
      <rect x={-40} y={-26} width={80} height={52} rx={22} fill={ANIMAL_COLOURS.cowBody} {...line} />
      <ellipse cx={-14} cy={-8} rx={13} ry={10} fill={ANIMAL_COLOURS.cowPatch} />
      <ellipse cx={22} cy={8} rx={10} ry={8} fill={ANIMAL_COLOURS.cowPatch} />
      <rect x={-30} y={20} width={12} height={22} rx={5} fill={ANIMAL_COLOURS.cowBody} {...line} />
      <rect x={18} y={20} width={12} height={22} rx={5} fill={ANIMAL_COLOURS.cowBody} {...line} />
      <ellipse cx={-30} cy={-24} rx={9} ry={6} fill={ANIMAL_COLOURS.cowPatch} {...line} />
      <ellipse cx={30} cy={-24} rx={9} ry={6} fill={ANIMAL_COLOURS.cowPatch} {...line} />
      <rect x={-22} y={-34} width={44} height={36} rx={16} fill={ANIMAL_COLOURS.cowBody} {...line} />
      <ellipse cx={0} cy={-6} rx={15} ry={9} fill={ANIMAL_COLOURS.gooseGold} {...line} />
      <circle cx={-6} cy={-6} r={2.5} fill={O} />
      <circle cx={6} cy={-6} r={2.5} fill={O} />
      <circle cx={-10} cy={-20} r={3} fill={O} />
      <circle cx={10} cy={-20} r={3} fill={O} />
    </>
  )
}

function Goose() {
  return (
    <>
      <path d="M-34 22 C-40 -4 -4 -14 26 2 C42 10 38 34 14 36 L-20 36 C-30 36 -34 30 -34 22 Z" fill={ANIMAL_COLOURS.gooseGold} {...line} />
      <path d="M-10 18 C-2 8 14 10 20 20 C12 26 -4 28 -10 18 Z" fill={ANIMAL_COLOURS.wool} {...line} />
      <path d="M20 4 C32 -6 26 -24 26 -30" fill="none" stroke={O} strokeWidth={20} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d="M20 4 C32 -6 26 -24 26 -30" fill="none" stroke={ANIMAL_COLOURS.gooseGold} strokeWidth={16} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={26} cy={-32} r={13} fill={ANIMAL_COLOURS.gooseGold} {...line} />
      <path d="M36 -34 L50 -29 L36 -24 Z" fill={ANIMAL_COLOURS.cowPatch} {...line} />
      <circle cx={28} cy={-35} r={2.6} fill={O} />
    </>
  )
}

export function Animal(p: {
  kind: AnimalKind
  x: number
  y: number
  size: number
  hop: boolean
  idle: boolean
  reduced: boolean
}) {
  const { t } = useMotion()
  const scale = p.size / 100
  const hop = p.hop && !p.reduced
  const bob = p.idle && !p.reduced
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${scale})`} data-animal={p.kind}>
      <motion.g
        animate={hop ? { y: [0, -100 * HOP_FRACTION, 0], scale: [1, 1.12, 1] } : { y: 0, scale: 1 }}
        transition={hop ? { ...t.fast, times: HOP_TIMES } : { duration: 0 }}
      >
        <g className={bob ? styles.bob : undefined}>
          {p.kind === 'sheep' ? <Sheep /> : p.kind === 'cow' ? <Cow /> : <Goose />}
        </g>
      </motion.g>
    </g>
  )
}
