import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ArtisanProfilePage } from './ArtisanProfilePage'

const { createArtisanProfile, getMyArtisanProfile } = vi.hoisted(() => ({
  createArtisanProfile: vi.fn(),
  getMyArtisanProfile: vi.fn(),
}))

vi.mock('../lib/api', () => ({ createArtisanProfile, getMyArtisanProfile }))

const noProfile = {
  data: null,
  error: { status: 404, message: 'Artisan profile not found', issues: [] },
}

const ownProfile = (overrides: Record<string, unknown> = {}) => ({
  data: {
    id: 'artisan-1',
    companyName: 'Dupont SARL',
    validationStatus: 'pending',
    validationReason: null,
    ...overrides,
  },
  error: null,
})

// Pasting keeps the tests fast: typing character by character is slow when the machine is busy
async function fill(overrides: Partial<Record<'siret' | 'phone', string>> = {}) {
  const user = userEvent.setup({ delay: null })
  const values: [RegExp, string][] = [
    [/^Nom de l'entreprise/, 'Dupont SARL'],
    [/^SIRET/, overrides.siret ?? '12345678901234'],
    [/^Téléphone/, overrides.phone ?? '0612345678'],
    [/^Adresse/, '12 rue de la République'],
    [/^Code postal/, '69001'],
    [/^Ville/, 'Lyon'],
  ]
  for (const [label, value] of values) {
    await user.click(screen.getByLabelText(label))
    await user.paste(value)
  }
  await user.click(screen.getByRole('button', { name: 'Créer mon profil' }))
}

function renderPage() {
  render(
    <MemoryRouter>
      <ArtisanProfilePage />
    </MemoryRouter>,
  )
}

// The form only shows once the API said the artisan has no profile yet
async function setup() {
  renderPage()
  await screen.findByRole('button', { name: 'Créer mon profil' })
}

describe('ArtisanProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getMyArtisanProfile.mockResolvedValue(noProfile)
  })

  it('rejects a SIRET that is not 14 digits without calling the API', async () => {
    await setup()
    await fill({ siret: '123' })
    expect(await screen.findByText('Le SIRET doit contenir 14 chiffres.')).toBeInTheDocument()
    expect(createArtisanProfile).not.toHaveBeenCalled()
  })

  it('sends the profile, then shows that it waits for validation', async () => {
    createArtisanProfile.mockResolvedValue({ data: { validationStatus: 'pending' }, error: null })
    await setup()
    getMyArtisanProfile.mockResolvedValue(ownProfile())
    await fill()
    expect(await screen.findByText(/en attente de validation/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Créer mon profil' })).not.toBeInTheDocument()
    expect(createArtisanProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        companyName: 'Dupont SARL',
        siret: '12345678901234',
        departureCity: 'Lyon',
      }),
    )
    // The status comes from the API, not from what the form assumes
    expect(getMyArtisanProfile).toHaveBeenCalledTimes(2)
  })

  it('says which field is too long without calling the server', async () => {
    await setup()
    await fill({ phone: '0'.repeat(25) })
    expect(await screen.findByText('20 caractères maximum.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Téléphone/)).toHaveAttribute('aria-invalid', 'true')
    expect(createArtisanProfile).not.toHaveBeenCalled()
  })

  it('marks the mandatory fields with a star and leaves the description unmarked', async () => {
    await setup()
    expect(screen.getByText('Champs obligatoires')).toBeInTheDocument()
    expect(screen.getByLabelText(/^SIRET/).closest('div')).toHaveTextContent('*')
    expect(screen.getByLabelText('Description').closest('div')).not.toHaveTextContent('*')
  })

  it('points at the SIRET field when it is already used', async () => {
    createArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 409, message: 'SIRET already used', issues: [] },
    })
    await setup()
    await fill()
    expect(
      await screen.findByText('Ce SIRET est déjà utilisé par un autre profil.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^SIRET/)).toHaveAttribute('aria-invalid', 'true')
    // A SIRET conflict is not a reason to leave the form
    expect(getMyArtisanProfile).toHaveBeenCalledTimes(1)
  })

  it('shows the profile when it was created elsewhere in the meantime', async () => {
    createArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 409, message: 'Artisan profile already exists', issues: [] },
    })
    await setup()
    getMyArtisanProfile.mockResolvedValue(ownProfile({ validationStatus: 'approved' }))
    await fill()
    expect(await screen.findByText('Validé')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Créer mon profil' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(getMyArtisanProfile).toHaveBeenCalledTimes(2)
  })

  it('points at the fields the API rejected', async () => {
    createArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 400, issues: [{ field: 'phone', message: 'Too small' }] },
    })
    await setup()
    await fill()
    expect(await screen.findByText('Valeur invalide.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Téléphone/)).toHaveAttribute('aria-invalid', 'true')
  })

  it.each([404, 500, 0])(
    'hides technical errors (status %i) behind a generic message',
    async (status) => {
      createArtisanProfile.mockResolvedValue({ data: null, error: { status, issues: [] } })
      await setup()
      await fill()
      const alert = await screen.findByText('Une erreur est survenue.')
      expect(alert).toBeInTheDocument()
      expect(document.body).not.toHaveTextContent(/404|API|erreur \d/i)
    },
  )
})

describe('ArtisanProfilePage validation status', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows a loading message and no form while the profile is being fetched', () => {
    getMyArtisanProfile.mockReturnValue(new Promise(() => {}))
    renderPage()
    expect(screen.getByText('Chargement...')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Créer mon profil' })).not.toBeInTheDocument()
  })

  it('shows the form when the artisan has no complete profile yet', async () => {
    getMyArtisanProfile.mockResolvedValue(noProfile)
    await setup()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows a pending profile as waiting for validation', async () => {
    getMyArtisanProfile.mockResolvedValue(ownProfile({ validationStatus: 'pending' }))
    renderPage()
    expect(await screen.findByText('En attente')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Votre profil est en attente de validation par un administrateur.',
    )
    expect(screen.getByText('Dupont SARL')).toBeInTheDocument()
    expect(screen.queryByText(/Motif du refus/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Créer mon profil' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour au tableau de bord' })).toHaveAttribute(
      'href',
      '/dashboard',
    )
  })

  it('shows an approved profile as validated', async () => {
    getMyArtisanProfile.mockResolvedValue(ownProfile({ validationStatus: 'approved' }))
    renderPage()
    expect(await screen.findByText('Validé')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Votre profil a été validé par un administrateur.',
    )
    expect(screen.queryByText(/Motif du refus/)).not.toBeInTheDocument()
  })

  it('shows a rejected profile with the reason given by the administrator', async () => {
    getMyArtisanProfile.mockResolvedValue(
      ownProfile({ validationStatus: 'rejected', validationReason: 'SIRET introuvable' }),
    )
    renderPage()
    expect(await screen.findByText('Refusé')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Votre profil a été refusé par un administrateur.',
    )
    expect(screen.getByRole('status')).toHaveTextContent('Motif du refus : SIRET introuvable')
  })

  it('still says a rejected profile was refused when no reason is stored', async () => {
    getMyArtisanProfile.mockResolvedValue(ownProfile({ validationStatus: 'rejected' }))
    renderPage()
    expect(await screen.findByText('Refusé')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("Aucun motif n'a été communiqué.")
  })

  it.each([500, 0])(
    'hides a technical failure (status %i) and lets the artisan retry',
    async (status) => {
      getMyArtisanProfile.mockResolvedValueOnce({ data: null, error: { status, issues: [] } })
      getMyArtisanProfile.mockResolvedValueOnce(ownProfile({ validationStatus: 'approved' }))
      renderPage()
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Impossible de charger votre profil. Veuillez réessayer.',
      )
      expect(document.body).not.toHaveTextContent(/500|API|erreur \d/i)
      expect(screen.queryByRole('button', { name: 'Créer mon profil' })).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
      expect(await screen.findByText('Validé')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(getMyArtisanProfile).toHaveBeenCalledTimes(2)
    },
  )

  it('asks a signed-out artisan to sign in again, without a retry button', async () => {
    getMyArtisanProfile.mockResolvedValue({ data: null, error: { status: 401, issues: [] } })
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Votre session a expiré. Veuillez vous reconnecter.',
    )
    expect(screen.getByRole('link', { name: 'Se reconnecter' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('explains that only artisan accounts have a profile, with nothing to click', async () => {
    getMyArtisanProfile.mockResolvedValue({ data: null, error: { status: 403, issues: [] } })
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Seuls les comptes artisan ont un profil artisan.',
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Se reconnecter' })).not.toBeInTheDocument()
  })

  it('does not crash on a status it does not know', async () => {
    getMyArtisanProfile.mockResolvedValue(ownProfile({ validationStatus: 'suspended' }))
    renderPage()
    expect(await screen.findByText('Statut inconnu')).toBeInTheDocument()
    expect(screen.getByText('Dupont SARL')).toBeInTheDocument()
    expect(screen.queryByText(/Motif du refus/)).not.toBeInTheDocument()
  })
})
