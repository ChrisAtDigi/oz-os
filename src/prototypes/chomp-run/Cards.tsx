import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { PU, PU_KINDS } from './config'
import type { Card } from './engine'
import { Chevron, Glyph, type Tone } from './hudParts'
import { BOX_COLOR } from './render/powerbox'
import { SKINS, skinById, skinPreview, type SkinId } from './render/skins'
import styles from './chomp.module.css'

const CATS = ['Gear', 'Weapons', 'Skills', 'Magic'] as const

interface Props {
  card: Card
  /** Whether this window has focus, so the main button may take the keyboard. */
  focused: boolean
  onStart(): void
  onProceed(): void
  onResume(): void
  onBuy(index: number): void
  /** The ball's current skin, and how to change it. */
  skin: SkinId
  onSkin(id: SkinId): void
  /** Auto-roll on or off, and how to change it (shown on the pause card). */
  autoRoll: boolean
  onAutoRoll(on: boolean): void
}

const legend = PU_KINDS.filter((k) => PU[k].w > 0)

/** Each card's tick code in the frame header, like a system screen's function number. */
const CODES: Record<Card['kind'], string> = { menu: 'FN_01', clear: 'FN_02', shop: 'FN_03', over: 'FN_04', paused: 'FN_00' }

/** A system readout line: a status word, a glyph and a striped progress chevron. */
function Status({ tone, word, sub }: { tone: Tone; word: string; sub: string }) {
  return (
    <div className={styles.status} data-tone={tone}>
      <Glyph tone={tone} />
      <div>
        <strong>{word}</strong>
        <small>{sub}</small>
      </div>
      <i className={styles.statusBar} aria-hidden="true" />
    </div>
  )
}

/** The menu, level-clear, shop, game-over and paused cards, drawn as system screens. */
/** The menu's ball picker: a large view of the chosen ball and a row of round swatches. */
function SkinPicker({ skin, onSkin }: { skin: SkinId; onSkin(id: SkinId): void }) {
  return (
    <div className={styles.skins}>
      <div className={styles.skinNow}>
        <img src={skinPreview(skin)} alt="" />
        <b>{skinById(skin).name}</b>
      </div>
      <div className={styles.skinRow} role="radiogroup" aria-label="Ball skin">
        {SKINS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={s.id === skin}
            aria-label={s.name}
            title={s.name}
            onClick={() => onSkin(s.id)}
          >
            <img src={skinPreview(s.id)} alt="" />
          </button>
        ))}
      </div>
    </div>
  )
}

export function Cards({ card, focused, onStart, onProceed, onResume, onBuy, skin, onSkin, autoRoll, onAutoRoll }: Props) {
  const go = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const shownKind = useRef<Card['kind'] | null>(null)

  // The main button takes the keyboard when a card opens, as the original did,
  // and again if a shop purchase disabled the button that had it.
  useEffect(() => {
    if (!focused) return
    const fresh = shownKind.current !== card.kind
    shownKind.current = card.kind
    const active = document.activeElement
    const lost = !box.current?.contains(active) || (active instanceof HTMLButtonElement && active.disabled)
    if (fresh || lost) go.current?.focus({ preventScroll: true })
  }, [card, focused])

  let body: ReactNode
  let label: string
  let action: () => void
  let tone: Tone = 'sys'

  switch (card.kind) {
    case 'menu':
      label = 'Enter the maze'
      action = onStart
      body = (
        <>
          <div className={styles.eyebrow}>Working prototype</div>
          <h1>
            Chomp
            <br />
            Run
          </h1>
          <p>
            Roll through the maze collecting coins. Find the glowing portal door before the timer runs out and the corridors cave in. After every
            second level, spend your coins at the Stairwell Shop.
          </p>
          <div className={styles.eyebrow}>Your ball</div>
          <SkinPicker skin={skin} onSkin={onSkin} />
          <div className={styles.eyebrow}>Controls</div>
          <div className={styles.controls}>
            <div>
              <kbd>Swipe ← →</kbd>
              <span>Turn at the next junction</span>
            </div>
            <div>
              <kbd>Swipe ↓</kbd>
              <span>Turn around</span>
            </div>
            <div>
              <kbd>Tap</kbd>
              <span>Go, if you're stopped at a wall</span>
            </div>
          </div>
          <div className={styles.eyebrow}>Power-ups and gear</div>
          <div className={styles.legend}>
            {legend.map((k) => (
              <div key={k} style={{ '--c': BOX_COLOR[k] } as CSSProperties}>
                <span />
                <b>{PU[k].name}</b>
                <em>{PU[k].desc}</em>
              </div>
            ))}
          </div>
        </>
      )
      break
    case 'clear':
      label = card.shopNext ? 'Visit the shop' : 'Take the stairs'
      action = onProceed
      tone = 'ok'
      body = (
        <>
          <div className={styles.eyebrow}>Stairwell found</div>
          <Status tone="ok" word="Clear" sub={`Floor ${card.level} secured`} />
          <h2>Level {card.level} cleared</h2>
          <div className={styles.rows}>
            <div>
              <span>Coins collected</span>
              <b>{card.coins}</b>
            </div>
            <div>
              <span>Mobs munched</span>
              <b>{card.kills}</b>
            </div>
            <div>
              <span>Time bonus</span>
              <b>+{card.bonus}</b>
            </div>
            <div>
              <span>Coins to spend</span>
              <b>{card.wallet}</b>
            </div>
          </div>
          <p>
            {card.shopNext
              ? 'The Stairwell Shop is open on the landing below.'
              : `Level ${card.level + 1} is bigger, with more mobs. The shop opens after level ${card.level + 1}.`}
          </p>
        </>
      )
      break
    case 'shop':
      label = `Descend to level ${card.level + 1}`
      action = onProceed
      body = (
        <>
          <div className={styles.eyebrow}>Between floors</div>
          <h2>Stairwell Shop</h2>
          <div className={styles.wallet}>
            <span className={styles.coinIco} />
            {card.wallet}
          </div>
          <div className={styles.shop}>
            {CATS.map((c) => (
              <div key={c}>
                <h3>{c}</h3>
                {card.rows
                  .filter((r) => r.cat === c)
                  .map((r) => (
                    <div className={styles.item} key={r.index}>
                      <b>{r.name}</b>
                      <em>{r.desc}</em>
                      {r.owned ? (
                        <button type="button" data-owned="" disabled>
                          {r.owned}
                        </button>
                      ) : (
                        <button type="button" disabled={!r.affordable} onClick={() => onBuy(r.index)}>
                          {r.price} coins
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </>
      )
      break
    case 'over':
      label = 'Play again'
      action = onStart
      tone = 'warn'
      body = (
        <>
          <div className={styles.eyebrow}>{card.why === 'buried' ? 'Out of time' : 'Out of lives'}</div>
          <Status tone="warn" word="Warning" sub={card.why === 'buried' ? 'Collapse detected' : 'Runner down'} />
          <h2>{card.why === 'buried' ? 'The corridors caved in' : 'Caught by a mob'}</h2>
          <div className={styles.big}>{card.earned}</div>
          <div className={styles.rows}>
            <div>
              <span>Reached</span>
              <b>Level {card.level}</b>
            </div>
            <div>
              <span>Best run</span>
              <b>
                {card.best}
                {card.isBest && card.earned > 0 ? ' · new' : ''}
              </b>
            </div>
          </div>
        </>
      )
      break
    case 'paused':
      label = 'Resume'
      action = onResume
      body = (
        <>
          <div className={styles.eyebrow}>Standby</div>
          <h2>Paused</h2>
          <p>
            Level {card.level} · {card.secs} seconds left
          </p>
          <div className={styles.toggleRow}>
            <span>
              <b>Auto-roll</b>
              <em>{autoRoll ? 'The ball keeps rolling on its own.' : 'Hold and drag up to roll. Drag further to go faster.'}</em>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={autoRoll}
              aria-label="Auto-roll"
              className={styles.toggle}
              onClick={() => onAutoRoll(!autoRoll)}
            >
              <i />
            </button>
          </div>
        </>
      )
      break
  }

  return (
    <div className={styles.overlay}>
      <div ref={box} className={styles.shell} data-tone={tone} role="dialog" aria-label={label}>
        <div className={styles.frame}>
          <div className={styles.frameHead} aria-hidden="true">
            <span>SYS // CHOMP</span>
            <i />
            <span>{CODES[card.kind]}</span>
          </div>
          <div className={styles.card}>{body}</div>
          <div className={styles.go}>
            <button ref={go} className={styles.btn} type="button" onClick={action}>
              <span>{label}</span>
              <Chevron />
            </button>
            <i className={styles.hatch} aria-hidden="true" />
          </div>
          <div className={styles.frameFoot} aria-hidden="true">
            <i />
            <span>001</span>
          </div>
        </div>
      </div>
    </div>
  )
}
