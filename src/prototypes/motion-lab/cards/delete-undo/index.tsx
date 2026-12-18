import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './undo.module.css'

/** Demo data. Rows always render in this order, so an undone row returns to its own place. */
const ITEMS = [
  { id: 'notes', name: 'Meeting notes' },
  { id: 'photos', name: 'Holiday photos' },
  { id: 'invoice', name: 'Draft invoice' },
]

function nameOf(id: string | null): string {
  return ITEMS.find((item) => item.id === id)?.name ?? ''
}

function BinIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path d="M2 3.5h8M4.5 3.5v-1h3v1M3 3.5l.5 6.5h5l.5-6.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function DeleteUndo({ crafted, params }: DemoProps) {
  const [deleted, setDeleted] = useState<string[]>([])
  /** Before: the row waiting for an answer. */
  const [confirming, setConfirming] = useState<string | null>(null)
  /** After: the row that can still be brought back. */
  const [undoable, setUndoable] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const { tokens, t, reduced } = useMotion()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    if (confirming) cancelRef.current?.focus()
  }, [confirming])

  const rows = ITEMS.filter((item) => !deleted.includes(item.id))

  function holdToast() {
    window.clearTimeout(timer.current)
  }

  function startToastTimer() {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setUndoable(null), t.seconds(params.toastVisible) * 1000)
  }

  function remove(id: string) {
    setDeleted((ids) => [...ids, id])
  }

  function askOrDelete(id: string) {
    if (!crafted) {
      setConfirming(id)
      return
    }
    remove(id)
    setUndoable(id)
    startToastTimer()
  }

  function confirmDelete() {
    if (confirming) remove(confirming)
    setConfirming(null)
  }

  function undo() {
    if (!undoable) return
    window.clearTimeout(timer.current)
    setDeleted((ids) => ids.filter((id) => id !== undoable))
    setUndoable(null)
  }

  function restore() {
    window.clearTimeout(timer.current)
    setDeleted([])
    setUndoable(null)
    setConfirming(null)
  }

  function onDialogKey(event: KeyboardEvent) {
    if (event.key === 'Escape') setConfirming(null)
  }

  const collapse = { duration: t.seconds(params.collapse), ease: tokens.easeInOut }
  // Reduced motion: the row fades and the gap closes at once.
  const collapsed = reduced ? { opacity: 0 } : { opacity: 0, height: 0 }
  const open = reduced ? { opacity: 1 } : { opacity: 1, height: 'auto' }

  const toastHidden = reduced ? { opacity: 0 } : { opacity: 0, y: params.rise }
  const toastShown = reduced ? { opacity: 1 } : { opacity: 1, y: 0 }

  const rowContent = (item: { id: string; name: string }) => (
    <div className={styles.row}>
      <i className={styles.dot} aria-hidden />
      <span className={styles.name}>{item.name}</span>
      <button type="button" className={styles.delete} onClick={() => askOrDelete(item.id)} aria-label={`Delete ${item.name}`}>
        <BinIcon />
      </button>
    </div>
  )

  return (
    <div className={styles.stage}>
      <div className={styles.listArea} inert={confirming !== null}>
        <ul className={styles.list} aria-label="Files">
          {crafted ? (
            <AnimatePresence initial={false}>
              {rows.map((item) => (
                <motion.li
                  key={item.id}
                  className={styles.item}
                  initial={collapsed}
                  animate={open}
                  exit={collapsed}
                  transition={collapse}
                >
                  {rowContent(item)}
                </motion.li>
              ))}
            </AnimatePresence>
          ) : (
            rows.map((item) => (
              <li key={item.id} className={styles.item}>
                {rowContent(item)}
              </li>
            ))
          )}
        </ul>

        {rows.length === 0 && (
          <div className={styles.empty}>
            <span className={demo.muted}>Nothing left.</span>
            <button type="button" className={styles.textButton} onClick={restore}>
              Restore list
            </button>
          </div>
        )}
      </div>

      {!crafted && confirming && (
        <div className={styles.scrim}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={`Delete ${nameOf(confirming)}?`}
            className={`${demo.surface} ${styles.dialog}`}
            onKeyDown={onDialogKey}
          >
            <span className={styles.dialogTitle}>Are you sure?</span>
            <span className={styles.dialogText}>“{nameOf(confirming)}” will be deleted.</span>
            <div className={styles.dialogButtons}>
              <button ref={cancelRef} type="button" className={styles.small} onClick={() => setConfirming(null)}>
                Cancel
              </button>
              <button type="button" className={`${styles.small} ${styles.smallDanger}`} onClick={confirmDelete}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {crafted && (
        <div className={styles.toastSlot}>
          <AnimatePresence>
            {undoable && (
              <motion.div
                role="status"
                className={`${demo.surface} ${styles.toast}`}
                initial={toastHidden}
                animate={{ ...toastShown, transition: t.base }}
                exit={{ ...toastHidden, transition: t.exit }}
                onMouseEnter={holdToast}
                onMouseLeave={startToastTimer}
                onFocus={holdToast}
                onBlur={startToastTimer}
              >
                <span className={styles.toastText}>{nameOf(undoable)} deleted</span>
                <button type="button" className={styles.undo} onClick={undo}>
                  Undo
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}

const card: CardManifest = {
  id: 'delete-undo',
  entries: [{ number: '6.3', section: 'extras' }],
  title: 'Delete with undo',
  principle: 'Delete at once and offer Undo, instead of asking first. The row collapses and can come back to its place.',
  before: '“Are you sure?” every time',
  after: 'Instant delete, Undo toast',
  params: [
    { key: 'collapse', label: 'Row collapse', default: 220, min: 60, max: 1000, step: 10, unit: 'ms' },
    { key: 'toastVisible', label: 'Toast visible', default: 5000, min: 1000, max: 10000, step: 250, unit: 'ms' },
    { key: 'rise', label: 'Toast travel', default: 12, min: 0, max: 32, step: 1, unit: 'px' },
  ],
  Demo: DeleteUndo,
}

export default card
