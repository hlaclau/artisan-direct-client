import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ArtisanProfilePage } from './ArtisanProfilePage'

const { createArtisanProfile } = vi.hoisted(() => ({ createArtisanProfile: vi.fn() }))

vi.mock('../lib/api', () => ({ createArtisanProfile }))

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

function setup() {
  render(
    <MemoryRouter>
      <ArtisanProfilePage />
    </MemoryRouter>,
  )
}

describe('ArtisanProfilePage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('rejects a SIRET that is not 14 digits without calling the API', async () => {
    setup()
    await fill({ siret: '123' })
    expect(await screen.findByText('Le SIRET doit contenir 14 chiffres.')).toBeInTheDocument()
    expect(createArtisanProfile).not.toHaveBeenCalled()
  })

  it('sends the profile and says it waits for validation', async () => {
    createArtisanProfile.mockResolvedValue({ data: { validationStatus: 'pending' }, error: null })
    setup()
    await fill()
    expect(await screen.findByText(/en attente de validation/)).toBeInTheDocument()
    expect(createArtisanProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        companyName: 'Dupont SARL',
        siret: '12345678901234',
        departureCity: 'Lyon',
      }),
    )
  })

  it('says which field is too long without calling the server', async () => {
    setup()
    await fill({ phone: '0'.repeat(25) })
    expect(await screen.findByText('20 caractères maximum.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Téléphone/)).toHaveAttribute('aria-invalid', 'true')
    expect(createArtisanProfile).not.toHaveBeenCalled()
  })

  it('marks the mandatory fields with a star and leaves the description unmarked', () => {
    setup()
    expect(screen.getByText('Champs obligatoires')).toBeInTheDocument()
    expect(screen.getByLabelText(/^SIRET/).closest('div')).toHaveTextContent('*')
    expect(screen.getByLabelText('Description').closest('div')).not.toHaveTextContent('*')
  })

  it('points at the SIRET field when it is already used', async () => {
    createArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 409, message: 'SIRET already used', issues: [] },
    })
    setup()
    await fill()
    expect(
      await screen.findByText('Ce SIRET est déjà utilisé par un autre profil.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^SIRET/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('says a profile already exists when the account has one', async () => {
    createArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 409, message: 'Artisan profile already exists', issues: [] },
    })
    setup()
    await fill()
    expect(
      await screen.findByText('Un profil artisan existe déjà pour votre compte.'),
    ).toBeInTheDocument()
  })

  it('points at the fields the API rejected', async () => {
    createArtisanProfile.mockResolvedValue({
      data: null,
      error: { status: 400, issues: [{ field: 'phone', message: 'Too small' }] },
    })
    setup()
    await fill()
    expect(await screen.findByText('Valeur invalide.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Téléphone/)).toHaveAttribute('aria-invalid', 'true')
  })

  it.each([404, 500, 0])(
    'hides technical errors (status %i) behind a generic message',
    async (status) => {
      createArtisanProfile.mockResolvedValue({ data: null, error: { status, issues: [] } })
      setup()
      await fill()
      const alert = await screen.findByText('Une erreur est survenue.')
      expect(alert).toBeInTheDocument()
      expect(document.body).not.toHaveTextContent(/404|API|erreur \d/i)
    },
  )
})
