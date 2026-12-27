import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InterventionsPage } from './InterventionsPage'
import { NewInterventionPage } from './NewInterventionPage'
import { SendInterventionPage } from './SendInterventionPage'

const api = vi.hoisted(() => ({
  listInterventions: vi.fn(),
  deleteIntervention: vi.fn(),
  listTrades: vi.fn(),
  createIntervention: vi.fn(),
  listEligibleArtisans: vi.fn(),
  submitIntervention: vi.fn(),
}))
const auth = vi.hoisted(() => ({ role: 'customer' }))

vi.mock('../lib/api', () => api)
vi.mock('../context/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'a@b.fr', name: 'A', role: auth.role } }),
}))

const intervention = {
  id: 'i1',
  tradeId: 't1',
  title: 'Fuite sous évier',
  description: "L'eau coule depuis ce matin",
  urgency: 'urgent',
  address: { street: '12 rue de la République', postalCode: '69001', city: 'Lyon' },
  status: 'draft',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/demandes" element={<InterventionsPage />} />
        <Route path="/demandes/nouvelle" element={<NewInterventionPage />} />
        <Route path="/demandes/:id/envoyer" element={<SendInterventionPage />} />
      </Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  vi.clearAllMocks()
  auth.role = 'customer'
})

describe('InterventionsPage', () => {
  it('lists the requests with their status and draft actions', async () => {
    api.listInterventions.mockResolvedValue({ data: { data: [intervention] }, error: null })
    renderAt('/demandes')

    expect(await screen.findByText('Fuite sous évier')).toBeInTheDocument()
    expect(screen.getByText('Brouillon')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Nouvelle demande' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Choisir les artisans/ })).toBeInTheDocument()
  })

  it('shows an empty state and hides the creation link for an artisan', async () => {
    auth.role = 'worker'
    api.listInterventions.mockResolvedValue({ data: { data: [] }, error: null })
    renderAt('/demandes')

    expect(await screen.findByText(/Aucune demande/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Demandes reçues' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Nouvelle demande' })).not.toBeInTheDocument()
  })

  it('deletes a draft and reloads', async () => {
    api.listInterventions
      .mockResolvedValueOnce({ data: { data: [intervention] }, error: null })
      .mockResolvedValueOnce({ data: { data: [] }, error: null })
    api.deleteIntervention.mockResolvedValue({ data: null, error: null })
    renderAt('/demandes')

    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer' }))

    expect(api.deleteIntervention).toHaveBeenCalledWith('i1')
    expect(await screen.findByText(/pas encore de demande/)).toBeInTheDocument()
  })

  it('reports a loading failure', async () => {
    api.listInterventions.mockResolvedValue({ data: null, error: { status: 500, issues: [] } })
    renderAt('/demandes')
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger')
  })
})

describe('NewInterventionPage', () => {
  beforeEach(() => {
    api.listTrades.mockResolvedValue({
      data: { data: [{ id: 't1', slug: 'plumber', name: 'Plombier' }] },
      error: null,
    })
  })

  it('validates before calling the API', async () => {
    renderAt('/demandes/nouvelle')
    await screen.findByRole('option', { name: 'Plombier' })
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Veuillez choisir un métier')
    expect(api.createIntervention).not.toHaveBeenCalled()
  })

  it('creates the draft then moves on to the artisan choice', async () => {
    api.createIntervention.mockResolvedValue({ data: intervention, error: null })
    api.listEligibleArtisans.mockResolvedValue({ data: { data: [] }, error: null })
    renderAt('/demandes/nouvelle')
    await screen.findByRole('option', { name: 'Plombier' })

    await userEvent.selectOptions(screen.getByLabelText('Métier'), 't1')
    await userEvent.type(screen.getByLabelText('Titre'), 'Fuite sous évier')
    await userEvent.type(screen.getByLabelText('Description du problème'), 'Ça coule beaucoup')
    await userEvent.type(screen.getByLabelText("Adresse de l'intervention"), '12 rue de la Paix')
    await userEvent.type(screen.getByLabelText('Code postal'), '69001')
    await userEvent.type(screen.getByLabelText('Ville'), 'Lyon')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))

    expect(api.createIntervention).toHaveBeenCalledWith({
      tradeId: 't1',
      title: 'Fuite sous évier',
      description: 'Ça coule beaucoup',
      urgency: 'normal',
      address: { street: '12 rue de la Paix', postalCode: '69001', city: 'Lyon' },
    })
    expect(await screen.findByRole('heading', { name: 'Choisir les artisans' })).toBeInTheDocument()
  })
})

describe('SendInterventionPage', () => {
  const artisans = [
    { id: 'a1', companyName: 'Dupont Plomberie', city: 'Lyon', description: null },
    { id: 'a2', companyName: 'Martin Élec', city: 'Villeurbanne', description: 'Depuis 2010' },
  ]

  it('preselects the artisan chosen from their profile', async () => {
    api.listEligibleArtisans.mockResolvedValue({ data: { data: artisans }, error: null })
    renderAt('/demandes/i1/envoyer?artisan=a2')
    await screen.findByText('Martin Élec')
    expect(screen.getByRole('checkbox', { name: /Martin Élec/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Dupont Plomberie/ })).not.toBeChecked()
  })

  it('ignores a preselected artisan that is not eligible', async () => {
    api.listEligibleArtisans.mockResolvedValue({ data: { data: artisans }, error: null })
    renderAt('/demandes/i1/envoyer?artisan=zzz')
    await screen.findByText('Martin Élec')
    expect(screen.getAllByRole('checkbox').every((c) => !(c as HTMLInputElement).checked)).toBe(
      true,
    )
  })

  it('sends to the selected artisans', async () => {
    api.listEligibleArtisans.mockResolvedValue({ data: { data: artisans }, error: null })
    api.submitIntervention.mockResolvedValue({ data: { data: [] }, error: null })
    api.listInterventions.mockResolvedValue({ data: { data: [] }, error: null })
    renderAt('/demandes/i1/envoyer')

    const send = await screen.findByRole('button', { name: /Envoyer la demande/ })
    expect(send).toBeDisabled()
    await userEvent.click(screen.getByLabelText(/Dupont Plomberie/))
    await userEvent.click(screen.getByLabelText(/Martin Élec/))
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la demande (2)' }))

    expect(api.submitIntervention).toHaveBeenCalledWith('i1', ['a1', 'a2'])
    expect(await screen.findByRole('heading', { name: 'Mes demandes' })).toBeInTheDocument()
  })

  it('explains an already sent request', async () => {
    api.listEligibleArtisans.mockResolvedValue({ data: { data: artisans }, error: null })
    api.submitIntervention.mockResolvedValue({ data: null, error: { status: 409, issues: [] } })
    renderAt('/demandes/i1/envoyer')

    await userEvent.click(await screen.findByLabelText(/Dupont Plomberie/))
    await userEvent.click(screen.getByRole('button', { name: /Envoyer la demande/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('déjà été envoyée')
  })
})
