import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { DashboardSkeleton } from '@/components/PageSkeletons'
import { useAuth } from '@/contexts/AuthContext'
import { prefetchWorkspacePages } from '@/lib/prefetch'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  useEffect(() => {
    if (user) prefetchWorkspacePages()
  }, [user])

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-6 sm:p-8">
        <div className="mx-auto max-w-6xl">
          <DashboardSkeleton />
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/signin" replace state={{ from: location }} />
  }

  return <Outlet />
}
