import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountPage } from './AccountPage'

const {
  updateUser,
  changeEmail,
  changePassword,
  deleteUser,
  getSession,
  refetch,
  useAuth,
  useSession,
} = vi.hoisted(() => ({
  updateUser: vi.fn(),
  changeEmail: vi.fn(),
  changePassword: vi.fn(),
  deleteUser: vi.fn(),
  getSession: vi.fn(),
  refetch: vi.fn(),
  useAuth: vi.fn(),
  useSession: vi.fn(),
}))

vi.mock('../lib/auth-client', () => ({
  API_BASE_URL: 'http://localhost:3000',
  authClient: { updateUser, changeEmail, changePassword, deleteUser, getSession },
  useSession,
}))
vi.mock('../context/useAuth', () => ({ useAuth }))

afterEach(() => {
  vi.unstubAllGlobals()
})

function setup() {
  render(
    <MemoryRouter>
      <AccountPage />
    </MemoryRouter>,
  )
}

describe('AccountPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useAuth.mockReturnValue({
      user: { id: 'user-1', email: 'alice@example.fr', name: 'Alice Martin' },
      logout: vi.fn(),
    })
    useSession.mockReturnValue({ refetch })
    updateUser.mockResolvedValue({ data: { user: { name: 'Alice Martin' } }, error: null })
    changeEmail.mockResolvedValue({ data: { status: true }, error: null })
    changePassword.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null })
    deleteUser.mockResolvedValue({ data: { success: true }, error: null })
    getSession.mockResolvedValue({ data: { user: { email: 'alice@example.fr' } }, error: null })
    refetch.mockResolvedValue(undefined)
  })

  it('updates the profile name through Better Auth and refreshes the session', async () => {
    setup()
    expect(screen.getByLabelText('Prénom')).toHaveValue('Alice')
    expect(screen.getByLabelText('Nom')).toHaveValue('Martin')
    expect(screen.getByLabelText('Nouvelle adresse email')).not.toHaveAttribute('readonly')

    await userEvent.clear(screen.getByLabelText('Prénom'))
    await userEvent.type(screen.getByLabelText('Prénom'), 'Alicia')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))

    expect(updateUser).toHaveBeenCalledWith({ name: 'Alicia Martin' })
    expect(refetch).toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Vos informations ont été mises à jour.',
    )
  })

  it('updates the email and confirms the new address in the refreshed session', async () => {
    getSession.mockResolvedValue({
      data: { user: { email: 'alicia@example.fr' } },
      error: null,
    })
    setup()

    await userEvent.clear(screen.getByLabelText('Nouvelle adresse email'))
    await userEvent.type(screen.getByLabelText('Nouvelle adresse email'), 'alicia@example.fr')
    await userEvent.click(screen.getByRole('button', { name: 'Mettre à jour l’adresse email' }))

    expect(changeEmail).toHaveBeenCalledWith({ newEmail: 'alicia@example.fr' })
    expect(getSession).toHaveBeenCalled()
    expect(refetch).toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Votre adresse email a été mise à jour.',
    )
  })

  it('reports an email that was not actually changed by the API', async () => {
    setup()
    await userEvent.clear(screen.getByLabelText('Nouvelle adresse email'))
    await userEvent.type(screen.getByLabelText('Nouvelle adresse email'), 'taken@example.fr')
    await userEvent.click(screen.getByRole('button', { name: 'Mettre à jour l’adresse email' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('déjà utilisée')
    expect(refetch).not.toHaveBeenCalled()
  })

  it('changes the password only when the confirmation matches', async () => {
    setup()
    await userEvent.type(screen.getByLabelText('Mot de passe actuel'), 'old-password')
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'new-password-123')
    await userEvent.type(
      screen.getByLabelText('Confirmer le nouveau mot de passe'),
      'new-password-123',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Mettre à jour le mot de passe' }))

    expect(changePassword).toHaveBeenCalledWith({
      currentPassword: 'old-password',
      newPassword: 'new-password-123',
      revokeOtherSessions: true,
    })
    expect(refetch).toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Votre mot de passe a été mis à jour.',
    )
  })

  it('shows an error when Better Auth rejects the profile update', async () => {
    updateUser.mockResolvedValue({ data: null, error: { status: 400 } })
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La mise à jour a échoué')
    expect(refetch).not.toHaveBeenCalled()
  })

  it('deletes the account through Better Auth before navigating away', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer mon compte' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la suppression' }))

    expect(deleteUser).toHaveBeenCalledWith({})
    expect(refetch).toHaveBeenCalled()
  })

  it('keeps the confirmation dialog open when deletion fails', async () => {
    deleteUser.mockResolvedValue({
      data: null,
      error: { code: 'SESSION_EXPIRED', status: 400 },
    })
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer mon compte' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la suppression' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Votre session a expiré. Reconnectez-vous',
    )
    expect(refetch).not.toHaveBeenCalled()
  })

  it('uploads a selected profile photo to the API and refreshes the session', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    vi.stubGlobal('fetch', fetchMock)
    setup()
    const photo = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'profile.png', {
      type: 'image/png',
    })

    await userEvent.upload(screen.getByLabelText('Ajouter ou remplacer la photo'), photo)
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer la photo' }))

    expect(fetchMock).toHaveBeenCalledWith(
      new URL('/api/profile/avatar', 'http://localhost:3000'),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: expect.any(FormData),
      }),
    )
    expect(refetch).toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Votre photo de profil a été mise à jour.',
    )
  })
})
