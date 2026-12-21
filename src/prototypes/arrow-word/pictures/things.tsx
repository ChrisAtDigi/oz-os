import { Art, Dot, Line, Part, Tube, oval } from './art'
import { INK, TONE } from './palette'

type Props = { size: number }

/** A round spotted teapot: long spout from low on the body, loop handle, lid with a knob. */
export function Teapot({ size }: Props) {
  const spots: [number, number][] = [
    [46, 70],
    [64, 66],
    [80, 78],
    [58, 88],
    [40, 86],
  ]
  return (
    <Art size={size}>
      <Tube d="M 32 64 C 8 58, 6 92, 32 92" color={TONE.teal[1]} w={8} />
      <Part d="M 84 74 C 96 74, 100 64, 104 50 L 114 46 C 113 68, 105 94, 84 98 Z" tone={TONE.teal} />
      <Part d="M 42 100 L 78 100 L 75 110 L 45 110 Z" tone={TONE.teal} />
      <Part d="M 27 77 C 27 57, 42 50, 60 50 C 80 50, 93 58, 93 77 C 93 95, 79 103, 60 103 C 40 103, 27 95, 27 77 Z" tone={TONE.teal}>
        {spots.map(([x, y]) => (
          <Dot key={`${x},${y}`} x={x} y={y} r={4.5} fill="#fff8ec" />
        ))}
      </Part>
      <Part d="M 38 53 C 40 40, 80 40, 82 53 C 70 57, 50 57, 38 53 Z" tone={TONE.teal} />
      <Part d={oval(60, 37, 6.5)} tone={TONE.teal} sw={3.5} />
    </Art>
  )
}

/** A tall cactus with two arms and a flower, in a clay pot. */
export function Cactus({ size }: Props) {
  return (
    <Art size={size}>
      <Part d="M 48 72 L 32 72 C 23 72, 19 65, 19 57 L 19 42 C 19 33, 33 33, 33 42 L 33 59 L 48 59 Z" tone={TONE.green} />
      <Part d="M 72 58 L 88 58 C 97 58, 101 51, 101 43 L 101 30 C 101 21, 87 21, 87 30 L 87 45 L 72 45 Z" tone={TONE.green} />
      <Part d="M 45 88 L 45 30 C 45 15, 75 15, 75 30 L 75 88 Z" tone={TONE.green}>
        <Line d="M 60 22 L 60 88" w={2.5} color={TONE.green[2]} />
      </Part>
      <Line d="M 49 40 l -5 -3 M 71 34 l 5 -3 M 49 64 l -5 -3 M 71 70 l 5 -3 M 24 48 l -5 -3 M 96 36 l 5 -3" w={2.2} />
      <Part d={oval(60, 15, 7, 6)} tone={TONE.pink} sw={3} />
      <Dot x={60} y={15} r={2.4} fill={TONE.yellow[1]} />
      <Part d="M 34 88 L 86 88 L 80 117 L 40 117 Z" tone={TONE.terracotta} />
      <Part d="M 29 80 L 91 80 L 91 92 L 29 92 Z" tone={TONE.terracotta} />
    </Art>
  )
}

/** A diamond kite with crossed spars, a bow-tied tail and its string. */
export function Kite({ size }: Props) {
  const T = [64, 6]
  const R = [100, 34]
  const B = [56, 80]
  const L = [24, 42]
  const C = [62, 38]
  const tri = (a: number[], b: number[]) => `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} L ${C[0]} ${C[1]} Z`
  const bows: [number, number][] = [
    [50, 92],
    [38, 105],
    [18, 113],
  ]
  return (
    <Art size={size}>
      <Line d="M 62 38 C 80 62, 92 88, 118 120" w={2} />
      <Line d="M 56 80 Q 44 86 50 92 Q 56 100 38 105 Q 28 108 18 113" w={2.5} />
      {bows.map(([x, y], i) => (
        <Part
          key={i}
          d={`M ${x} ${y} L ${x - 8} ${y - 5} L ${x - 8} ${y + 5} Z M ${x} ${y} L ${x + 8} ${y - 5} L ${x + 8} ${y + 5} Z`}
          tone={i % 2 ? TONE.yellow : TONE.blue}
          flat
          sw={2.5}
        />
      ))}
      <Part d={tri(T, R)} tone={TONE.red} />
      <Part d={tri(R, B)} tone={TONE.yellow} />
      <Part d={tri(B, L)} tone={TONE.red} />
      <Part d={tri(L, T)} tone={TONE.yellow} />
      <Line d={`M ${T[0]} ${T[1]} L ${B[0]} ${B[1]} M ${L[0]} ${L[1]} L ${R[0]} ${R[1]}`} w={3} />
    </Art>
  )
}

/** A little house: pitched roof, chimney, door, two windows, on grass. */
export function House({ size }: Props) {
  const window = (x: number) => (
    <>
      <Part d={`M ${x} 66 L ${x + 16} 66 L ${x + 16} 82 L ${x} 82 Z`} tone={TONE.water} sw={3.5} />
      <Line d={`M ${x + 8} 66 L ${x + 8} 82 M ${x} 74 L ${x + 16} 74`} w={2.5} />
    </>
  )
  return (
    <Art size={size}>
      <Part d="M -6 104 C 30 100, 90 100, 126 104 L 126 126 L -6 126 Z" tone={TONE.green} />
      <Part d="M 78 18 L 91 18 L 91 48 L 78 36 Z" tone={TONE.red} />
      <Part d="M 24 54 L 96 54 L 96 108 L 24 108 Z" tone={TONE.cream} />
      <Part d="M 12 60 C 30 44, 44 30, 60 16 C 76 30, 90 44, 108 60 Z" tone={TONE.red} />
      <Part d="M 51 108 L 51 82 C 51 73, 69 73, 69 82 L 69 108 Z" tone={TONE.brown} />
      <Dot x={65} y={94} r={2.2} />
      {window(29)}
      {window(75)}
    </Art>
  )
}

/** A crescent moon with craters. */
export function Moon({ size }: Props) {
  return (
    <Art size={size}>
      <Part
        d="M 70 12 C 40 12, 16 34, 16 62 C 16 91, 39 110, 66 110 C 84 110, 99 101, 108 86 C 99 91, 90 93, 80 93 C 55 93, 37 72, 37 49 C 37 34, 45 21, 58 14 C 62 13, 66 12, 70 12 Z"
        tone={TONE.moon}
      >
        <path d={oval(27, 64, 5)} fill={TONE.moon[2]} />
        <path d={oval(52, 99, 4.5)} fill={TONE.moon[2]} />
        <path d={oval(33, 85, 3)} fill={TONE.moon[2]} />
      </Part>
    </Art>
  )
}

/** A tall lace-up boot with a chunky heel. */
export function Boot({ size }: Props) {
  return (
    <Art size={size}>
      <Part d="M 26 100 L 112 100 C 115 100, 115 110, 110 110 L 56 110 L 54 117 L 28 117 Z" tone={TONE.darkWood} />
      <Part d="M 33 12 L 71 12 L 71 66 C 71 74, 77 77, 87 79 C 105 83, 111 91, 111 100 L 111 102 L 29 102 L 29 60 C 29 40, 33 26, 33 12 Z" tone={TONE.brown}>
        <path d="M 20 8 L 80 8 L 80 22 L 20 22 Z" fill={TONE.brown[2]} />
      </Part>
      <Line d="M 30 22 L 71 22" w={3} />
      <Line d="M 60 30 L 71 38 M 71 30 L 60 38 M 60 44 L 71 52 M 71 44 L 60 52 M 60 58 L 72 66 M 71 58 L 62 66" w={2.5} />
      <Dot x={60} y={30} r={1.8} fill="#ffffff" />
      <Dot x={60} y={44} r={1.8} fill="#ffffff" />
      <Dot x={60} y={58} r={1.8} fill="#ffffff" />
      <Line d="M 82 90 C 90 92, 98 94, 104 96" w={2.5} color={TONE.brown[0]} />
      <path d="M 26 100 L 112 100" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </Art>
  )
}
