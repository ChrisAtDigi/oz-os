export const HEADLINE = 'Drift.'
export const SUBLINE = 'A studio that moves slowly, on purpose.'
export const HEADLINE_FAMILY = "Georgia, 'Times New Roman', serif"
export const SUBLINE_FAMILY = "'Helvetica Neue', 'Segoe UI', Arial, sans-serif"

/** Colours shared by the canvas scene and the plain-HTML fallback. */
export const PALETTE = {
  deep: '#06171f',
  mid: '#0b3540',
  shallow: '#11545a',
  text: '#f6f1e7',
  sun: '255, 164, 112',
  sunEdge: '255, 104, 92',
  cool: '96, 226, 212',
}

/**
 * Paint the still picture that the shader then ripples: water-coloured
 * gradient, a soft sun, faint horizon lines and the headline.
 * `w` and `h` are in canvas pixels; `scale` is canvas pixels per CSS pixel.
 */
export function paintScene(ctx: CanvasRenderingContext2D, w: number, h: number, scale: number): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0)

  const water = ctx.createLinearGradient(0, 0, 0, h)
  water.addColorStop(0, PALETTE.deep)
  water.addColorStop(0.55, PALETTE.mid)
  water.addColorStop(1, PALETTE.shallow)
  ctx.fillStyle = water
  ctx.fillRect(0, 0, w, h)

  // Sun, up and to the right, half behind the headline.
  const sunX = w * 0.66
  const sunY = h * 0.4
  const sunR = Math.min(w, h) * 0.34
  const sun = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 1.9)
  sun.addColorStop(0, `rgba(${PALETTE.sun}, 0.98)`)
  sun.addColorStop(0.5, `rgba(${PALETTE.sun}, 0.95)`)
  sun.addColorStop(0.53, `rgba(${PALETTE.sunEdge}, 0.34)`)
  sun.addColorStop(1, `rgba(${PALETTE.sunEdge}, 0)`)
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, w, h)

  // A cool glow low on the left to balance it.
  const cool = ctx.createRadialGradient(w * 0.16, h * 0.92, 0, w * 0.16, h * 0.92, Math.max(w, h) * 0.5)
  cool.addColorStop(0, `rgba(${PALETTE.cool}, 0.3)`)
  cool.addColorStop(1, `rgba(${PALETTE.cool}, 0)`)
  ctx.fillStyle = cool
  ctx.fillRect(0, 0, w, h)

  // Horizon lines, closer together towards the top, so the ripple has edges to bend.
  ctx.fillStyle = 'rgba(246, 241, 231, 0.13)'
  const lineHeight = Math.max(1, Math.round(scale))
  for (let i = 0; i < 9; i++) {
    const y = h * (0.6 + 0.4 * Math.pow(i / 9, 1.7))
    ctx.fillRect(0, Math.round(y), w, lineHeight)
  }

  // Headline, sized to the hero and shrunk if it would not fit across.
  ctx.fillStyle = PALETTE.text
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  let size = Math.min(h * 0.5, w * 0.34)
  ctx.font = `italic 400 ${size}px ${HEADLINE_FAMILY}`
  const measured = ctx.measureText(HEADLINE).width
  if (measured > w * 0.84) {
    size *= (w * 0.84) / measured
    ctx.font = `italic 400 ${size}px ${HEADLINE_FAMILY}`
  }
  const baseline = h * 0.5 + size * 0.3
  ctx.fillText(HEADLINE, w / 2, baseline)

  const small = Math.max(12 * scale, Math.min(17 * scale, size * 0.075))
  ctx.font = `400 ${small}px ${SUBLINE_FAMILY}`
  ctx.fillStyle = 'rgba(246, 241, 231, 0.74)'
  ctx.fillText(SUBLINE, w / 2, baseline + size * 0.22 + small)
}
