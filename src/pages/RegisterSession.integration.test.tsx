import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RegisterPage } from './RegisterPage'
import { RoleGate } from '../components/RoleGate'

const state = vi.hoisted(() => {
  type Snapshot = {
    user: { id: string; role: string } | null
    isPending: boolean
    data: { user: { id: string; role: string }; session: { id: string } } | null
    isRefetching: boolean
    error: Error | null
  }
  return {
    snapshot: {
      user: null,
      isPending: false,
      data: null,
      isRefetching: false,
      error: null,
    } as Snapshot,
    listeners: new Set<() => void>(),
    signUp: vi.fn(),
    getSession: vi.fn(),
    refetch: vi.fn(),
  }
})

vi.mock('../context/useAuth', async () => {
  const { useSyncExternalStore } = await import('react')
  return {
    useAuth: () => {
      const snapshot = useSyncExternalStore(
        (listener) => {
          state.listeners.add(listener)
          return () => {
            state.listeners.delete(listener)
          }
        },
        () => state.snapshot,
      )
      return { ...snapshot, sessionError: snapshot.error }
    },
  }
})

vi.mock('../lib/auth-client', async () => {
  const { useSyncExternalStore } = await import('react')
  return {
    authClient: { signUp: { email: state.signUp }, getSession: state.getSession },
    useSession: () => ({
      ...useSyncExternalStore(
        (listener) => {
          state.listeners.add(listener)
          return () => {
            state.listeners.delete(listener)
          }
        },
        () => state.snapshot,
      ),
      refetch: state.refetch,
    }),
  }
})

function setSession(next: typeof state.snapshot) {
  state.snapshot = next
  for (const listener of state.listeners) listener()
}

describe('inscription et transition de session', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.snapshot = { user: null, isPending: false, data: null, isRefetching: false, error: null }
    state.getSession.mockResolvedValue({
      data: { user: { id: 'new-user' }, session: { id: 's' } },
      error: null,
    })
    state.refetch.mockResolvedValue(undefined)
  })

  it.each([
    ['Client', 'customer'],
    ['Artisan', 'worker'],
  ])('redirige %s après le chargement de la session', async (label, role) => {
    let finishSignup!: (value: unknown) => void
    state.signUp.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishSignup = resolve
        }),
    )
    render(
      <MemoryRouter initialEntries={['/register']}>
        <RoleGate>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/dashboard" element={<p>Tableau de bord</p>} />
          </Routes>
        </RoleGate>
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Alice' } })
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Martin' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alice@example.fr' } })
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: '12345678' } })
    fireEvent.click(screen.getByRole('radio', { name: label }))
    fireEvent.submit(screen.getByRole('button', { name: 'Créer mon compte' }).closest('form')!)
    await waitFor(() => expect(state.signUp).toHaveBeenCalledTimes(1))

    act(() =>
      setSession({ user: null, isPending: true, data: null, isRefetching: true, error: null }),
    )
    const user = { id: 'new-user', role }
    act(() =>
      setSession({
        user,
        isPending: false,
        data: { user, session: { id: 's' } },
        isRefetching: false,
        error: null,
      }),
    )
    await act(async () => {
      finishSignup({ data: { user }, error: null })
    })

    expect(await screen.findByText('Tableau de bord')).toBeInTheDocument()
    expect(state.signUp).toHaveBeenCalledWith(expect.objectContaining({ signupRole: role }))
  })

  it('bloque une route protégée pendant le chargement de la session', () => {
    state.snapshot = { user: null, isPending: true, data: null, isRefetching: true, error: null }
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <RoleGate>
          <p>Contenu protégé</p>
        </RoleGate>
      </MemoryRouter>,
    )
    expect(screen.getByText('Chargement...')).toBeInTheDocument()
    expect(screen.queryByText('Contenu protégé')).not.toBeInTheDocument()
  })

  it('affiche une erreur lorsque la récupération de session échoue', () => {
    state.snapshot = {
      user: null,
      isPending: false,
      data: null,
      isRefetching: false,
      error: new Error('network'),
    }
    render(
      <MemoryRouter initialEntries={['/register']}>
        <RoleGate>
          <RegisterPage />
        </RoleGate>
      </MemoryRouter>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de vérifier votre session')
  })
})
