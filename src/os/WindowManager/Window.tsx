import { useRef, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useWindowStore, type WindowInstance } from '../../stores/windowStore'
import { useMotion } from '../../motion'
import styles from './Window.module.css'

interface Props {
  window: WindowInstance
  children: ReactNode
}

export function Window({ window: win, children }: Props) {
  const { focusWindow, closeWindow, moveWindow, setWindowState } = useWindowStore()
  const dragStart = useRef<{ mx: number; my: number; wx: number; wy: number } | null>(null)
  const { tokens, t } = useMotion()

  if (win.state === 'minimized') return null

  const isMax = win.state === 'maximized'

  function onTitleMouseDown(e: React.MouseEvent) {
    if (isMax) return
    focusWindow(win.id)
    dragStart.current = { mx: e.clientX, my: e.clientY, wx: win.x, wy: win.y }

    function onMove(ev: MouseEvent) {
      if (!dragStart.current) return
      const dx = ev.clientX - dragStart.current.mx
      const dy = ev.clientY - dragStart.current.my
      moveWindow(win.id, dragStart.current.wx + dx, dragStart.current.wy + dy)
    }

    function onUp() {
      dragStart.current = null
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const style = isMax
    ? {
        top: 'var(--vibe-topbar-height, 32px)',
        left: 0,
        right: 0,
        bottom: 'calc(var(--vibe-dock-height, 56px) + 20px)',
        width: 'auto',
        height: 'auto',
      }
    : {
        top: win.y,
        left: win.x,
        width: win.width,
        height: win.height,
      }

  return (
    <motion.div
      className={`${styles.window} ${win.focused ? styles.focused : ''}`}
      style={{ ...style, zIndex: win.zIndex, pointerEvents: 'all' }}
      initial={{ opacity: 0, scale: tokens.popScale }}
      animate={{ opacity: 1, scale: 1, transition: t.base }}
      exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
      onMouseDown={() => focusWindow(win.id)}
    >
      {/* Title bar */}
      <div className={styles.titleBar} onMouseDown={onTitleMouseDown}>
        {/* macOS-style traffic lights */}
        <div className={styles.controls}>
          <button
            className={`${styles.ctrl} ${styles.close}`}
            onClick={() => closeWindow(win.id)}
            title="Close"
          />
          <button
            className={`${styles.ctrl} ${styles.min}`}
            onClick={() => setWindowState(win.id, 'minimized')}
            title="Minimize"
          />
          <button
            className={`${styles.ctrl} ${styles.max}`}
            onClick={() => setWindowState(win.id, isMax ? 'normal' : 'maximized')}
            title={isMax ? 'Restore' : 'Maximize'}
          />
        </div>
        <span className={styles.title}>{win.title}</span>
        <div style={{ width: 60 }} />
      </div>

      {/* Content */}
      <div className={styles.content}>{children}</div>
    </motion.div>
  )
}
