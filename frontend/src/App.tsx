import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { ToastProvider } from './state/ToastContext'
import { SystemProvider } from './state/SystemContext'
import { ProjectProvider } from './state/ProjectContext'
import { DiscoveryProvider } from './state/DiscoveryContext'
import { AppShell, RequireProject } from './components/layout/AppShell'
import OverviewPage from './pages/Overview'
import ProjectsPage from './pages/Projects'
import DiscoveryPage from './pages/Discovery'
import GraphPage from './pages/Graph'
import BlindSpotsPage from './pages/BlindSpots'
import QuestionsPage from './pages/Questions'
import TimelinePage from './pages/Timeline'
import PrivacyPage from './pages/Privacy'
import SettingsPage from './pages/Settings'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <SystemProvider>
          <ProjectProvider>
            <DiscoveryProvider>
              <BrowserRouter>
                <Routes>
                  <Route element={<AppShell />}>
                    <Route index element={<RequireProject><OverviewPage /></RequireProject>} />
                    <Route path="projects" element={<ProjectsPage />} />
                    <Route path="discovery" element={<RequireProject><DiscoveryPage /></RequireProject>} />
                    <Route path="graph" element={<RequireProject><GraphPage /></RequireProject>} />
                    <Route path="blindspots" element={<RequireProject><BlindSpotsPage /></RequireProject>} />
                    <Route path="questions" element={<RequireProject><QuestionsPage /></RequireProject>} />
                    <Route path="timeline" element={<RequireProject><TimelinePage /></RequireProject>} />
                    <Route path="privacy" element={<PrivacyPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Routes>
              </BrowserRouter>
            </DiscoveryProvider>
          </ProjectProvider>
        </SystemProvider>
      </ToastProvider>
    </MotionConfig>
  )
}
