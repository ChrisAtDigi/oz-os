interface Stacked {
  id: string
  appId: string
  zIndex: number
  state: 'normal' | 'minimized' | 'maximized'
}

/** The showing (not minimised) window on top, if any. */
export function topShowing<T extends Stacked>(windows: T[]): T | undefined {
  return windows
    .filter((w) => w.state !== 'minimized')
    .reduce<T | undefined>((top, w) => (!top || w.zIndex > top.zIndex ? w : top), undefined)
}

/**
 * Opening the open-windows view covers the game without taking its focus, so
 * the game on top must be paused by hand. Returns its window id, if any.
 */
export function pauseTargetOnSwitch<T extends Stacked>(
  windows: T[],
  isPausable: (appId: string) => boolean
): string | undefined {
  const top = topShowing(windows)
  return top && isPausable(top.appId) ? top.id : undefined
}
