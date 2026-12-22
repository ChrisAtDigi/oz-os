import { AnimatePresence, motion } from 'framer-motion'
import { FARMER_COLOURS, BANNER_SLIDE_PX, SCORE_ROLL_MS, SCORE_ROLL_TRAVEL, type FarmerColour } from '../config'
import type { Player } from '../core/board'
import { useMotion } from '../../../motion'
import styles from '../gates.module.css'

export function ScoreRoll({ value, reduced }: { value: number; reduced: boolean }) {
  const { t } = useMotion()
  if (reduced) {
    return (
      <span className={styles.score} data-score={value}>
        {value}
      </span>
    )
  }
  const roll = { duration: t.seconds(SCORE_ROLL_MS), ease: t.base.ease }
  return (
    <span className={styles.score} data-score={value}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          className={styles.digit}
          initial={{ y: `${SCORE_ROLL_TRAVEL * 100}%`, opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: `${-SCORE_ROLL_TRAVEL * 100}%`, opacity: 0 }}
          transition={roll}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

export function Scoreboard(p: {
  names: [string, string]
  colours: [FarmerColour, FarmerColour]
  scores: [number, number]
  turn: Player
  banner: boolean
  reduced: boolean
}) {
  const { t } = useMotion()
  const sides: Player[] = [0, 1]
  const turnText = `${p.names[p.turn]}'s turn`
  const bannerMotion = p.reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: t.fast }
    : {
        initial: { opacity: 0, y: -BANNER_SLIDE_PX },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -BANNER_SLIDE_PX },
        transition: t.base,
      }

  return (
    <div className={styles.scoreboard}>
      {sides.map((s) => {
        const colour = FARMER_COLOURS[p.colours[s]]
        const active = p.turn === s
        return (
          <div
            key={s}
            className={styles.side}
            data-active={active ? s : undefined}
            style={{ ['--gf-farmer' as string]: colour }}
          >
            <span className={styles.swatch} aria-hidden="true" />
            <span className={styles.name}>{p.names[s]}</span>
            <ScoreRoll value={p.scores[s]} reduced={p.reduced} />
          </div>
        )
      })}
      <span className={styles.srOnly} role="status" aria-live="polite">
        {turnText}. {p.names[0]} {p.scores[0]}, {p.names[1]} {p.scores[1]}.
      </span>
      <AnimatePresence>
        {p.banner && (
          <motion.div
            key="banner"
            className={styles.banner}
            data-banner="true"
            aria-hidden="true"
            style={{ ['--gf-farmer' as string]: FARMER_COLOURS[p.colours[p.turn]] }}
            {...bannerMotion}
          >
            {turnText}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
