import { createAuthClient } from 'better-auth/react'

export const authApiBaseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export const authClient = createAuthClient({ baseURL: authApiBaseURL })

export const { useSession, signOut } = authClient
