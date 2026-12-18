import { ThemeProvider } from './themes/ThemeProvider'
import { VibeProvider } from './vibes/VibeProvider'
import { Desktop } from './os/Desktop'

export default function App() {
  return (
    <ThemeProvider>
      <VibeProvider>
        <Desktop />
      </VibeProvider>
    </ThemeProvider>
  )
}
