/** Small inline-SVG marks shared by the system-overlay HUD and cards. */

export type Tone = 'sys' | 'ok' | 'warn'

/** A right-pointing chevron, as on the system menu buttons. */
export function Chevron() {
  return (
    <svg className="chev" width="12" height="16" viewBox="0 0 12 16" aria-hidden="true">
      <path d="M2 1 L10 8 L2 15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="miter" />
    </svg>
  )
}

/** The status glyph: a warning triangle, a check ring, or a system diamond. */
export function Glyph({ tone }: { tone: Tone }) {
  if (tone === 'warn') {
    return (
      <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
        <path d="M17 2 L32 28 H2 Z" fill="currentColor" />
        <path d="M17 10 V19" stroke="#140608" strokeWidth="3.4" strokeLinecap="square" />
        <rect x="15.3" y="21.6" width="3.4" height="3.4" fill="#140608" />
      </svg>
    )
  }
  if (tone === 'ok') {
    return (
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="16" cy="16" r="10" fill="currentColor" opacity="0.25" />
        <path d="M10 16.5 L14.5 21 L22.5 11.5" fill="none" stroke="currentColor" strokeWidth="3" />
      </svg>
    )
  }
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <path d="M15 2 L28 15 L15 28 L2 15 Z" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M15 9 L21 15 L15 21 L9 15 Z" fill="currentColor" />
    </svg>
  )
}
