import { ThemeProvider } from './themes/ThemeProvider'
import { VibeProvider } from './vibes/VibeProvider'
import { MotionProvider } from './motion'
import { Desktop } from './os/Desktop'

export default function App() {
  return (
    <ThemeProvider>
      <VibeProvider>
        <MotionProvider>
          <Desktop />
        </MotionProvider>
      </VibeProvider>
    </ThemeProvider>
  )
}
