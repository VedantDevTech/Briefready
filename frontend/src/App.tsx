import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { warmupBackendInBackground } from '@/lib/warmup'

import { PublicLayout } from '@/layouts/PublicLayout'
import { AuthLayout } from '@/layouts/AuthLayout'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { ProjectWorkspaceLayout } from '@/layouts/ProjectWorkspaceLayout'
import { PublicProfileLayout } from '@/layouts/PublicProfileLayout'
import { QuestionnaireLayout } from '@/layouts/QuestionnaireLayout'
import { BriefReviewLayout } from '@/layouts/BriefReviewLayout'

import { LandingPage } from '@/pages/LandingPage'

const SignInPage = lazy(() => import('@/pages/SignInPage').then((m) => ({ default: m.SignInPage })))
const SignUpPage = lazy(() => import('@/pages/SignUpPage').then((m) => ({ default: m.SignUpPage })))
const OverviewPage = lazy(() => import('@/pages/OverviewPage').then((m) => ({ default: m.OverviewPage })))
const ProjectsPage = lazy(() => import('@/pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })))
const NewAnalysisPage = lazy(() => import('@/pages/NewAnalysisPage').then((m) => ({ default: m.NewAnalysisPage })))
const ClientResponsesPage = lazy(() => import('@/pages/ClientResponsesPage').then((m) => ({ default: m.ClientResponsesPage })))
const QuestionnairesPage = lazy(() => import('@/pages/QuestionnairesPage').then((m) => ({ default: m.QuestionnairesPage })))
const PublicProfileSettingsPage = lazy(() => import('@/pages/PublicProfileSettingsPage').then((m) => ({ default: m.PublicProfileSettingsPage })))
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })))
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const ProjectWorkspacePage = lazy(() => import('@/pages/ProjectWorkspacePage').then((m) => ({ default: m.ProjectWorkspacePage })))
const PublicDeveloperProfilePage = lazy(() => import('@/pages/PublicDeveloperProfilePage').then((m) => ({ default: m.PublicDeveloperProfilePage })))
const PublicQuestionnairePage = lazy(() => import('@/pages/PublicQuestionnairePage').then((m) => ({ default: m.PublicQuestionnairePage })))
const ClientBriefReviewPage = lazy(() => import('@/pages/ClientBriefReviewPage').then((m) => ({ default: m.ClientBriefReviewPage })))
const GuestDemoPage = lazy(() => import('@/pages/GuestDemoPage').then((m) => ({ default: m.GuestDemoPage })))
const GuestQuestionnairePage = lazy(() => import('@/pages/GuestQuestionnairePage').then((m) => ({ default: m.GuestQuestionnairePage })))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        <span>Loading…</span>
      </div>
    </div>
  )
}

function LegacyProfileRedirect() {
  const { handle } = useParams()
  return <Navigate to={`/p/${handle ?? ''}`} replace />
}

export default function App() {
  useEffect(() => {
    warmupBackendInBackground()
  }, [])

  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Public marketing landing page */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
            </Route>

            {/* Live guest demo — unified developer workspace shell */}
            <Route path="/demo" element={<GuestDemoPage />} />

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

            {/* Public client & guest demo questionnaires */}
            <Route element={<QuestionnaireLayout />}>
              <Route path="/q/:token" element={<PublicQuestionnairePage />} />
              <Route path="/demo/q/:token" element={<GuestQuestionnairePage />} />
            </Route>

            {/* Client brief review */}
            <Route element={<BriefReviewLayout />}>
              <Route path="/brief/:briefId" element={<ClientBriefReviewPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}
