import type { CSSProperties } from 'react'
import { useReducedMotion } from '../../motion'
import { CONFIG } from './config'
import type { UpgradeKind } from './sim/types'
import styles from './hud.module.css'

export interface HudProps {
  health: number
  max: number
  /** Upgrades held, oldest first. The last is the next to be lost. */
  upgrades: UpgradeKind[]
  /** Whole seconds the buddy has left; 0 for no buddy. */
  buddyTime: number
  score: number
  stage: number
  /** How far the dash has recharged, 0 to 1 (1 is ready). Only shown while the dash is held. */
  dashCharge: number
}

const SEGMENTS = 10
const WEAPONS: UpgradeKind[] = ['spread', 'water', 'bomb']

/** How each held kind is shown: a glyph on a coloured badge, and a name for screen readers. */
const ICONS: Record<UpgradeKind, { glyph: string; name: string }> = {
  rapid: { glyph: '⚡', name: 'Rapid fire' },
  double: { glyph: '⇈', name: 'Double dart' },
  spread: { glyph: '⋔', name: 'Rubber-band spread' },
  water: { glyph: '≈', name: 'Water blaster' },
  bomb: { glyph: '●', name: 'Bomb lobber' },
  shield: { glyph: '◯', name: 'Shield bubble' },
  magnet: { glyph: 'U', name: 'Magnet' },
  dash: { glyph: '»', name: 'Dash' },
  buddy: { glyph: '☺', name: 'Buddy' },
  health: { glyph: '+', name: 'Health' },
}

/** Most of each boost, for its segment pips. */
const PIPS: Partial<Record<UpgradeKind, number>> = {
  rapid: CONFIG.rapidFireMax,
  double: CONFIG.dartCountMax - 1,
}

/** Health bar, upgrade row, score and stage, drawn over the game. */
export function Hud({ health, max, upgrades, buddyTime, score, stage, dashCharge }: HudProps) {
  const reduced = useReducedMotion()
  const percent = Math.max(0, Math.min(100, (health / max) * 100))
  const newest = upgrades[upgrades.length - 1]
  // The weapon in use is the newest one held; any below it wait their turn.
  const weapon = [...upgrades].reverse().find((u) => WEAPONS.includes(u))

  // One badge per kind held, in the order first received.
  const kinds: UpgradeKind[] = []
  for (const u of upgrades) if (!kinds.includes(u)) kinds.push(u)

  return (
    <div className={styles.hud}>
      <div className={styles.left}>
        <div className={styles.health} role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={max} aria-valuenow={health}>
          <span className={styles.heart} aria-hidden="true">
            ♥
          </span>
          <span className={styles.bar} aria-hidden="true">
            <span className={styles.trail} data-reduced={reduced ? 'true' : 'false'} style={{ width: `${percent}%` }} />
            <span className={styles.fill} data-low={percent <= 30 ? 'true' : 'false'} style={{ width: `${percent}%` }} />
            <span className={styles.segments} style={{ backgroundSize: `${100 / SEGMENTS}% 100%` }} />
          </span>
        </div>

        <ul className={styles.upgrades} aria-label="Upgrades">
          {kinds.map((kind) => {
            const held = upgrades.filter((u) => u === kind).length
            const pips = PIPS[kind]
            const next = kind === newest
            const isWeapon = WEAPONS.includes(kind)
            const charging = kind === 'dash' && dashCharge < 1
            return (
              <li
                key={kind}
                className={styles.upgrade}
                data-kind={kind}
                data-next={next ? 'true' : 'false'}
                data-weapon={isWeapon ? (kind === weapon ? 'current' : 'waiting') : undefined}
              >
                <span
                  className={styles.icon}
                  aria-hidden="true"
                  data-charging={charging ? 'true' : undefined}
                  style={kind === 'dash' ? ({ '--charge': `${Math.round(dashCharge * 100)}%` } as CSSProperties) : undefined}
                >
                  {ICONS[kind].glyph}
                </span>
                <span className={styles.label}>
                  {ICONS[kind].name}
                  {pips ? ` ${held} of ${pips}` : ''}
                  {isWeapon && kind !== weapon ? ', waiting' : ''}
                  {charging ? ', recharging' : ''}
                  {next ? ', next to lose' : ''}
                </span>
                {pips !== undefined && (
                  <span className={styles.pips} aria-hidden="true">
                    {Array.from({ length: pips }, (_, i) => (
                      <span key={i} data-on={i < held ? 'true' : 'false'} />
                    ))}
                  </span>
                )}
              </li>
            )
          })}
          {buddyTime > 0 && (
            <li className={styles.upgrade} data-kind="buddy">
              <span className={styles.icon} aria-hidden="true">
                {ICONS.buddy.glyph}
              </span>
              <span className={styles.timer}>
                <span className={styles.label}>Buddy </span>
                {buddyTime}s
              </span>
            </li>
          )}
        </ul>
      </div>

      <div className={styles.right}>
        <span className={styles.score}>{score}</span>
        <span className={styles.stage}>STAGE {stage}</span>
      </div>
    </div>
  )
}

/** Points of the comic burst behind the stage word: a ring of uneven spikes, the same every time. */
function burstPoints(spikes: number): string {
  const points: string[] = []
  let seed = 7
  for (let i = 0; i < spikes * 2; i++) {
    seed = (seed * 16807) % 2147483647
    const jitter = seed / 2147483647
    const outer = i % 2 === 0
    const r = outer ? 46 + jitter * 4 : 31 + jitter * 4
    const angle = (i / (spikes * 2)) * Math.PI * 2 + (jitter - 0.5) * 0.12
    // A wide burst: the word is longer than it is tall.
    points.push(`${(50 + Math.cos(angle) * r * 1.5).toFixed(1)},${(50 + Math.sin(angle) * r).toFixed(1)}`)
  }
  return points.join(' ')
}

const BURST = burstPoints(14)

/** The comic burst shown in the middle of the screen as a stage begins. */
export function StageBurst({ stage }: { stage: number }) {
  const reduced = useReducedMotion()
  return (
    <div className={styles.burst} data-reduced={reduced ? 'true' : 'false'} role="status">
      <svg className={styles.burstShape} viewBox="-25 0 150 100" aria-hidden="true">
        <polygon points={BURST} className={styles.burstInk} transform="translate(2 4)" />
        <polygon points={BURST} className={styles.burstFill} />
      </svg>
      <span className={styles.burstWord}>STAGE {stage}!</span>
    </div>
  )
}

