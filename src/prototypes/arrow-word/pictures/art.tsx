import { useId, type ReactNode } from 'react'
import { INK, type Tone } from './palette'

/** Ink stroke shared by every outline: about 4 units, round joins. */
const inkStroke = { stroke: INK, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** A picture's frame: 120×120 units, drawn at `size` px. Decorative: the square around it carries the label. */
export function Art({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" focusable="false" style={{ display: 'block' }}>
      {children}
    </svg>
  )
}

/**
 * One filled shape in three bands of its tone: a light rim on the upper left, the mid colour,
 * and a shadow crescent on the lower right, all inside an ink outline. Children are details
 * (spots, stripes, patches) clipped to the shape and drawn under the outline.
 */
export function Part({
  d,
  tone,
  flat = false,
  sw = 4,
  children,
}: {
  d: string
  tone: Tone
  flat?: boolean
  /** Outline width. */
  sw?: number
  children?: ReactNode
}) {
  const id = `aw${useId().replace(/[^\w-]/g, '')}`
  if (flat && !children) return <path d={d} fill={tone[1]} strokeWidth={sw} {...inkStroke} />
  return (
    <g>
      <clipPath id={`${id}s`}>
        <path d={d} />
      </clipPath>
      {!flat && (
        <clipPath id={`${id}l`}>
          <path d={d} transform="translate(-5 -5)" />
        </clipPath>
      )}
      <g clipPath={`url(#${id}s)`}>
        {flat ? (
          <path d={d} fill={tone[1]} />
        ) : (
          <>
            <path d={d} fill={tone[2]} />
            <g clipPath={`url(#${id}l)`}>
              <path d={d} fill={tone[0]} />
              <path d={d} fill={tone[1]} transform="translate(3.5 3.5)" />
            </g>
          </>
        )}
        {children}
      </g>
      <path d={d} fill="none" strokeWidth={sw} {...inkStroke} />
    </g>
  )
}

/** A bare ink line (or a coloured one, for details inside a shape). */
export function Line({ d, w = 4, color = INK }: { d: string; w?: number; color?: string }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
}

/** A thick coloured stroke with an ink edge: handles, strings, frames, stems. */
export function Tube({ d, color, w = 6 }: { d: string; color: string; w?: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth={w + 6} />
      <path d={d} stroke={color} strokeWidth={w} />
    </g>
  )
}

/** A plain dot: eyes, nostrils, gems' glints. */
export function Dot({ x, y, r, fill = INK }: { x: number; y: number; r: number; fill?: string }) {
  return <circle cx={x} cy={y} r={r} fill={fill} />
}

/** A cartoon eye: ink pupil with a white glint. */
export function Eye({ x, y, r = 4 }: { x: number; y: number; r?: number }) {
  return (
    <>
      <Dot x={x} y={y} r={r} />
      <Dot x={x - r * 0.35} y={y - r * 0.4} r={r * 0.35} fill="#ffffff" />
    </>
  )
}

/** An ellipse as a path, with a slight wobble so it reads hand-drawn. */
export function oval(cx: number, cy: number, rx: number, ry: number = rx): string {
  const k = 0.5523
  const w = rx * 0.04
  return [
    `M ${cx - rx} ${cy}`,
    `C ${cx - rx} ${cy - ry * k}, ${cx - rx * k} ${cy - ry - w}, ${cx} ${cy - ry}`,
    `C ${cx + rx * k + w} ${cy - ry}, ${cx + rx + w} ${cy - ry * k}, ${cx + rx} ${cy}`,
    `C ${cx + rx} ${cy + ry * k + w}, ${cx + rx * k} ${cy + ry}, ${cx} ${cy + ry}`,
    `C ${cx - rx * k - w} ${cy + ry}, ${cx - rx - w} ${cy + ry * k}, ${cx - rx} ${cy} Z`,
  ].join(' ')
}
