import type { ReactNode } from 'react'
import { authClient, useSession } from '../lib/auth-client'
import { AuthContext, type AuthContextType } from './AuthContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, isPending, error } = useSession()

  const value: AuthContextType = {
    user: data?.user ?? null,
    isPending,
    sessionError: error,
    logout: async () => {
      await authClient.signOut()
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
