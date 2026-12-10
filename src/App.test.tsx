import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const session = vi.hoisted(() => ({ role: null as string | null, authenticated: false }))

vi.mock('./lib/auth-client', () => ({
  useSession: () => ({
    data: session.authenticated ? { user: { id: 'u', role: session.role } } : null,
    isPending: false,
    error: null,
    refetch: vi.fn(),
  }),
  authClient: { signOut: vi.fn() },
  authApiBaseURL: 'http://localhost:3000',
}))

vi.mock('./pages/InterventionsPage', () => ({
  InterventionsPage: () => <p>Liste interventions</p>,
}))
vi.mock('./pages/NewInterventionPage', () => ({
  NewInterventionPage: () => <p>Nouvelle intervention</p>,
}))
vi.mock('./pages/SendInterventionPage', () => ({
  SendInterventionPage: () => <p>Envoyer intervention</p>,
}))
vi.mock('./pages/ChooseRolePage', () => ({ ChooseRolePage: () => <p>Choix du r?le</p> }))
vi.mock('./pages/LoginPage', () => ({ LoginPage: () => <p>Page de connexion</p> }))

describe('App', () => {
  beforeEach(() => {
    session.authenticated = false
    session.role = null
    window.history.pushState({}, '', '/')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => null,
      }),
    )
  })

  it('affiche la landing page', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: /Le bon artisan/ })).toBeInTheDocument()
  })
})

describe('protection des routes interventions', () => {
  const routes = [
    ['/demandes', 'Liste interventions'],
    ['/demandes/nouvelle', 'Nouvelle intervention'],
    ['/demandes/123/envoyer', 'Envoyer intervention'],
  ] as const

  beforeEach(() => {
    session.authenticated = false
    session.role = null
  })

  it.each(routes)('redirige %s vers la connexion sans session', (path, content) => {
    window.history.pushState({}, '', path)
    render(<App />)
    expect(screen.getByText('Page de connexion')).toBeInTheDocument()
    expect(screen.queryByText(content)).not.toBeInTheDocument()
  })

  it.each(routes)('redirige %s vers le choix du r?le si n?cessaire', (path, content) => {
    session.authenticated = true
    window.history.pushState({}, '', path)
    render(<App />)
    expect(screen.getByText('Choix du r?le')).toBeInTheDocument()
    expect(screen.queryByText(content)).not.toBeInTheDocument()
  })

  it.each(['customer', 'worker', 'admin'])('autorise la liste avec le r?le %s', (role) => {
    session.authenticated = true
    session.role = role
    window.history.pushState({}, '', '/demandes')
    render(<App />)
    expect(screen.getByText('Liste interventions')).toBeInTheDocument()
  })
})
