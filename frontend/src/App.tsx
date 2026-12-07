import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { AppStateProvider } from './hooks/useAppState'
import { ConversationHistoryPage } from './pages/ConversationHistoryPage'
import { DashboardPage } from './pages/DashboardPage'
import { EmotionDetectionPage } from './pages/EmotionDetectionPage'
import { LandingPage } from './pages/LandingPage'
import { LiveVoiceChatPage } from './pages/LiveVoiceChatPage'
import { ProfileSettingsPage } from './pages/ProfileSettingsPage'
import { VoiceSettingsPage } from './pages/VoiceSettingsPage'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/dashboard"
            element={
              <AppShell>
                <DashboardPage />
              </AppShell>
            }
          />
          <Route
            path="/voice-chat"
            element={
              <AppShell>
                <LiveVoiceChatPage />
              </AppShell>
            }
          />
          <Route
            path="/emotions"
            element={
              <AppShell>
                <EmotionDetectionPage />
              </AppShell>
            }
          />
          <Route
            path="/voice-settings"
            element={
              <AppShell>
                <VoiceSettingsPage />
              </AppShell>
            }
          />
          <Route
            path="/history"
            element={
              <AppShell>
                <ConversationHistoryPage />
              </AppShell>
            }
          />
          <Route
            path="/settings"
            element={
              <AppShell>
                <ProfileSettingsPage />
              </AppShell>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppStateProvider>
  )
}

export default App
