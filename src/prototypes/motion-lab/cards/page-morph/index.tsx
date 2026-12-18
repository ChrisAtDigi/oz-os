import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { bezierCss, useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './morph.module.css'

interface Place {
  id: string
  title: string
  meta: string
  blurb: string
  art: string
}

const PLACES: Place[] = [
  { id: 'dunes', title: 'Amber dunes', meta: 'Desert · 3 days', blurb: 'Warm ridges and a long, slow sunset.', art: styles.artDunes },
  { id: 'fjord', title: 'Quiet fjord', meta: 'Coast · 5 days', blurb: 'Still water between steep green walls.', art: styles.artFjord },
  { id: 'peaks', title: 'Violet peaks', meta: 'Mountains · 4 days', blurb: 'High passes that glow just after dusk.', art: styles.artPeaks },
]

interface TransitionHandle {
  finished: Promise<unknown>
}

type StartTransition = (update: () => void) => TransitionHandle

/** The View Transitions entry point, or null where the browser has none. */
function getStartTransition(): StartTransition | null {
  if (typeof document === 'undefined') return null
  const fn: unknown = Reflect.get(document, 'startViewTransition')
  if (typeof fn !== 'function') return null
  return (update) => fn.call(document, update) as TransitionHandle
}

/**
 * A view transition snapshots the whole document. These rules, present only
 * while one of ours runs, stop the rest of the page from crossfading and time
 * the two groups that belong to this pane.
 */
function injectTransitionStyle(name: string, seconds: number, ease: string): HTMLStyleElement {
  const hero = `${name}-hero`
  const page = `${name}-page`
  const el = document.createElement('style')
  el.textContent = `
::view-transition { pointer-events: none; }
::view-transition-old(root) { display: none; }
::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
::view-transition-group(${hero}),
::view-transition-group(${page}) { animation-duration: ${seconds}s; animation-timing-function: ${ease}; }
::view-transition-old(${hero}),
::view-transition-new(${hero}) { height: 100%; object-fit: cover; animation-duration: ${seconds}s; }
::view-transition-old(${page}),
::view-transition-new(${page}) { animation-duration: ${seconds}s; }
`
  document.head.append(el)
  return el
}

function PageMorph({ crafted, params }: DemoProps) {
  const [openId, setOpenId] = useState<string | null>(null)
  // The one item whose thumbnail and hero are paired in the running transition.
  const [morphId, setMorphId] = useState<string | null>(null)
  const { tokens, t, reduced } = useMotion()
  // Before and After are mounted together, so names must be unique per pane.
  const name = `vt-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const run = useRef(0)
  const styleEl = useRef<HTMLStyleElement | null>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const rowRefs = useRef(new Map<string, HTMLButtonElement>())
  const shownId = useRef(openId)

  // Reduced motion gets the opacity-only crossfade, as does an older browser.
  const start = crafted && !reduced ? getStartTransition() : null
  const mode = !crafted ? 'swap' : start ? 'morph' : 'fade'
  const seconds = t.seconds(params.duration)

  function clearStyle() {
    styleEl.current?.remove()
    styleEl.current = null
  }

  useEffect(
    () => () => {
      run.current += 1
      styleEl.current?.remove()
      styleEl.current = null
    },
    []
  )

  // Keep keyboard focus on the page that is now showing.
  useEffect(() => {
    const previous = shownId.current
    if (previous === openId) return
    shownId.current = openId
    if (openId) backRef.current?.focus({ preventScroll: true })
    else if (previous) rowRefs.current.get(previous)?.focus({ preventScroll: true })
  }, [openId])

  function navigate(next: string | null) {
    if (!start) {
      setOpenId(next)
      return
    }
    const token = ++run.current
    const finish = () => {
      // A newer transition owns the names and the style now.
      if (run.current !== token) return
      clearStyle()
      setMorphId(null)
    }
    clearStyle()
    styleEl.current = injectTransitionStyle(name, seconds, bezierCss(tokens.easeInOut))
    // Name the outgoing element before the browser takes its "old" snapshot.
    flushSync(() => setMorphId(next ?? openId))
    try {
      const transition = start(() => {
        flushSync(() => setOpenId(next))
      })
      transition.finished.then(finish, finish)
    } catch {
      setOpenId(next)
      finish()
    }
  }

  const place = PLACES.find((p) => p.id === openId) ?? null
  const named = (suffix: string, on: boolean): CSSProperties | undefined =>
    on ? { viewTransitionName: `${name}-${suffix}` } : undefined
  const pageName = named('page', morphId !== null)

  const content = place ? (
    <>
      <button ref={backRef} type="button" className={styles.back} onClick={() => navigate(null)}>
        ← Back
      </button>
      <div className={`${styles.hero} ${place.art}`} style={named('hero', morphId === place.id)} />
      <strong className={styles.title}>{place.title}</strong>
      <p className={styles.blurb}>{place.blurb}</p>
    </>
  ) : (
    <>
      <span className={styles.heading}>Places</span>
      <ul className={styles.list}>
        {PLACES.map((p) => (
          <li key={p.id}>
            <button
              ref={(el) => {
                if (el) rowRefs.current.set(p.id, el)
                else rowRefs.current.delete(p.id)
              }}
              type="button"
              className={styles.row}
              onClick={() => navigate(p.id)}
            >
              <span className={`${styles.thumb} ${p.art}`} style={named('hero', morphId === p.id)} />
              <span className={styles.rowText}>
                <strong>{p.title}</strong>
                <span>{p.meta}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )

  const pageKey = place ? place.id : 'list'

  return (
    <div className={`${demo.surface} ${styles.frame}`} data-mode={mode}>
      {mode === 'fade' ? (
        // No View Transitions (or reduced motion): the two pages crossfade.
        <AnimatePresence initial={false}>
          <motion.div
            key={pageKey}
            className={styles.page}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none' }}
            transition={{ duration: seconds, ease: tokens.easeOut }}
          >
            {content}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div key={pageKey} className={styles.page} style={pageName}>
          {content}
        </div>
      )}
    </div>
  )
}

const card: CardManifest = {
  id: 'page-morph',
  entries: [{ number: '6.9', section: 'extras' }],
  title: 'Page-to-page morph',
  principle: 'The thumbnail you pressed grows into the hero of the next page, so you never lose your place.',
  before: 'Hard page swap',
  after: 'Thumbnail becomes the hero',
  params: [{ key: 'duration', label: 'Morph time', default: 350, min: 100, max: 1200, step: 10, unit: 'ms' }],
  Demo: PageMorph,
}

export default card
