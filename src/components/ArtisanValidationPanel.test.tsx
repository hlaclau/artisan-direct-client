import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiError, OwnArtisanProfileDetails } from '../lib/api'
import { storedProfile } from '../test/artisan-profile'
import { ArtisanValidationPanel } from './ArtisanValidationPanel'

const { replaceMyArtisanProfile, resubmitMyArtisanProfile } = vi.hoisted(() => ({
  replaceMyArtisanProfile: vi.fn(),
  resubmitMyArtisanProfile: vi.fn(),
}))

vi.mock('../lib/api', () => ({ replaceMyArtisanProfile, resubmitMyArtisanProfile }))

const onStale = vi.fn()

// The page owns the profile: this stand-in keeps what the panel reports, like the page does
function Page({ initial }: { initial: OwnArtisanProfileDetails }) {
  const [profile, setProfile] = useState(initial)
  return (
    <MemoryRouter>
      <ArtisanValidationPanel profile={profile} onChange={setProfile} onStale={onStale} />
    </MemoryRouter>
  )
}

const ok = (data: OwnArtisanProfileDetails) => ({ data, error: null })
const failure = (status: number, message?: string, issues: ApiError['issues'] = []) => ({
  data: null,
  error: { status, message, issues },
})

const startCorrection = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Corriger mon profil' }))

// Pasting keeps the tests fast: typing character by character is slow when the machine is busy
async function replaceValue(
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp | string,
  value: string,
) {
  const field = screen.getByLabelText(label)
  await user.clear(field)
  if (value) {
    await user.click(field)
    await user.paste(value)
  }
}

const saveButton = () => screen.getByRole('button', { name: 'Enregistrer les modifications' })
const resubmitButton = () =>
  screen.getByRole('button', { name: 'Demander une nouvelle validation' })

function setup(profile = storedProfile()) {
  const user = userEvent.setup({ delay: null })
  render(<Page initial={profile} />)
  return user
}

describe('ArtisanValidationPanel', () => {
  beforeEach(() => vi.clearAllMocks())

  describe('actions', () => {
    it('offers to correct the profile and to ask for a new validation once rejected', () => {
      setup()
      expect(screen.getByRole('status')).toHaveTextContent('Motif du refus : SIRET introuvable')
      expect(screen.getByRole('button', { name: 'Corriger mon profil' })).toBeEnabled()
      expect(resubmitButton()).toBeEnabled()
    })

    it.each([
      ['pending', null],
      ['approved', null],
      ['suspended', null],
      ['pending', 'Motif oublié'],
    ])('offers nothing for the %s status (reason %j)', (validationStatus, validationReason) => {
      setup(storedProfile({ validationStatus, validationReason }))
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      expect(screen.queryByText(/Corriger mon profil/)).not.toBeInTheDocument()
      expect(screen.queryByText(/nouvelle validation/)).not.toBeInTheDocument()
    })
  })

  describe('correcting the profile', () => {
    it('opens a form filled in with the stored values, keeping the reason in view', async () => {
      const user = setup()
      await startCorrection(user)

      expect(screen.getByRole('form', { name: 'Corriger mon profil' })).toBeInTheDocument()
      expect(screen.getByLabelText(/^Nom de l'entreprise/)).toHaveValue('Dupont SARL')
      expect(screen.getByLabelText(/^SIRET/)).toHaveValue('12345678901234')
      expect(screen.getByLabelText(/^Téléphone/)).toHaveValue('0612345678')
      expect(screen.getByLabelText(/^Adresse/)).toHaveValue('12 rue de la République')
      expect(screen.getByLabelText(/^Code postal/)).toHaveValue('69001')
      expect(screen.getByLabelText(/^Ville/)).toHaveValue('Lyon')
      expect(screen.getByLabelText('Description')).toHaveValue('Plomberie et chauffage')
      expect(screen.getByLabelText(/^Nom de l'entreprise/)).toHaveFocus()
      expect(screen.getByRole('status')).toHaveTextContent('Motif du refus : SIRET introuvable')
      // One step at a time: no way to ask for a validation with unsaved changes
      expect(screen.queryByRole('button', { name: /nouvelle validation/ })).not.toBeInTheDocument()
    })

    it('leaves the description empty when the profile has none', async () => {
      const user = setup(storedProfile({ description: null }))
      await startCorrection(user)
      expect(screen.getByLabelText('Description')).toHaveValue('')
    })

    it('sends every stored field, the ones the form hides unchanged while the address is', async () => {
      replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile({ phone: '0698765432' })))
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Téléphone/, '  0698765432  ')
      await user.click(saveButton())

      expect(replaceMyArtisanProfile).toHaveBeenCalledTimes(1)
      // toEqual also proves there is no extra field (id, status...): the API refuses them
      expect(replaceMyArtisanProfile).toHaveBeenCalledWith({
        companyName: 'Dupont SARL',
        siret: '12345678901234',
        phone: '0698765432',
        description: 'Plomberie et chauffage',
        address: '12 rue de la République',
        postalCode: '69001',
        city: 'Lyon',
        country: 'Belgique',
        departureAddress: '8 chemin des Vignes',
        departurePostalCode: '69300',
        departureCity: 'Caluire-et-Cuire',
        departureLatitude: 45.7946,
        departureLongitude: 4.8463,
        serviceRadiusKm: 35,
      })
    })

    it.each([
      ['company name', /^Nom de l'entreprise/, 'Dupont et Fils'],
      ['SIRET', /^SIRET/, '99999999999999'],
      ['phone', /^Téléphone/, '0698765432'],
      ['description', 'Description', 'Chauffagiste'],
    ])(
      'keeps the departure and the coordinates when only the %s changes',
      async (_name, label, value) => {
        replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile()))
        const user = setup()
        await startCorrection(user)
        await replaceValue(user, label, value)
        await user.click(saveButton())

        expect(replaceMyArtisanProfile).toHaveBeenCalledWith(
          expect.objectContaining({
            departureAddress: '8 chemin des Vignes',
            departurePostalCode: '69300',
            departureCity: 'Caluire-et-Cuire',
            departureLatitude: 45.7946,
            departureLongitude: 4.8463,
          }),
        )
      },
    )

    it.each([
      ['address', /^Adresse/, '3 place Bellecour', { address: '3 place Bellecour' }],
      ['postal code', /^Code postal/, '69002', { postalCode: '69002' }],
      ['city', /^Ville/, 'Villeurbanne', { city: 'Villeurbanne' }],
    ])(
      'moves the departure to the corrected address and clears the coordinates when the %s changes',
      async (_name, label, value, changed) => {
        replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile(changed)))
        const user = setup()
        await startCorrection(user)
        await replaceValue(user, label, value)
        await user.click(saveButton())

        // Same rule as the creation: the departure is the company address
        const address = {
          address: '12 rue de la République',
          postalCode: '69001',
          city: 'Lyon',
          ...changed,
        }
        expect(replaceMyArtisanProfile).toHaveBeenCalledWith({
          companyName: 'Dupont SARL',
          siret: '12345678901234',
          phone: '0612345678',
          description: 'Plomberie et chauffage',
          ...address,
          country: 'Belgique',
          departureAddress: address.address,
          departurePostalCode: address.postalCode,
          departureCity: address.city,
          departureLatitude: null,
          departureLongitude: null,
          serviceRadiusKm: 35,
        })
      },
    )

    it('does not take a value that only differs by its spaces for a correction', async () => {
      replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile()))
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Ville/, '  Lyon  ')
      await user.click(saveButton())

      expect(replaceMyArtisanProfile).toHaveBeenCalledWith(
        expect.objectContaining({ departureCity: 'Caluire-et-Cuire', departureLatitude: 45.7946 }),
      )
    })

    it('keeps a profile without coordinates without coordinates', async () => {
      replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile()))
      const user = setup(storedProfile({ departureLatitude: null, departureLongitude: null }))
      await startCorrection(user)
      await user.click(saveButton())
      expect(replaceMyArtisanProfile).toHaveBeenCalledWith(
        expect.objectContaining({ departureLatitude: null, departureLongitude: null }),
      )
    })

    it('sends a cleared description as null so the API empties it', async () => {
      replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile({ description: null })))
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, 'Description', '')
      await user.click(saveButton())
      expect(replaceMyArtisanProfile).toHaveBeenCalledWith(
        expect.objectContaining({ description: null }),
      )
    })

    it('confirms the save, still refused, and moves the focus to the confirmation', async () => {
      replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile({ phone: '0698765432' })))
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Téléphone/, '0698765432')
      await user.click(saveButton())

      const notice = await screen.findByText(/Vos modifications sont enregistrées/)
      expect(notice).toHaveFocus()
      expect(notice).toHaveTextContent('reste refusé')
      expect(screen.queryByRole('form')).not.toBeInTheDocument()
      expect(screen.getByText('Refusé')).toBeInTheDocument()
      expect(resubmitMyArtisanProfile).not.toHaveBeenCalled()
      expect(resubmitButton()).toBeEnabled()
    })

    it('shows what was saved when the artisan corrects the profile again', async () => {
      replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile({ phone: '0698765432' })))
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Téléphone/, '0698765432')
      await user.click(saveButton())
      await screen.findByText(/Vos modifications sont enregistrées/)

      await startCorrection(user)
      expect(screen.getByLabelText(/^Téléphone/)).toHaveValue('0698765432')
      // The confirmation describes the previous save: it goes away
      expect(screen.queryByText(/Vos modifications sont enregistrées/)).not.toBeInTheDocument()
    })

    it('throws the changes away on cancel and gives the focus back to the button', async () => {
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Téléphone/, '0698765432')
      await user.click(screen.getByRole('button', { name: 'Annuler' }))

      expect(replaceMyArtisanProfile).not.toHaveBeenCalled()
      expect(screen.queryByRole('form')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Corriger mon profil' })).toHaveFocus()
      await startCorrection(user)
      expect(screen.getByLabelText(/^Téléphone/)).toHaveValue('0612345678')
    })

    it('rejects a SIRET that is not 14 digits without calling the API', async () => {
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^SIRET/, '123')
      await user.click(saveButton())

      expect(await screen.findByText('Le SIRET doit contenir 14 chiffres.')).toBeInTheDocument()
      expect(screen.getByLabelText(/^SIRET/)).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByLabelText(/^SIRET/)).toHaveFocus()
      expect(replaceMyArtisanProfile).not.toHaveBeenCalled()
    })

    it('says which field is empty or too long without calling the API', async () => {
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Nom de l'entreprise/, '')
      await replaceValue(user, /^Téléphone/, '0'.repeat(25))
      await user.click(saveButton())

      expect(await screen.findByText("Veuillez saisir le nom de l'entreprise.")).toBeInTheDocument()
      expect(screen.getByText('20 caractères maximum.')).toBeInTheDocument()
      expect(replaceMyArtisanProfile).not.toHaveBeenCalled()
    })

    it('points at the SIRET field when the API says it is already used, keeping the input', async () => {
      replaceMyArtisanProfile.mockResolvedValue(failure(409, 'SIRET already used'))
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^SIRET/, '99999999999999')
      await user.click(saveButton())

      expect(
        await screen.findByText('Ce SIRET est déjà utilisé par un autre profil.'),
      ).toBeInTheDocument()
      expect(screen.getByLabelText(/^SIRET/)).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByLabelText(/^SIRET/)).toHaveValue('99999999999999')
      expect(saveButton()).toBeEnabled()
      expect(onStale).not.toHaveBeenCalled()
    })

    it('points at the fields the API rejected', async () => {
      replaceMyArtisanProfile.mockResolvedValue(
        failure(400, undefined, [{ field: 'siret', message: 'SIRET must be 14 digits' }]),
      )
      const user = setup()
      await startCorrection(user)
      await user.click(saveButton())

      expect(await screen.findByText('Le SIRET doit contenir 14 chiffres.')).toBeInTheDocument()
      expect(screen.getByLabelText(/^SIRET/)).toHaveAttribute('aria-invalid', 'true')
    })

    it.each([
      [401, 'Votre session a expiré. Veuillez vous reconnecter.'],
      [403, 'Seuls les comptes artisan ont un profil artisan.'],
      [500, 'Une erreur est survenue.'],
      [0, 'Une erreur est survenue.'],
    ])('keeps the form and what was typed on a %i', async (status, message) => {
      replaceMyArtisanProfile.mockResolvedValue(failure(status))
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Téléphone/, '0698765432')
      await user.click(saveButton())

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(document.body).not.toHaveTextContent(/500|API|erreur \d/i)
      expect(screen.getByLabelText(/^Téléphone/)).toHaveValue('0698765432')
      expect(saveButton()).toBeEnabled()
      expect(onStale).not.toHaveBeenCalled()
    })

    it.each([
      [404, 'Artisan profile not found'],
      [409, 'Artisan profile is incomplete'],
    ])('asks the page to read the profile again on a %i', async (status, message) => {
      replaceMyArtisanProfile.mockResolvedValue(failure(status, message))
      const user = setup()
      await startCorrection(user)
      await user.click(saveButton())

      expect(onStale).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('sends one request when the save button is clicked twice', async () => {
      let finish: (value: unknown) => void = () => {}
      replaceMyArtisanProfile.mockReturnValue(new Promise((resolve) => (finish = resolve)))
      const user = setup()
      await startCorrection(user)
      await user.dblClick(saveButton())

      expect(replaceMyArtisanProfile).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('button', { name: 'Enregistrement...' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Annuler' })).toBeDisabled()

      finish(ok(storedProfile()))
      expect(await screen.findByText(/Vos modifications sont enregistrées/)).toBeInTheDocument()
      expect(replaceMyArtisanProfile).toHaveBeenCalledTimes(1)
    })
  })

  describe('asking for a new validation', () => {
    it('shows the profile as waiting for validation, with nothing left to click', async () => {
      resubmitMyArtisanProfile.mockResolvedValue(
        ok(storedProfile({ validationStatus: 'pending', validationReason: null })),
      )
      const user = setup()
      await user.click(resubmitButton())

      const notice = await screen.findByText(/Votre demande a été envoyée/)
      expect(notice).toHaveFocus()
      expect(screen.getByText('En attente')).toBeInTheDocument()
      expect(screen.queryByText('Refusé')).not.toBeInTheDocument()
      expect(screen.queryByText(/Motif du refus/)).not.toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      expect(resubmitMyArtisanProfile).toHaveBeenCalledTimes(1)
      expect(resubmitMyArtisanProfile).toHaveBeenCalledWith()
      expect(onStale).not.toHaveBeenCalled()
    })

    it('sends one request when the button is clicked twice, and says it is working', async () => {
      let finish: (value: unknown) => void = () => {}
      resubmitMyArtisanProfile.mockReturnValue(new Promise((resolve) => (finish = resolve)))
      const user = setup()
      await user.dblClick(resubmitButton())

      expect(resubmitMyArtisanProfile).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('button', { name: 'Envoi en cours...' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Corriger mon profil' })).toBeDisabled()

      finish(ok(storedProfile({ validationStatus: 'pending', validationReason: null })))
      expect(await screen.findByText('En attente')).toBeInTheDocument()
      expect(resubmitMyArtisanProfile).toHaveBeenCalledTimes(1)
    })

    it.each([
      [409, 'Artisan profile is already pending'],
      [404, 'Artisan profile not found'],
    ])('asks the page to read the status again on a %i', async (status, message) => {
      resubmitMyArtisanProfile.mockResolvedValue(failure(status, message))
      const user = setup()
      await user.click(resubmitButton())

      expect(onStale).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(screen.queryByText(/Votre demande a été envoyée/)).not.toBeInTheDocument()
    })

    it.each([
      [500, "La demande n'a pas pu être envoyée. Veuillez réessayer."],
      [0, "La demande n'a pas pu être envoyée. Veuillez réessayer."],
      [403, 'Seuls les comptes artisan ont un profil artisan.'],
    ])('explains a %i and lets the artisan try again', async (status, message) => {
      resubmitMyArtisanProfile.mockResolvedValueOnce(failure(status))
      resubmitMyArtisanProfile.mockResolvedValueOnce(
        ok(storedProfile({ validationStatus: 'pending', validationReason: null })),
      )
      const user = setup()
      await user.click(resubmitButton())

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(document.body).not.toHaveTextContent(/500|API|erreur \d/i)
      expect(screen.getByText('Refusé')).toBeInTheDocument()
      expect(resubmitButton()).toBeEnabled()

      await user.click(resubmitButton())
      expect(await screen.findByText('En attente')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(resubmitMyArtisanProfile).toHaveBeenCalledTimes(2)
    })

    it('sends a signed-out artisan to the login page', async () => {
      resubmitMyArtisanProfile.mockResolvedValue(failure(401))
      const user = setup()
      await user.click(resubmitButton())

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Votre session a expiré. Veuillez vous reconnecter.',
      )
      expect(screen.getByRole('link', { name: 'Se reconnecter' })).toHaveAttribute('href', '/login')
    })

    it('keeps the saved corrections when the request fails, and succeeds on the next try', async () => {
      replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile({ phone: '0698765432' })))
      resubmitMyArtisanProfile.mockResolvedValueOnce(failure(500))
      resubmitMyArtisanProfile.mockResolvedValueOnce(
        ok(
          storedProfile({
            phone: '0698765432',
            validationStatus: 'pending',
            validationReason: null,
          }),
        ),
      )
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Téléphone/, '0698765432')
      await user.click(saveButton())
      await screen.findByText(/Vos modifications sont enregistrées/)

      await user.click(resubmitButton())
      expect(await screen.findByRole('alert')).toHaveTextContent(
        "La demande n'a pas pu être envoyée",
      )
      // Nothing is lost: the corrections stay saved and the next try only asks for the validation
      expect(screen.getByText(/Vos modifications sont enregistrées/)).toBeInTheDocument()
      await startCorrection(user)
      expect(screen.getByLabelText(/^Téléphone/)).toHaveValue('0698765432')
      await user.click(screen.getByRole('button', { name: 'Annuler' }))

      await user.click(resubmitButton())
      expect(await screen.findByText('En attente')).toBeInTheDocument()
      expect(replaceMyArtisanProfile).toHaveBeenCalledTimes(1)
      expect(resubmitMyArtisanProfile).toHaveBeenCalledTimes(2)
    })

    it('asks for the validation after a save, in that order', async () => {
      replaceMyArtisanProfile.mockResolvedValue(ok(storedProfile({ phone: '0698765432' })))
      resubmitMyArtisanProfile.mockResolvedValue(
        ok(
          storedProfile({
            phone: '0698765432',
            validationStatus: 'pending',
            validationReason: null,
          }),
        ),
      )
      const user = setup()
      await startCorrection(user)
      await replaceValue(user, /^Téléphone/, '0698765432')
      await user.click(saveButton())
      await screen.findByText(/Vos modifications sont enregistrées/)
      await user.click(resubmitButton())

      expect(await screen.findByText('En attente')).toBeInTheDocument()
      expect(replaceMyArtisanProfile.mock.invocationCallOrder[0]).toBeLessThan(
        resubmitMyArtisanProfile.mock.invocationCallOrder[0],
      )
      expect(screen.getByText(/Votre demande a été envoyée/)).toBeInTheDocument()
      expect(screen.queryByText(/Vos modifications sont enregistrées/)).not.toBeInTheDocument()
    })
  })
})
