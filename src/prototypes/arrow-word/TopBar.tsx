import { useEffect, useRef, useState } from 'react'
import { useOnClickOutside } from '../../hooks/useOnClickOutside'
import { formatTime } from './shell'
import styles from './arrowWord.module.css'

interface TopBarProps {
  elapsedMs: number
  hints: number
  code: string
  onCopy: (text: string) => Promise<boolean>
  onNew: () => void
  onPause: () => void
  /** Full screen on or off; null where the browser can't (then the button is hidden). */
  fullScreen: { on: boolean; toggle: () => void } | null
  /** Receives the board's zoom buttons, when the grid can zoom. */
  zoomSlot: (el: HTMLDivElement | null) => void
}

/** Four corners pointing out (enter full screen) or in (leave it). */
function FullScreenIcon({ on }: { on: boolean }) {
  const d = on
    ? 'M6 2V6H2M10 2V6H14M6 14V10H2M10 14V10H14'
    : 'M2 6V2H6M14 6V2H10M2 10V14H6M14 10V14H10'
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Timer, hints used, and a menu with the puzzle's code (to copy), New puzzle and Pause. */
export function TopBar({ elapsedMs, hints, code, onCopy, onNew, onPause, fullScreen, zoomSlot }: TopBarProps) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  useOnClickOutside(menu, () => setOpen(false))

  useEffect(() => {
    if (!open) setCopied(null)
  }, [open])

  const copy = async () => setCopied((await onCopy(code)) ? 'yes' : 'no')

  return (
    <div className={styles.topBar}>
      <span className={styles.timer} aria-label={`Time ${formatTime(elapsedMs)}`}>
        ⏱ {formatTime(elapsedMs)}
      </span>
      <span className={styles.hintsUsed} aria-label={`${hints} hints used`}>
        💡 {hints}
      </span>
      <div className={styles.topButtons}>
        <div ref={zoomSlot} className={styles.zoomSlot} />
        {fullScreen && (
          <button
            type="button"
            className={styles.iconButton}
            aria-label={fullScreen.on ? 'Leave full screen' : 'Full screen'}
            aria-pressed={fullScreen.on}
            onClick={fullScreen.toggle}
          >
            <FullScreenIcon on={fullScreen.on} />
          </button>
        )}
        <div className={styles.menuWrap} ref={menu}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Menu"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            ⋯
          </button>
          {open && (
            <div className={styles.menu} role="menu">
              <p className={styles.menuCode}>
                Code <strong>{code}</strong>
              </p>
              <button type="button" role="menuitem" className={styles.menuItem} onClick={copy}>
                {copied === 'yes' ? 'Copied' : copied === 'no' ? 'Copy failed: select the code' : 'Copy code'}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => {
                  setOpen(false)
                  onNew()
                }}
              >
                New puzzle
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => {
                  setOpen(false)
                  onPause()
                }}
              >
                Pause
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
