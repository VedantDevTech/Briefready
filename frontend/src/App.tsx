import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'

import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/components/ProtectedRoute'

import { PublicLayout } from '@/layouts/PublicLayout'
import { AuthLayout } from '@/layouts/AuthLayout'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { ProjectWorkspaceLayout } from '@/layouts/ProjectWorkspaceLayout'
import { PublicProfileLayout } from '@/layouts/PublicProfileLayout'
import { QuestionnaireLayout } from '@/layouts/QuestionnaireLayout'
import { BriefReviewLayout } from '@/layouts/BriefReviewLayout'

import { LandingPage } from '@/pages/LandingPage'
import { SignInPage } from '@/pages/SignInPage'
import { SignUpPage } from '@/pages/SignUpPage'
import { OverviewPage } from '@/pages/OverviewPage'
import { ProjectsPage } from '@/pages/ProjectsPage'
import { NewAnalysisPage } from '@/pages/NewAnalysisPage'
import { ClientResponsesPage } from '@/pages/ClientResponsesPage'
import { QuestionnairesPage } from '@/pages/QuestionnairesPage'
import { PublicProfileSettingsPage } from '@/pages/PublicProfileSettingsPage'
import { NotificationsPage } from '@/pages/NotificationsPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { ProjectWorkspacePage } from '@/pages/ProjectWorkspacePage'
import { PublicDeveloperProfilePage } from '@/pages/PublicDeveloperProfilePage'
import { PublicQuestionnairePage } from '@/pages/PublicQuestionnairePage'
import { ClientBriefReviewPage } from '@/pages/ClientBriefReviewPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

function LegacyProfileRedirect() {
  const { handle } = useParams()
  return <Navigate to={`/p/${handle ?? ''}`} replace />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public marketing landing page */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
          </Route>

          {/* Authentication routes */}
          <Route element={<AuthLayout />}>
            <Route path="/signin" element={<SignInPage />} />
            <Route path="/signup" element={<SignUpPage />} />
          </Route>

          {/* Protected developer workspace */}
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<DashboardLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="projects/:projectId" element={<ProjectWorkspaceLayout />}>
                <Route index element={<ProjectWorkspacePage />} />
              </Route>
              <Route path="new-analysis" element={<NewAnalysisPage />} />
              <Route path="responses" element={<ClientResponsesPage />} />
              <Route path="questionnaires" element={<QuestionnairesPage />} />
              <Route path="profile" element={<PublicProfileSettingsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>

          {/* Permanent public developer profile & client intake portal */}
          <Route element={<PublicProfileLayout />}>
            <Route path="/p/:username" element={<PublicDeveloperProfilePage />} />
            <Route path="/u/:handle" element={<LegacyProfileRedirect />} />
          </Route>

          {/* Public client questionnaire */}
          <Route element={<QuestionnaireLayout />}>
            <Route path="/q/:token" element={<PublicQuestionnairePage />} />
          </Route>

          {/* Client brief review */}
          <Route element={<BriefReviewLayout />}>
            <Route path="/brief/:briefId" element={<ClientBriefReviewPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
