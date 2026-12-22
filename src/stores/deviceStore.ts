import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** What the owner chose in Settings → System. */
export type DeviceSetting = 'auto' | 'tablet' | 'desktop'
/** The mode the shell actually runs in. */
export type DeviceMode = 'tablet' | 'desktop'

export const DEVICE_SETTINGS: readonly DeviceSetting[] = ['auto', 'tablet', 'desktop']

export function sanitizeSetting(value: unknown): DeviceSetting {
  return DEVICE_SETTINGS.includes(value as DeviceSetting) ? (value as DeviceSetting) : 'auto'
}

/** Auto means tablet on a touchscreen that can't hover. */
export function resolveDevice(setting: DeviceSetting, touchLike: boolean): DeviceMode {
  if (setting === 'auto') return touchLike ? 'tablet' : 'desktop'
  return setting
}

interface DeviceState {
  setting: DeviceSetting
  setSetting: (setting: DeviceSetting) => void
}

export const useDeviceStore = create<DeviceState>()(
  persist(
    (set) => ({
      setting: 'auto',
      setSetting: (setting) => set({ setting: sanitizeSetting(setting) }),
    }),
    {
      name: 'oz-os-device',
      merge: (saved, current) => ({
        ...current,
        setting: sanitizeSetting((saved as Partial<DeviceState> | undefined)?.setting),
      }),
    }
  )
)
