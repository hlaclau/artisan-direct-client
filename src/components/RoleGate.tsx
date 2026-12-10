import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useSession } from '../lib/auth-client'

export function RoleGate({ children }: { children: ReactNode }) {
  const { user, isPending, sessionError } = useAuth()
  const { refetch } = useSession()
  const location = useLocation()

  if (isPending) {
    // Keep an in-flight public signup mounted while Better Auth loads its first session.
    if (!user && location.pathname === '/register') return <>{children}</>
    return <div className="p-8 text-center text-stone-600">Chargement...</div>
  }
  if (sessionError || (user && user.role === undefined)) {
    return (
      <div className="p-8 text-center text-stone-600" role="alert">
        <p>Impossible de vérifier votre session. Veuillez réessayer.</p>
        <button type="button" className="mt-4 underline" onClick={() => void refetch()}>
          Réessayer
        </button>
      </div>
    )
  }
  if (user?.role === null && location.pathname !== '/choix-role') {
    return <Navigate to="/choix-role" replace />
  }
  return <>{children}</>
}
