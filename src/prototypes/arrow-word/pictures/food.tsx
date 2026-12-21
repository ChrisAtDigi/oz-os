import { Art, Dot, Line, Part, Tube, oval } from './art'
import { INK, TONE } from './palette'

type Props = { size: number }

/** A sausage in a split bun with a zigzag of mustard. */
export function HotDog({ size }: Props) {
  return (
    <Art size={size}>
      <g transform="rotate(-12 60 64)">
        <Part d="M 16 64 C 16 46, 30 40, 60 40 C 90 40, 104 46, 104 64 Z" tone={TONE.bun} />
        <Part
          d="M 7 66 C 5 56, 14 52, 24 53 L 96 53 C 106 52, 115 56, 113 66 C 111 75, 102 77, 94 76 L 26 76 C 16 77, 9 75, 7 66 Z"
          tone={TONE.sausage}
        />
        <path d="M 22 62 L 30 56 L 38 63 L 46 56 L 54 63 L 62 56 L 70 63 L 78 56 L 86 63 L 94 57" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M 22 62 L 30 56 L 38 63 L 46 56 L 54 63 L 62 56 L 70 63 L 78 56 L 86 63 L 94 57" fill="none" stroke="#ffe14a" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <Part d="M 13 66 C 24 72, 44 74, 60 74 C 76 74, 96 72, 107 66 C 109 82, 96 94, 60 94 C 24 94, 11 82, 13 66 Z" tone={TONE.bun} />
      </g>
    </Art>
  )
}

/** A shiny red apple with a stem and a leaf. */
export function Apple({ size }: Props) {
  return (
    <Art size={size}>
      <Tube d="M 60 38 C 60 28, 62 22, 66 14" color={TONE.darkWood[1]} w={5} />
      <Part
        d="M 60 36 C 48 25, 21 27, 19 57 C 17 87, 39 109, 52 107 C 56 106, 58 103, 60 103 C 62 103, 64 106, 68 107 C 81 109, 103 87, 101 57 C 99 27, 72 25, 60 36 Z"
        tone={TONE.red}
      >
        <path d={oval(38, 54, 6, 11)} fill="#ffffff" opacity={0.75} transform="rotate(25 38 54)" />
      </Part>
      <Part d="M 65 27 C 71 13, 89 10, 98 16 C 92 29, 75 33, 65 27 Z" tone={TONE.green} />
      <Line d="M 69 25 C 78 20, 86 18, 92 17" w={2.5} />
    </Art>
  )
}

/** One curved banana with a stem and a dark tip. */
export function Banana({ size }: Props) {
  return (
    <Art size={size}>
      <Tube d="M 96 36 L 104 22" color={TONE.darkWood[1]} w={6} />
      <Part
        d="M 22 30 C 16 92, 80 118, 99 38 C 98 33, 94 31, 91 33 C 76 78, 38 76, 30 30 C 30 25, 24 25, 22 30 Z"
        tone={TONE.yellow}
      >
        <path d="M 32 44 C 42 78, 78 86, 94 44" fill="none" stroke={TONE.yellow[2]} strokeWidth={2.5} strokeLinecap="round" />
      </Part>
      <Dot x={25} y={29} r={3.2} fill={TONE.darkWood[2]} />
    </Art>
  )
}

/** A whole round pizza, cut into slices, with pepperoni and basil. */
export function Pizza({ size }: Props) {
  const pepperoni: [number, number][] = [
    [44, 44],
    [74, 40],
    [86, 66],
    [62, 84],
    [36, 74],
    [62, 58],
  ]
  return (
    <Art size={size}>
      <Part d={oval(60, 62, 50, 48)} tone={TONE.bun} />
      <Part d={oval(60, 62, 41, 39)} tone={TONE.yellow} sw={3}>
        <path d={oval(60, 62, 41, 39)} fill="none" stroke={TONE.red[1]} strokeWidth={5} />
      </Part>
      {pepperoni.map(([x, y]) => (
        <g key={`${x},${y}`}>
          <Part d={oval(x, y, 7)} tone={TONE.red} flat sw={2.5} />
          <Dot x={x - 2} y={y - 2} r={1.4} fill={TONE.red[2]} />
        </g>
      ))}
      <path d="M 50 58 C 52 52, 56 52, 58 54 C 56 58, 54 60, 50 58 Z" fill={TONE.green[1]} stroke={INK} strokeWidth={1.5} />
      <path d="M 74 76 C 76 70, 80 70, 82 72 C 80 76, 78 78, 74 76 Z" fill={TONE.green[1]} stroke={INK} strokeWidth={1.5} />
      <Line d="M 60 62 L 60 14 M 60 62 L 101 38 M 60 62 L 101 86 M 60 62 L 60 110 M 60 62 L 19 86 M 60 62 L 19 38" w={2.5} />
    </Art>
  )
}

/** A layer cake on a plate: pink icing drips, cream filling, three lit candles. */
export function Cake({ size }: Props) {
  const candles = [38, 60, 82]
  return (
    <Art size={size}>
      <Part d={oval(60, 106, 54, 9)} tone={TONE.grey} />
      <Part d="M 18 56 L 102 56 L 102 104 L 18 104 Z" tone={TONE.wood}>
        <path d="M 10 80 L 110 80 L 110 88 L 10 88 Z" fill={TONE.cream[0]} stroke={INK} strokeWidth={3} />
      </Part>
      <Part
        d="M 14 52 L 106 52 L 106 66 C 106 72, 98 72, 98 66 C 96 77, 86 77, 86 66 C 84 70, 76 70, 74 64 C 72 75, 62 77, 60 66 C 58 70, 50 70, 48 64 C 46 76, 36 76, 34 66 C 32 70, 24 70, 22 64 C 20 72, 14 72, 14 64 Z"
        tone={TONE.pink}
      />
      {candles.map((x) => (
        <g key={x}>
          <Part d={`M ${x - 4} 52 L ${x - 4} 30 L ${x + 4} 30 L ${x + 4} 52 Z`} tone={TONE.blue} flat sw={3}>
            <path d={`M ${x - 6} 44 L ${x + 6} 38 M ${x - 6} 36 L ${x + 6} 30`} stroke="#ffffff" strokeWidth={2.5} />
          </Part>
          <Part d={`M ${x} 12 C ${x + 6} 18, ${x + 6} 26, ${x} 26 C ${x - 6} 26, ${x - 6} 18, ${x} 12 Z`} tone={TONE.orange} flat sw={2.5} />
          <path d={`M ${x} 18 C ${x + 2.5} 21, ${x + 2.5} 24, ${x} 24 C ${x - 2.5} 24, ${x - 2.5} 21, ${x} 18 Z`} fill="#fff3a0" />
        </g>
      ))}
    </Art>
  )
}

/** A carrot with its leafy top. */
export function Carrot({ size }: Props) {
  return (
    <Art size={size}>
      <g transform="rotate(-28 60 60)">
        <Part d="M 57 32 C 44 22, 38 10, 44 3 C 53 9, 60 20, 61 31 Z" tone={TONE.green} sw={3.5} />
        <Part d="M 59 32 C 57 18, 59 7, 64 0 C 71 9, 68 21, 63 32 Z" tone={TONE.green} sw={3.5} />
        <Part d="M 62 33 C 70 20, 80 12, 89 12 C 87 24, 75 32, 64 36 Z" tone={TONE.green} sw={3.5} />
        <Part d="M 40 36 C 40 28, 80 28, 80 36 C 80 62, 68 96, 61 118 C 54 96, 40 62, 40 36 Z" tone={TONE.orange}>
          <Line d="M 44 52 L 54 52 M 66 64 L 74 64 M 50 80 L 58 80 M 62 94 L 66 94" w={3} color={TONE.orange[2]} />
        </Part>
      </g>
    </Art>
  )
}
