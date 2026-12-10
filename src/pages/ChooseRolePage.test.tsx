import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ChooseRolePage } from './ChooseRolePage'
import { RoleGate } from '../components/RoleGate'
import { AdminRoute } from '../components/AdminRoute'

const { useAuth, refetch } = vi.hoisted(() => ({ useAuth: vi.fn(), refetch: vi.fn() }))
vi.mock('../context/useAuth', () => ({ useAuth }))
vi.mock('../lib/auth-client', () => ({
  authApiBaseURL: 'http://localhost:3000',
  useSession: () => ({ refetch }),
}))

function setup(path = '/choix-role') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RoleGate>
        <Routes>
          <Route path="/choix-role" element={<ChooseRolePage />} />
          <Route path="/dashboard" element={<p>Tableau de bord</p>} />
          <Route path="/profil-artisan" element={<p>Profil artisan</p>} />
          <Route path="/" element={<p>Accueil</p>} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <p>Administration</p>
              </AdminRoute>
            }
          />
          <Route path="/login" element={<p>Connexion</p>} />
        </Routes>
      </RoleGate>
    </MemoryRouter>,
  )
}

describe('choix du rôle', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useAuth.mockReturnValue({ user: { id: '1', role: null }, isPending: false })
    refetch.mockResolvedValue(undefined)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }))
  })

  it('redirige une session sans rôle et exige un choix explicite', async () => {
    setup('/dashboard')
    expect(screen.getByRole('heading', { name: /client ou artisan/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Client' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Artisan' })).not.toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: /confirmer/i }))
    expect(screen.getByRole('alert')).toHaveTextContent('Veuillez choisir')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('redirige aussi le retour Google de la page de connexion vers le choix', () => {
    setup('/')
    expect(screen.getByRole('heading', { name: /client ou artisan/i })).toBeInTheDocument()
    expect(screen.queryByText('Accueil')).not.toBeInTheDocument()
  })

  it('protège la nouvelle page de profil tant que le rôle est absent', () => {
    setup('/profil-artisan')
    expect(screen.getByRole('heading', { name: /client ou artisan/i })).toBeInTheDocument()
    expect(screen.queryByText('Profil artisan')).not.toBeInTheDocument()
  })

  it('laisse un artisan accéder à la page de son profil', () => {
    useAuth.mockReturnValue({ user: { id: '1', role: 'worker' }, isPending: false })
    setup('/profil-artisan')
    expect(screen.getByText('Profil artisan')).toBeInTheDocument()
  })

  it.each(['customer', 'worker'])('refuse la destination admin après connexion pour %s', (role) => {
    useAuth.mockReturnValue({ user: { id: '1', role }, isPending: false })
    setup('/admin')
    expect(screen.getByText('Accueil')).toBeInTheDocument()
    expect(screen.queryByText('Administration')).not.toBeInTheDocument()
  })

  it('affiche une erreur réseau sans exposer de détails', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('secret technique'))
    setup()
    await userEvent.click(screen.getByRole('radio', { name: 'Client' }))
    await userEvent.click(screen.getByRole('button', { name: /confirmer/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de contacter')
    expect(screen.getByRole('alert')).not.toHaveTextContent('secret technique')
  })

  it.each(['client', 'artisan'])(
    'transmet %s et actualise la session sans réinscription',
    async (role) => {
      setup()
      await userEvent.click(screen.getByRole('radio', { name: new RegExp(role, 'i') }))
      await userEvent.click(screen.getByRole('button', { name: /confirmer/i }))
      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/me/role',
        expect.objectContaining({
          method: 'PATCH',
          credentials: 'include',
          body: JSON.stringify({ role }),
        }),
      )
      await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
      expect(screen.queryByRole('button', { name: /confirmer/i })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /actualiser/i })).toBeInTheDocument()
    },
  )

  it.each([
    [401, 'expiré'],
    [403, 'autorisée'],
    [500, 'Impossible'],
  ])('affiche une erreur adaptée au statut %s', async (status, message) => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status } as Response)
    setup()
    await userEvent.click(screen.getByRole('radio', { name: 'Client' }))
    await userEvent.click(screen.getByRole('button', { name: /confirmer/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('actualise la session sur conflit sans retenter le choix', async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 409 } as Response)
    setup()
    await userEvent.click(screen.getByRole('radio', { name: 'Artisan' }))
    await userEvent.click(screen.getByRole('button', { name: /confirmer/i }))
    expect(refetch).toHaveBeenCalled()
    expect(await screen.findByRole('alert')).toHaveTextContent('déjà été choisi')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('redirige après confirmation du rôle dans le contexte actualisé', async () => {
    const view = setup()
    await userEvent.click(screen.getByRole('radio', { name: 'Artisan' }))
    await userEvent.click(screen.getByRole('button', { name: /confirmer/i }))
    await waitFor(() => expect(refetch).toHaveBeenCalled())
    useAuth.mockReturnValue({ user: { id: '1', role: 'worker' }, isPending: false })
    view.rerender(
      <MemoryRouter initialEntries={['/choix-role']}>
        <RoleGate>
          <Routes>
            <Route path="/choix-role" element={<ChooseRolePage />} />
            <Route path="/dashboard" element={<p>Tableau de bord</p>} />
          </Routes>
        </RoleGate>
      </MemoryRouter>,
    )
    expect(await screen.findByText('Tableau de bord')).toBeInTheDocument()
  })

  it('empêche les soumissions simultanées', async () => {
    vi.mocked(fetch).mockImplementation(() => new Promise(() => {}))
    setup()
    await userEvent.click(screen.getByRole('radio', { name: 'Client' }))
    const form = screen.getByRole('button', { name: /confirmer/i }).closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['customer', 'Tableau de bord'],
    ['worker', 'Tableau de bord'],
    ['admin', 'Administration'],
  ])('préserve le parcours %s', (role, destination) => {
    useAuth.mockReturnValue({ user: { id: '1', role }, isPending: false })
    setup()
    expect(screen.getByText(destination)).toBeInTheDocument()
  })

  it('distingue une erreur de session d’un rôle null', () => {
    useAuth.mockReturnValue({ user: null, isPending: false, sessionError: new Error('network') })
    setup('/dashboard')
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de vérifier')
    expect(screen.queryByText('Tableau de bord')).not.toBeInTheDocument()
  })
})
