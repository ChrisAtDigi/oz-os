import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motionValue, type MotionValue } from 'framer-motion'
import { useWindowFrame } from '../os/WindowManager/WindowContext'
import { useReducedMotion } from '../motion'
import styles from './lumen.module.css'

export interface HeroStage {
  /** 0 at the top of the page, 1 when the hero's scroll track is used up. */
  progress: MotionValue<number>
  /** Size of the hero area in CSS pixels. */
  width: number
  height: number
  /**
   * True while the hero should animate: its window is open and not minimised,
   * and the hero is still on screen. Loops must stop when this is false.
   */
  active: boolean
  /** True when motion should be reduced: draw one still frame instead. */
  reduced: boolean
}

const StageContext = createContext<HeroStage | null>(null)

/** Read the stage from inside a hero rendered by LumenPage. */
export function useHeroStage(): HeroStage {
  const stage = useContext(StageContext)
  if (!stage) throw new Error('useHeroStage must be used inside <LumenPage>')
  return stage
}

interface Props {
  /** Short name of the effect, shown in the corner label. */
  effect: string
  /** How it is triggered, for example "on scroll" or "cursor". */
  trigger: string
  tone?: 'light' | 'dark'
  /**
   * How many extra window-heights of scrolling the hero stays pinned for.
   * 0 for effects that do not use scroll; 1.5–2.5 for scroll-driven ones.
   */
  scrollLength?: number
  /** Background of the hero area (any CSS background). */
  background?: string
  children: ReactNode
}

const BELOW = [
  ['Selected work', 'Identity and site for a ceramics studio that fires once a month and sells out in a day.'],
  ['Approach', 'We start with one sentence the page has to say, then remove whatever does not help it.'],
  ['Studio', 'Four people, one room, a long table. We take on six projects a year.'],
]

/**
 * A page of the fictional studio site "Lumen": nav, a pinned hero, and enough
 * page below it to scroll through. Every hero-effect prototype renders one of
 * these and puts its effect inside as children.
 */
export function LumenPage({ effect, trigger, tone = 'dark', scrollLength = 0, background, children }: Props) {
  const frame = useWindowFrame()
  const reduced = useReducedMotion()
  const scroller = useRef<HTMLDivElement>(null)
  const progress = useMemo(() => motionValue(0), [])
  const [onScreen, setOnScreen] = useState(true)

  const navHeight = 44
  const heroHeight = Math.max(240, frame.height - navHeight)
  const trackExtra = heroHeight * scrollLength

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const onScroll = () => {
      const top = el.scrollTop
      progress.set(trackExtra > 0 ? Math.min(1, Math.max(0, top / trackExtra)) : 0)
      // The hero has left once the track and one hero-height have scrolled by.
      setOnScreen(top < trackExtra + heroHeight - 8)
    }
    onScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [progress, trackExtra, heroHeight])

  const stage = useMemo<HeroStage>(
    () => ({ progress, width: frame.width, height: heroHeight, active: frame.visible && onScreen, reduced }),
    [progress, frame.width, heroHeight, frame.visible, onScreen, reduced]
  )

  return (
    <div ref={scroller} className={`${styles.page} ${tone === 'light' ? styles.light : styles.dark}`}>
      <nav className={styles.nav} style={{ height: navHeight }}>
        <span className={styles.logo}>Lumen</span>
        <span className={styles.links}>
          <span>Work</span>
          <span>Studio</span>
          <span>Journal</span>
        </span>
        <span className={styles.cta}>Start a project</span>
      </nav>

      <section className={styles.track} style={{ height: heroHeight + trackExtra }}>
        <div className={styles.hero} style={{ height: heroHeight, top: navHeight, background }}>
          <StageContext.Provider value={stage}>{children}</StageContext.Provider>
          <span className={styles.label}>
            {effect} · {trigger}
          </span>
          {scrollLength > 0 && <span className={styles.hint}>Scroll ↓</span>}
        </div>
      </section>

      <section className={styles.below}>
        {BELOW.map(([title, body]) => (
          <article key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
        <footer>Lumen is a made-up studio, used here to show hero effects.</footer>
      </section>
    </div>
  )
}
