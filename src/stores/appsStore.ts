import { create } from 'zustand'

export interface AppDefinition {
  id: string
  label: string
  icon: string   // emoji or icon component name
  defaultWidth?: number
  defaultHeight?: number
  pinned: boolean
}

const defaultApps: AppDefinition[] = [
  { id: 'files',         label: 'Files',           icon: '📁', defaultWidth: 760,  defaultHeight: 500, pinned: true  },
  { id: 'dashboard',     label: 'Dashboard',       icon: '📊', defaultWidth: 900,  defaultHeight: 600, pinned: true  },
  { id: 'settings',      label: 'Settings',        icon: '⚙️', defaultWidth: 640,  defaultHeight: 480, pinned: true  },
  { id: 'cryptomonitor', label: 'Crypto Monitor',  icon: '₿',  defaultWidth: 680,  defaultHeight: 520, pinned: true  },
  { id: 'weathercenter', label: 'Weather Center',  icon: '🌤', defaultWidth: 600,  defaultHeight: 480, pinned: true  },
  { id: 'countryintel',  label: 'Country Intel',   icon: '🌍', defaultWidth: 720,  defaultHeight: 520, pinned: true  },
  { id: 'globalevents',  label: 'Global Events',   icon: '🌋', defaultWidth: 680,  defaultHeight: 560, pinned: true  },
]

interface AppsState {
  apps: AppDefinition[]
  registerApp: (app: AppDefinition) => void
}

export const useAppsStore = create<AppsState>((set) => ({
  apps: defaultApps,
  registerApp: (app) =>
    set((s) => ({
      apps: s.apps.some((a) => a.id === app.id) ? s.apps : [...s.apps, app],
    })),
}))
