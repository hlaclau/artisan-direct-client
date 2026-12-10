import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminPage } from './AdminPage'

const { listPendingArtisans, approveArtisan, rejectArtisan } = vi.hoisted(() => ({
  listPendingArtisans: vi.fn(),
  approveArtisan: vi.fn(),
  rejectArtisan: vi.fn(),
}))

vi.mock('../lib/api', () => ({ listPendingArtisans, approveArtisan, rejectArtisan }))

const artisan = (id: string, companyName: string) => ({
  id,
  companyName,
  siret: '12345678901234',
  phone: '0612345678',
  address: '12 rue de la République',
  postalCode: '69001',
  city: 'Lyon',
  description: null,
  createdAt: '2026-12-08T10:00:00.000Z',
})

const ok = (data: unknown) => ({ data, error: null })
const fail = (status: number) => ({ data: null, error: { status, issues: [] } })

describe('AdminPage', () => {
  beforeEach(() => vi.resetAllMocks())

  it('lists the artisans waiting for validation', async () => {
    listPendingArtisans.mockResolvedValue(
      ok([artisan('a1', 'Dupont SARL'), artisan('a2', 'Martin')]),
    )
    render(<AdminPage />)
    expect(await screen.findByText('Dupont SARL')).toBeInTheDocument()
    expect(screen.getByText('Martin')).toBeInTheDocument()
    expect(listPendingArtisans).toHaveBeenCalled()
  })

  it('says when nobody is waiting', async () => {
    listPendingArtisans.mockResolvedValue(ok([]))
    render(<AdminPage />)
    expect(await screen.findByText('Aucun artisan en attente de validation.')).toBeInTheDocument()
  })

  it('approves an artisan and refreshes the list', async () => {
    listPendingArtisans
      .mockResolvedValueOnce(ok([artisan('a1', 'Dupont SARL')]))
      .mockResolvedValueOnce(ok([]))
    approveArtisan.mockResolvedValue(ok({}))
    render(<AdminPage />)
    await userEvent
      .setup({ delay: null })
      .click(await screen.findByRole('button', { name: 'Valider' }))
    expect(approveArtisan).toHaveBeenCalledWith('a1')
    expect(await screen.findByText('Aucun artisan en attente de validation.')).toBeInTheDocument()
    expect(listPendingArtisans).toHaveBeenCalledTimes(2)
  })

  it('asks for a reason before rejecting, and flags the empty field', async () => {
    listPendingArtisans.mockResolvedValue(ok([artisan('a1', 'Dupont SARL')]))
    render(<AdminPage />)
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Refuser' }))
    expect(screen.getByLabelText(/^Motif du refus/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmer le refus' }))
    expect(await screen.findByText('Veuillez saisir le motif du refus.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Motif du refus/)).toHaveAttribute('aria-invalid', 'true')
    expect(rejectArtisan).not.toHaveBeenCalled()
  })

  it('marks the reason as mandatory with a star', async () => {
    listPendingArtisans.mockResolvedValue(ok([artisan('a1', 'Dupont SARL')]))
    render(<AdminPage />)
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Refuser' }))
    expect(screen.getByLabelText(/^Motif du refus/).closest('div')).toHaveTextContent('*')
  })

  it('rejects with the reason and refreshes the list', async () => {
    listPendingArtisans
      .mockResolvedValueOnce(ok([artisan('a1', 'Dupont SARL')]))
      .mockResolvedValueOnce(ok([]))
    rejectArtisan.mockResolvedValue(ok({}))
    render(<AdminPage />)
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Refuser' }))
    await user.click(screen.getByLabelText(/^Motif du refus/))
    await user.paste('SIRET introuvable')
    await user.click(screen.getByRole('button', { name: 'Confirmer le refus' }))
    expect(rejectArtisan).toHaveBeenCalledWith('a1', 'SIRET introuvable')
    expect(await screen.findByText('Aucun artisan en attente de validation.')).toBeInTheDocument()
  })

  it('says the profile is incomplete when it cannot be approved yet', async () => {
    listPendingArtisans.mockResolvedValue(ok([artisan('a1', 'Dupont SARL')]))
    approveArtisan.mockResolvedValue(fail(409))
    render(<AdminPage />)
    await userEvent
      .setup({ delay: null })
      .click(await screen.findByRole('button', { name: 'Valider' }))
    expect(
      await screen.findByText('Ce profil est incomplet et ne peut pas encore être validé.'),
    ).toBeInTheDocument()
  })

  it.each([404, 500, 0])('hides technical errors (status %i) on an action', async (status) => {
    listPendingArtisans.mockResolvedValue(ok([artisan('a1', 'Dupont SARL')]))
    approveArtisan.mockResolvedValue(fail(status))
    render(<AdminPage />)
    await userEvent
      .setup({ delay: null })
      .click(await screen.findByRole('button', { name: 'Valider' }))
    const card = (await screen.findByText('Dupont SARL')).closest('li')!
    expect(await within(card).findByText('Une erreur est survenue.')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/404|500|API|erreur \d/i)
  })

  it('shows a generic error when the list cannot be loaded', async () => {
    listPendingArtisans.mockResolvedValue(fail(500))
    render(<AdminPage />)
    expect(await screen.findByText('Une erreur est survenue.')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/500|API/)
  })

  it('does not let the admin approve an incomplete profile', async () => {
    listPendingArtisans.mockResolvedValue(
      ok([{ ...artisan('a1', ''), companyName: null, siret: null, phone: null }]),
    )
    render(<AdminPage />)
    expect(await screen.findByText(/Profil incomplet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Valider' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Refuser' })).toBeEnabled()
  })

  it('lets the admin try again when the list cannot be refreshed after an approval', async () => {
    listPendingArtisans
      .mockResolvedValueOnce(ok([artisan('a1', 'Dupont SARL')]))
      .mockResolvedValueOnce(fail(500))
    approveArtisan.mockResolvedValue(ok({}))
    render(<AdminPage />)
    await userEvent
      .setup({ delay: null })
      .click(await screen.findByRole('button', { name: 'Valider' }))
    expect(await screen.findByText('Une erreur est survenue.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Valider' })).toBeEnabled()
  })
})
