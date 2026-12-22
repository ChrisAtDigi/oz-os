import { useEffect, useSyncExternalStore } from 'react'
import { resolveDevice, useDeviceStore, type DeviceMode } from '../stores/deviceStore'

const TOUCH_QUERY = '(pointer: coarse) and (hover: none)'

/** True on a touchscreen device whose main pointer can't hover (phones, tablets). */
export function isTouchLike(): boolean {
  return globalThis.matchMedia?.(TOUCH_QUERY).matches ?? false
}

function subscribeTouch(onChange: () => void): () => void {
  const mq = globalThis.matchMedia?.(TOUCH_QUERY)
  mq?.addEventListener('change', onChange)
  return () => mq?.removeEventListener('change', onChange)
}

/** The current mode, for code outside React (for example launching a window). */
export function currentDevice(): DeviceMode {
  return resolveDevice(useDeviceStore.getState().setting, isTouchLike())
}

/** The mode the shell runs in, updating live when the setting or device changes. */
export function useDeviceMode(): DeviceMode {
  const setting = useDeviceStore((s) => s.setting)
  const touch = useSyncExternalStore(subscribeTouch, isTouchLike, () => false)
  return resolveDevice(setting, touch)
}

/** Mirror the mode onto <html data-device> so CSS can size controls for fingers. */
export function useDeviceAttr(mode: DeviceMode): void {
  useEffect(() => {
    document.documentElement.dataset.device = mode
  }, [mode])
}
