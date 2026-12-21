import { Art, Dot, Eye, Line, Part, Tube, oval } from './art'
import { INK, TONE } from './palette'

type Props = { size: number }

/** A giraffe's head and long spotted neck, with ossicones and a mane. */
export function Giraffe({ size }: Props) {
  const spot = TONE.brown[1]
  return (
    <Art size={size}>
      <Part d="M 20 126 C 24 96, 34 70, 46 46 L 54 48 C 42 72, 32 98, 30 126 Z" tone={TONE.brown} />
      <Part d="M 26 126 C 30 94, 40 68, 52 44 L 78 52 C 70 72, 63 96, 64 126 Z" tone={TONE.sun}>
        <path d="M 38 100 L 48 95 L 53 104 L 44 111 Z" fill={spot} />
        <path d="M 50 76 L 60 73 L 61 84 L 52 87 Z" fill={spot} />
        <path d="M 56 57 L 64 55 L 66 64 L 57 66 Z" fill={spot} />
        <path d="M 50 116 L 57 109 L 62 117 L 54 124 Z" fill={spot} />
        <path d="M 30 112 L 36 106 L 38 116 Z" fill={spot} />
      </Part>
      <Part d="M 54 34 C 44 30, 36 34, 34 40 C 42 42, 50 41, 56 38 Z" tone={TONE.sun} />
      <Tube d="M 63 27 L 60 13" color={TONE.sun[1]} w={5} />
      <Tube d="M 73 25 L 75 11" color={TONE.sun[1]} w={5} />
      <Part d={oval(60, 11, 5)} tone={TONE.brown} flat sw={3.5} />
      <Part d={oval(75, 10, 5)} tone={TONE.brown} flat sw={3.5} />
      <Part
        d="M 52 40 C 51 27, 65 20, 80 23 C 93 26, 105 33, 106 44 C 107 55, 95 59, 85 57 C 74 56, 63 57, 57 52 C 53 49, 52 45, 52 40 Z"
        tone={TONE.sun}
      >
        <path d="M 64 33 L 71 30 L 74 37 L 67 40 Z" fill={spot} />
      </Part>
      <Part d="M 86 46 C 86 38, 96 34, 103 38 C 109 42, 108 53, 100 56 C 92 58, 86 53, 86 46 Z" tone={TONE.cream} sw={3.5} />
      <Dot x={99} y={44} r={2.2} />
      <Eye x={76} y={37} r={3.8} />
      <Line d="M 70 31 C 73 29, 78 29, 81 31" w={2.5} />
    </Art>
  )
}

/** A side-on fish with fins, a gill line, scales and two bubbles. */
export function Fish({ size }: Props) {
  return (
    <Art size={size}>
      <Part d="M 30 60 L 8 38 C 3 50, 3 70, 8 82 Z" tone={TONE.orange} />
      <Part d="M 42 42 C 48 24, 70 22, 80 40 Z" tone={TONE.orange} />
      <Part d="M 52 78 L 58 94 L 72 80 Z" tone={TONE.orange} />
      <Part d="M 20 60 C 32 33, 74 28, 98 56 C 100 58, 100 62, 98 64 C 74 92, 32 87, 20 60 Z" tone={TONE.blue}>
        <path d="M 40 54 C 44 48, 50 48, 54 54 M 40 68 C 44 62, 50 62, 54 68 M 52 61 C 56 55, 62 55, 66 61" fill="none" stroke={TONE.blue[2]} strokeWidth={2.5} strokeLinecap="round" />
      </Part>
      <Line d="M 68 44 C 74 54, 74 66, 68 76" w={3} />
      <Part d={oval(82, 52, 7)} tone={TONE.white} flat sw={3} />
      <Eye x={84} y={52} r={3.6} />
      <Line d="M 92 64 C 95 66, 97 66, 99 64" w={3} />
      <circle cx={108} cy={42} r={4} fill="#eaf8ff" stroke={INK} strokeWidth={2.5} />
      <circle cx={112} cy={28} r={3} fill="#eaf8ff" stroke={INK} strokeWidth={2.5} />
    </Art>
  )
}

/** A snail: soft body with eye stalks and a spiral shell. */
export function Snail({ size }: Props) {
  return (
    <Art size={size}>
      <Tube d="M 98 60 C 96 50, 94 42, 92 34" color={TONE.sage[1]} w={4} />
      <Tube d="M 104 60 C 107 50, 110 44, 113 36" color={TONE.sage[1]} w={4} />
      <Part
        d="M 10 98 C 10 90, 28 88, 58 88 L 86 88 C 88 72, 92 56, 101 55 C 110 55, 113 63, 111 74 C 109 88, 105 101, 94 105 L 20 105 C 13 105, 10 102, 10 98 Z"
        tone={TONE.sage}
      />
      <Line d="M 98 76 C 100 79, 104 79, 106 76" w={2.5} />
      <Dot x={102} y={68} r={2.6} />
      <Part d={oval(92, 33, 5)} tone={TONE.white} flat sw={3} />
      <Part d={oval(113, 35, 5)} tone={TONE.white} flat sw={3} />
      <Dot x={93} y={34} r={2.4} />
      <Dot x={114} y={36} r={2.4} />
      <Part d={oval(52, 62, 31, 29)} tone={TONE.orange} />
      <Line d="M 53 63 C 53 57, 62 57, 62 65 C 62 75, 46 77, 42 66 C 38 52, 58 44, 69 54 C 80 64, 76 84, 58 89" w={4} />
    </Art>
  )
}

/** An owl on a branch: ear tufts, huge ringed eyes, hooked beak. */
export function Owl({ size }: Props) {
  return (
    <Art size={size}>
      <Part d="M 32 38 L 24 8 L 50 26 Z" tone={TONE.owl} />
      <Part d="M 88 38 L 96 8 L 70 26 Z" tone={TONE.owl} />
      <Part d="M 60 17 C 90 17, 101 48, 99 76 C 97 100, 81 109, 60 109 C 39 109, 23 100, 21 76 C 19 48, 30 17, 60 17 Z" tone={TONE.owl}>
        <path d={oval(60, 86, 23, 22)} fill={TONE.cream[1]} />
        <path d="M 50 80 l 4 4 l 4 -4 M 62 80 l 4 4 l 4 -4 M 56 92 l 4 4 l 4 -4" fill="none" stroke={TONE.owl[2]} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      </Part>
      <Part d="M 25 60 C 12 72, 14 96, 33 104 C 30 88, 30 72, 25 60 Z" tone={TONE.owl} />
      <Part d="M 95 60 C 108 72, 106 96, 87 104 C 90 88, 90 72, 95 60 Z" tone={TONE.owl} />
      <Part d={oval(43, 48, 16)} tone={TONE.cream} flat />
      <Part d={oval(77, 48, 16)} tone={TONE.cream} flat />
      <Part d={oval(43, 48, 10)} tone={TONE.sun} flat sw={3} />
      <Part d={oval(77, 48, 10)} tone={TONE.sun} flat sw={3} />
      <Eye x={44} y={49} r={5.5} />
      <Eye x={78} y={49} r={5.5} />
      <Part d="M 54 60 L 66 60 L 60 73 Z" tone={TONE.orange} flat sw={3} />
      <Tube d="M 2 112 C 30 108, 80 110, 118 106" color={TONE.darkWood[1]} w={7} />
      <Line d="M 44 106 L 42 114 M 50 106 L 50 115 M 70 106 L 70 115 M 76 106 L 78 114" w={3.5} color={TONE.orange[2]} />
    </Art>
  )
}

/** A yellow duck floating on water, with a flat orange bill. */
export function Duck({ size }: Props) {
  return (
    <Art size={size}>
      <Part
        d="M 10 52 C 19 60, 28 63, 38 63 C 51 63, 62 67, 74 70 C 86 66, 103 67, 105 81 C 103 99, 81 107, 56 107 C 30 107, 13 93, 13 77 C 13 68, 10 60, 10 52 Z"
        tone={TONE.yellow}
      />
      <Part d="M 38 76 C 49 66, 72 68, 79 81 C 66 91, 48 89, 38 76 Z" tone={TONE.yellow} sw={3.5} />
      <Part d={oval(82, 42, 19, 18)} tone={TONE.yellow} />
      <Part d="M 96 44 C 105 38, 116 40, 116 46 C 117 52, 107 55, 96 53 C 93 50, 93 47, 96 44 Z" tone={TONE.orange} />
      <Line d="M 100 49 L 112 48" w={2.5} />
      <Eye x={87} y={36} r={3.8} />
      <Part
        d="M -6 96 C 8 90, 20 102, 34 96 C 48 90, 58 102, 72 96 C 86 90, 96 102, 110 96 C 116 93, 122 94, 126 96 L 126 126 L -6 126 Z"
        tone={TONE.water}
      />
    </Art>
  )
}

/** A penguin: dark back, white front, orange beak and feet. */
export function Penguin({ size }: Props) {
  return (
    <Art size={size}>
      <Part d="M 31 54 C 18 66, 13 82, 16 92 C 25 87, 32 77, 35 66 Z" tone={TONE.navy} />
      <Part d="M 89 54 C 102 66, 107 82, 104 92 C 95 87, 88 77, 85 66 Z" tone={TONE.navy} />
      <Part d="M 60 12 C 85 12, 95 40, 95 70 C 95 96, 80 109, 60 109 C 40 109, 25 96, 25 70 C 25 40, 35 12, 60 12 Z" tone={TONE.navy} />
      <Part
        d="M 60 30 C 66 30, 70 34, 72 38 C 80 44, 84 56, 84 74 C 84 95, 73 103, 60 103 C 47 103, 36 95, 36 74 C 36 56, 40 44, 48 38 C 50 34, 54 30, 60 30 Z"
        tone={TONE.white}
      />
      <Eye x={52} y={46} r={4} />
      <Eye x={68} y={46} r={4} />
      <Part d="M 53 54 L 67 54 L 60 65 Z" tone={TONE.orange} flat sw={3} />
      <Part d={oval(47, 110, 11, 5)} tone={TONE.orange} flat sw={3} />
      <Part d={oval(73, 110, 11, 5)} tone={TONE.orange} flat sw={3} />
    </Art>
  )
}
