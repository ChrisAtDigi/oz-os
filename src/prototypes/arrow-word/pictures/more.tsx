import { Art, Dot, Line, Part, Tube, oval } from './art'
import { INK, TONE } from './palette'

type Props = { size: number }

/** A rocket flying up and to the right: red nose and fins, round window, flame. */
export function Rocket({ size }: Props) {
  return (
    <Art size={size}>
      <g transform="translate(60 62) rotate(38) scale(0.86) translate(-60 -62)">
        <Part d="M 46 80 C 44 96, 54 106, 60 120 C 66 106, 76 96, 74 80 Z" tone={TONE.orange} />
        <path d="M 52 82 C 52 94, 56 101, 60 110 C 64 101, 68 94, 68 82 Z" fill="#fff3a0" />
        <Part d="M 44 60 L 24 84 L 26 98 L 46 86 Z" tone={TONE.red} />
        <Part d="M 76 60 L 96 84 L 94 98 L 74 86 Z" tone={TONE.red} />
        <Part d="M 47 80 L 73 80 L 70 90 L 50 90 Z" tone={TONE.grey} />
        <Part d="M 60 6 C 77 19, 81 44, 79 82 L 41 82 C 39 44, 43 19, 60 6 Z" tone={TONE.white}>
          <path d="M 30 0 L 90 0 L 90 33 L 30 33 Z" fill={TONE.red[1]} />
        </Part>
        <Line d="M 44 33 C 54 35, 66 35, 76 33" w={3.5} />
        <Part d={oval(60, 54, 10)} tone={TONE.grey} sw={3.5} />
        <Part d={oval(60, 54, 6)} tone={TONE.blue} flat sw={2.5} />
      </g>
    </Art>
  )
}

/** An acoustic guitar: waisted body, round sound hole, fretted neck, pegs. */
export function Guitar({ size }: Props) {
  return (
    <Art size={size}>
      <g transform="rotate(40 60 60)">
        <Part
          d="M 60 52 C 75 52, 81 59, 79 69 C 78 75, 75 78, 79 84 C 93 92, 93 117, 60 117 C 27 117, 27 92, 41 84 C 45 78, 42 75, 41 69 C 39 59, 45 52, 60 52 Z"
          tone={TONE.wood}
        />
        <Part d={oval(60, 89, 10)} tone={TONE.navy} flat sw={3} />
        <Part d="M 55 18 L 65 18 L 65 78 L 55 78 Z" tone={TONE.darkWood} sw={3.5} />
        <Line d="M 55 28 L 65 28 M 55 38 L 65 38 M 55 48 L 65 48 M 55 58 L 65 58" w={1.5} color={TONE.grey[1]} />
        <Part d="M 52 2 L 68 2 L 67 20 L 53 20 Z" tone={TONE.darkWood} sw={3.5} />
        {[7, 12, 17].map((y) => (
          <g key={y}>
            <Dot x={48} y={y} r={2.6} />
            <Dot x={72} y={y} r={2.6} />
          </g>
        ))}
        <Part d="M 49 101 L 71 101 L 71 106 L 49 106 Z" tone={TONE.darkWood} flat sw={2.5} />
        <Line d="M 57.5 4 L 57.5 103 M 60 4 L 60 103 M 62.5 4 L 62.5 103" w={0.9} color="#fff4dc" />
      </g>
    </Art>
  )
}

/** A twin-bell alarm clock on little legs. */
export function Clock({ size }: Props) {
  const ticks = 'M 60 39 L 60 45 M 85 64 L 79 64 M 60 89 L 60 83 M 35 64 L 41 64'
  return (
    <Art size={size}>
      <Line d="M 40 96 L 30 112 M 80 96 L 90 112" w={7} />
      <Part d="M 12 38 A 18 18 0 0 1 40 17 Z" tone={TONE.gold} />
      <Part d="M 108 38 A 18 18 0 0 0 80 17 Z" tone={TONE.gold} />
      <Line d="M 60 26 L 60 20" w={4} />
      <Part d={oval(60, 18, 4.5)} tone={TONE.gold} flat sw={3} />
      <Part d={oval(60, 64, 40, 39)} tone={TONE.red} />
      <Part d={oval(60, 64, 30)} tone={TONE.white} sw={3.5} />
      <Line d={ticks} w={3} />
      <Line d="M 60 64 L 47 55" w={5} />
      <Line d="M 60 64 L 72 46" w={3.5} />
      <Dot x={60} y={64} r={4} />
    </Art>
  )
}

/** A king's crown: five-point gold band set with jewels, pearls on the tips. */
export function Crown({ size }: Props) {
  return (
    <Art size={size}>
      <Part d="M 18 86 L 12 34 L 38 60 L 60 22 L 82 60 L 108 34 L 102 86 Z" tone={TONE.gold}>
        <path d="M 54 56 L 60 48 L 66 56 L 60 64 Z" fill={TONE.red[1]} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
      </Part>
      <Part d={oval(12, 32, 6)} tone={TONE.white} sw={3.5} />
      <Part d={oval(60, 19, 6)} tone={TONE.white} sw={3.5} />
      <Part d={oval(108, 32, 6)} tone={TONE.white} sw={3.5} />
      <Part d="M 16 82 L 104 82 L 104 106 L 16 106 Z" tone={TONE.gold} />
      <Part d={oval(60, 94, 8, 7)} tone={TONE.red} sw={3} />
      <Part d={oval(35, 94, 5.5)} tone={TONE.blue} sw={3} />
      <Part d={oval(85, 94, 5.5)} tone={TONE.green} sw={3} />
    </Art>
  )
}

/** A striped sock with a ribbed cuff and contrasting heel and toe. */
export function Sock({ size }: Props) {
  return (
    <Art size={size}>
      <Part
        d="M 30 10 L 68 10 L 68 62 C 68 70, 74 74, 82 76 L 96 80 C 111 84, 113 104, 99 110 C 89 114, 72 112, 58 108 L 44 104 C 30 100, 28 88, 30 74 Z"
        tone={TONE.teal}
      >
        <path d="M 20 32 L 80 32 L 80 40 L 20 40 Z M 20 48 L 80 48 L 80 56 L 20 56 Z" fill={TONE.red[1]} />
        <path d={oval(34, 102, 17)} fill={TONE.red[1]} stroke={INK} strokeWidth={3} />
        <path d={oval(110, 96, 18)} fill={TONE.red[1]} stroke={INK} strokeWidth={3} />
        <path d="M 20 6 L 80 6 L 80 22 L 20 22 Z" fill="#fffaf0" stroke={INK} strokeWidth={3} />
        <path d="M 37 10 L 37 22 M 44 10 L 44 22 M 51 10 L 51 22 M 58 10 L 58 22 M 65 10 L 65 22" stroke={TONE.grey[1]} strokeWidth={2} />
      </Part>
    </Art>
  )
}

/** A bicycle side-on: two spoked wheels, diamond frame, saddle and handlebars. */
export function Bicycle({ size }: Props) {
  const wheel = (x: number) => (
    <>
      <circle cx={x} cy={80} r={23} fill="none" stroke={INK} strokeWidth={7} />
      <circle cx={x} cy={80} r={18} fill="none" stroke={TONE.grey[1]} strokeWidth={2} />
      <Line d={`M ${x - 18} 80 L ${x + 18} 80 M ${x} 62 L ${x} 98 M ${x - 13} 67 L ${x + 13} 93 M ${x + 13} 67 L ${x - 13} 93`} w={1.5} color={TONE.grey[2]} />
      <Dot x={x} y={80} r={3.5} />
    </>
  )
  return (
    <Art size={size}>
      {wheel(30)}
      {wheel(90)}
      <Tube d="M 88 50 L 82 34 L 94 30" color={TONE.grey[1]} w={4} />
      <Tube d="M 48 50 L 46 40" color={TONE.grey[1]} w={4} />
      <Tube d="M 30 80 L 58 82 L 48 50 Z M 48 50 L 86 50 L 58 82 M 86 50 L 90 80" color={TONE.blue[1]} w={5} />
      <Part d="M 36 38 C 44 34, 54 35, 58 38 C 58 42, 50 43, 38 42 C 35 41, 35 39, 36 38 Z" tone={TONE.navy} flat sw={3} />
      <Part d={oval(58, 82, 6)} tone={TONE.grey} flat sw={3} />
      <Line d="M 58 82 L 66 94" w={4} />
      <Part d="M 61 92 L 72 92 L 72 97 L 61 97 Z" tone={TONE.navy} flat sw={2.5} />
    </Art>
  )
}
