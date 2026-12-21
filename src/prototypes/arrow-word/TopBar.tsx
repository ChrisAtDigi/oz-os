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
}

/** Timer, hints used, and a menu with the puzzle's code (to copy), New puzzle and Pause. */
export function TopBar({ elapsedMs, hints, code, onCopy, onNew, onPause }: TopBarProps) {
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
  )
}
