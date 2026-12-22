import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useWindowStore, type WindowInstance } from '../../stores/windowStore'
import { useMotion } from '../../motion'
import { RESIZE_DIRS, moveRect, resizeRect, type Rect, type ResizeDir } from './geometry'
import { WindowFrameContext, type WindowFrame } from './WindowContext'
import { useDeviceMode } from '../useDeviceMode'
import styles from './Window.module.css'

interface Props {
  window: WindowInstance
  children: ReactNode
}

export function Window({ window: win, children }: Props) {
  const { focusWindow, closeWindow, setWindowRect, setWindowState } = useWindowStore()
  const { tokens, t } = useMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [contentSize, setContentSize] = useState({ width: 0, height: 0 })

  const tablet = useDeviceMode() === 'tablet'
  const isMax = win.state === 'maximized'
  const isMin = win.state === 'minimized'

  useLayoutEffect(() => {
    const el = contentRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      // Hidden (minimised) windows report 0; keep the last real size.
      if (width === 0 && height === 0) return
      setContentSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      )
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const frame = useMemo<WindowFrame>(
    () => ({
      windowId: win.id,
      width: contentSize.width,
      height: contentSize.height,
      visible: !isMin,
      focused: win.focused,
      pauseSignal: win.pauseSignal,
    }),
    [win.id, contentSize.width, contentSize.height, isMin, win.focused, win.pauseSignal]
  )

  /** Start dragging the title bar ('move') or an edge/corner. */
  function startGesture(e: React.PointerEvent, mode: 'move' | ResizeDir) {
    if (e.button !== 0 || isMax) return
    e.preventDefault()
    focusWindow(win.id)

    const start: Rect = { x: win.x, y: win.y, width: win.width, height: win.height }
    const originX = e.clientX
    const originY = e.clientY
    const parent = rootRef.current?.parentElement
    const workspace = parent ? { width: parent.clientWidth, height: parent.clientHeight } : undefined

    document.body.style.userSelect = 'none'

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - originX
      const dy = ev.clientY - originY
      setWindowRect(
        win.id,
        mode === 'move' ? moveRect(start, dx, dy, workspace) : resizeRect(start, mode, dx, dy)
      )
    }

    function onUp() {
      document.body.style.userSelect = ''
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  function toggleMaximize() {
    // A tablet keeps every window full screen.
    if (tablet) return
    setWindowState(win.id, isMax ? 'normal' : 'maximized')
  }

  const style = isMax
    ? {
        top: 0,
        left: 0,
        right: 0,
        // A tablet's nav bar replaces the dock while a window is showing.
        bottom: tablet ? 'var(--oz-nav-height)' : 'calc(var(--vibe-dock-height, 56px) + 20px)',
        width: 'auto',
        height: 'auto',
      }
    : {
        top: win.y,
        left: win.x,
        width: win.width,
        height: win.height,
      }

  const stop = (e: React.PointerEvent) => e.stopPropagation()

  return (
    <motion.div
      ref={rootRef}
      className={`${styles.window} ${win.focused ? styles.focused : ''} ${isMax ? styles.maximized : ''}`}
      style={{ ...style, zIndex: win.zIndex, pointerEvents: 'all', display: isMin ? 'none' : undefined }}
      initial={{ opacity: 0, scale: tokens.popScale }}
      animate={{ opacity: 1, scale: 1, transition: t.base }}
      exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
      onPointerDown={() => focusWindow(win.id)}
      role="dialog"
      aria-label={win.title}
    >
      <div
        className={styles.titleBar}
        onPointerDown={(e) => startGesture(e, 'move')}
        onDoubleClick={toggleMaximize}
      >
        <div className={styles.controls} onPointerDown={stop} onDoubleClick={(e) => e.stopPropagation()}>
          <button
            className={`${styles.ctrl} ${styles.close}`}
            onClick={() => closeWindow(win.id)}
            title="Close"
            aria-label="Close"
          />
          <button
            className={`${styles.ctrl} ${styles.min}`}
            onClick={() => setWindowState(win.id, 'minimized')}
            title="Minimize"
            aria-label="Minimize"
          />
          {!tablet && (
            <button
              className={`${styles.ctrl} ${styles.max}`}
              onClick={toggleMaximize}
              title={isMax ? 'Restore' : 'Maximize'}
              aria-label={isMax ? 'Restore' : 'Maximize'}
            />
          )}
        </div>
        <span className={styles.title}>{win.title}</span>
        <div style={{ width: 60 }} />
      </div>

      <div ref={contentRef} className={styles.content}>
        <WindowFrameContext.Provider value={frame}>{children}</WindowFrameContext.Provider>
      </div>

      {!isMax &&
        RESIZE_DIRS.map((dir) => (
          <div
            key={dir}
            className={`${styles.handle} ${styles[`handle_${dir}`]}`}
            onPointerDown={(e) => {
              e.stopPropagation()
              startGesture(e, dir)
            }}
          />
        ))}
    </motion.div>
  )
}
