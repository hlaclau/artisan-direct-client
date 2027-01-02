import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { OwnArtisanProfileDetails } from '../lib/api'
import { storedProfile } from '../test/artisan-profile'
import { ArtisanProfilePage } from './ArtisanProfilePage'

const {
  createArtisanProfile,
  getMyArtisanProfileDetails,
  replaceMyArtisanProfile,
  resubmitMyArtisanProfile,
} = vi.hoisted(() => ({
  createArtisanProfile: vi.fn(),
  getMyArtisanProfileDetails: vi.fn(),
  replaceMyArtisanProfile: vi.fn(),
  resubmitMyArtisanProfile: vi.fn(),
}))

vi.mock('../lib/api', () => ({
  createArtisanProfile,
  getMyArtisanProfileDetails,
  replaceMyArtisanProfile,
  resubmitMyArtisanProfile,
}))

const noProfile = {
  data: null,
  error: { status: 404, message: 'Artisan profile not found', issues: [] },
}

const ownProfile = (overrides: Partial<OwnArtisanProfileDetails> = {}) => ({
  data: storedProfile({ validationStatus: 'pending', validationReason: null, ...overrides }),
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
    getMyArtisanProfileDetails.mockResolvedValue(noProfile)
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
    getMyArtisanProfileDetails.mockResolvedValue(ownProfile())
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
    expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(2)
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
    expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(1)
  })

  it('shows the profile when it was created elsewhere in the meantime', async () => {
    createArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 409, message: 'Artisan profile already exists', issues: [] },
    })
    await setup()
    getMyArtisanProfileDetails.mockResolvedValue(ownProfile({ validationStatus: 'approved' }))
    await fill()
    expect(await screen.findByText('Validé')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Créer mon profil' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(2)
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
    getMyArtisanProfileDetails.mockReturnValue(new Promise(() => {}))
    renderPage()
    expect(screen.getByText('Chargement...')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Créer mon profil' })).not.toBeInTheDocument()
  })

  it('shows the form when the artisan has no complete profile yet', async () => {
    getMyArtisanProfileDetails.mockResolvedValue(noProfile)
    await setup()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows a pending profile as waiting for validation', async () => {
    getMyArtisanProfileDetails.mockResolvedValue(ownProfile({ validationStatus: 'pending' }))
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
    getMyArtisanProfileDetails.mockResolvedValue(ownProfile({ validationStatus: 'approved' }))
    renderPage()
    expect(await screen.findByText('Validé')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Votre profil a été validé par un administrateur.',
    )
    expect(screen.queryByText(/Motif du refus/)).not.toBeInTheDocument()
  })

  it('shows a rejected profile with the reason given by the administrator', async () => {
    getMyArtisanProfileDetails.mockResolvedValue(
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
    getMyArtisanProfileDetails.mockResolvedValue(ownProfile({ validationStatus: 'rejected' }))
    renderPage()
    expect(await screen.findByText('Refusé')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("Aucun motif n'a été communiqué.")
  })

  it.each([500, 0])(
    'hides a technical failure (status %i) and lets the artisan retry',
    async (status) => {
      getMyArtisanProfileDetails.mockResolvedValueOnce({
        data: null,
        error: { status, issues: [] },
      })
      getMyArtisanProfileDetails.mockResolvedValueOnce(ownProfile({ validationStatus: 'approved' }))
      renderPage()
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Impossible de charger votre profil. Veuillez réessayer.',
      )
      expect(document.body).not.toHaveTextContent(/500|API|erreur \d/i)
      expect(screen.queryByRole('button', { name: 'Créer mon profil' })).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
      expect(await screen.findByText('Validé')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(2)
    },
  )

  it('asks a signed-out artisan to sign in again, without a retry button', async () => {
    getMyArtisanProfileDetails.mockResolvedValue({ data: null, error: { status: 401, issues: [] } })
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Votre session a expiré. Veuillez vous reconnecter.',
    )
    expect(screen.getByRole('link', { name: 'Se reconnecter' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('explains that only artisan accounts have a profile, with nothing to click', async () => {
    getMyArtisanProfileDetails.mockResolvedValue({ data: null, error: { status: 403, issues: [] } })
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Seuls les comptes artisan ont un profil artisan.',
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Se reconnecter' })).not.toBeInTheDocument()
  })

  it('does not crash on a status it does not know', async () => {
    getMyArtisanProfileDetails.mockResolvedValue(ownProfile({ validationStatus: 'suspended' }))
    renderPage()
    expect(await screen.findByText('Statut inconnu')).toBeInTheDocument()
    expect(screen.getByText('Dupont SARL')).toBeInTheDocument()
    expect(screen.queryByText(/Motif du refus/)).not.toBeInTheDocument()
  })
})

describe('ArtisanProfilePage rejected profile', () => {
  const rejected = () =>
    ownProfile({ validationStatus: 'rejected', validationReason: 'SIRET introuvable' })
  const resubmit = () => screen.getByRole('button', { name: 'Demander une nouvelle validation' })

  beforeEach(() => vi.clearAllMocks())

  it('offers the correction and the new validation next to the reason', async () => {
    getMyArtisanProfileDetails.mockResolvedValue(rejected())
    renderPage()
    expect(await screen.findByText('Refusé')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Motif du refus : SIRET introuvable')
    expect(screen.getByRole('button', { name: 'Corriger mon profil' })).toBeInTheDocument()
    expect(resubmit()).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour au tableau de bord' })).toBeInTheDocument()
  })

  it.each(['pending', 'approved', 'suspended'])(
    'offers neither the correction nor the new validation for the %s status',
    async (validationStatus) => {
      getMyArtisanProfileDetails.mockResolvedValue(ownProfile({ validationStatus }))
      renderPage()
      expect(await screen.findByText('Dupont SARL')).toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      expect(screen.queryByRole('form')).not.toBeInTheDocument()
    },
  )

  it('shows the new status without reading the profile again once the validation is asked', async () => {
    getMyArtisanProfileDetails.mockResolvedValue(rejected())
    resubmitMyArtisanProfile.mockResolvedValue(ownProfile())
    renderPage()
    await screen.findByText('Refusé')
    await userEvent.click(resubmit())

    expect(await screen.findByText('En attente')).toBeInTheDocument()
    expect(screen.getByText(/Votre demande a été envoyée/)).toBeInTheDocument()
    expect(screen.queryByText('Refusé')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('Dupont SARL')).toBeInTheDocument()
    expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(1)
  })

  it('reads the status again when the API says it is not rejected anymore', async () => {
    getMyArtisanProfileDetails.mockResolvedValueOnce(rejected())
    getMyArtisanProfileDetails.mockResolvedValueOnce(ownProfile({ validationStatus: 'approved' }))
    resubmitMyArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 409, message: 'Artisan profile is already approved', issues: [] },
    })
    renderPage()
    await screen.findByText('Refusé')
    await userEvent.click(resubmit())

    expect(await screen.findByText('Validé')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(2)
  })

  it('shows the corrected company name, then the new status after the validation is asked', async () => {
    const corrected = storedProfile({ companyName: 'Dupont et Fils', phone: '0698765432' })
    getMyArtisanProfileDetails.mockResolvedValue(rejected())
    replaceMyArtisanProfile.mockResolvedValue({ data: corrected, error: null })
    resubmitMyArtisanProfile.mockResolvedValue(
      ownProfile({ companyName: 'Dupont et Fils', phone: '0698765432' }),
    )
    const user = userEvent.setup({ delay: null })
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Corriger mon profil' }))
    const name = screen.getByLabelText(/^Nom de l'entreprise/)
    await user.clear(name)
    await user.click(name)
    await user.paste('Dupont et Fils')
    const phone = screen.getByLabelText(/^Téléphone/)
    await user.clear(phone)
    await user.click(phone)
    await user.paste('0698765432')
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))

    expect(await screen.findByText(/Vos modifications sont enregistrées/)).toBeInTheDocument()
    expect(screen.getByText('Dupont et Fils')).toBeInTheDocument()
    expect(screen.getByText('Refusé')).toBeInTheDocument()
    expect(replaceMyArtisanProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        companyName: 'Dupont et Fils',
        phone: '0698765432',
        departureAddress: '8 chemin des Vignes',
        serviceRadiusKm: 35,
      }),
    )

    await user.click(resubmit())
    expect(await screen.findByText('En attente')).toBeInTheDocument()
    expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(1)
  })

  it('points at the SIRET field when the corrected one belongs to another profile', async () => {
    getMyArtisanProfileDetails.mockResolvedValue(rejected())
    replaceMyArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 409, message: 'SIRET already used', issues: [] },
    })
    const user = userEvent.setup({ delay: null })
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Corriger mon profil' }))
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))

    expect(
      await screen.findByText('Ce SIRET est déjà utilisé par un autre profil.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^SIRET/)).toHaveAttribute('aria-invalid', 'true')
    // A SIRET conflict is not a reason to leave the form
    expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(1)
  })

  it('shows the creation form when the profile disappeared before the correction was saved', async () => {
    getMyArtisanProfileDetails.mockResolvedValueOnce(rejected())
    getMyArtisanProfileDetails.mockResolvedValueOnce(noProfile)
    replaceMyArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 404, message: 'Artisan profile not found', issues: [] },
    })
    const user = userEvent.setup({ delay: null })
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Corriger mon profil' }))
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))

    expect(await screen.findByRole('button', { name: 'Créer mon profil' })).toBeInTheDocument()
    expect(getMyArtisanProfileDetails).toHaveBeenCalledTimes(2)
  })
})
