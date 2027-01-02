/** Background module prefetchers so navigation feels instantaneous. */

let workspacePrefetched = false

export function prefetchWorkspacePages(): void {
  if (workspacePrefetched) return
  workspacePrefetched = true
  const run = () => {
    void import('@/pages/OverviewPage')
    void import('@/pages/ProjectsPage')
    void import('@/pages/NewAnalysisPage')
    void import('@/pages/QuestionnairesPage')
    void import('@/pages/ClientResponsesPage')
    void import('@/pages/NotificationsPage')
  }
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    ;(window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(run)
  } else {
    setTimeout(run, 600)
  }
}

export function prefetchEntryPages(): void {
  const run = () => {
    void import('@/pages/SignUpPage')
    void import('@/pages/SignInPage')
    void import('@/pages/GuestDemoPage')
  }
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    ;(window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(run)
  } else {
    setTimeout(run, 1000)
  }
}
