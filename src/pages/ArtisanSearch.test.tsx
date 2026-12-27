import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ArtisanDetailPage } from './ArtisanDetailPage'
import { ArtisansSearchPage } from './ArtisansSearchPage'

const api = vi.hoisted(() => ({
  searchArtisans: vi.fn(),
  getArtisan: vi.fn(),
  geocodeAddress: vi.fn(),
  listTrades: vi.fn(),
}))
const auth = vi.hoisted(() => ({ user: null as null | { role: string } }))

vi.mock('../lib/api', () => api)
vi.mock('../context/useAuth', () => ({
  useAuth: () => ({ user: auth.user }),
}))

const artisan = {
  id: 'a1',
  displayName: 'Plomberie Martin',
  description: 'Dépannage et installation',
  city: 'Lyon',
  trades: [{ slug: 'plomberie', name: 'Plomberie' }],
  rates: { hourlyRate: 55, travelFee: 20 },
  ratingAverage: null,
  reviewCount: 0,
  distanceKm: 3.2,
}

const page = (data: unknown[], total = data.length) => ({
  data: { data, meta: { page: 1, pageSize: 12, total } },
  error: null,
})

function Location() {
  const { pathname, search } = useLocation()
  return <p data-testid="location">{pathname + search}</p>
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/artisans" element={<ArtisansSearchPage />} />
        <Route path="/artisans/:id" element={<ArtisanDetailPage />} />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  vi.clearAllMocks()
  auth.user = null
  api.listTrades.mockResolvedValue({
    data: { data: [{ id: 't1', slug: 'plomberie', name: 'Plomberie' }] },
    error: null,
  })
})

describe('ArtisansSearchPage', () => {
  it('lists the artisans returned by the API', async () => {
    api.searchArtisans.mockResolvedValue(page([artisan]))
    renderAt('/artisans?trade=plomberie')
    expect(screen.getByText('Chargement...')).toBeInTheDocument()
    expect(await screen.findByText('Plomberie Martin')).toBeInTheDocument()
    expect(screen.getByText('55,00 € / h')).toBeInTheDocument()
    expect(screen.getByText('1 artisan trouvé')).toBeInTheDocument()
    expect(api.searchArtisans).toHaveBeenCalledWith(
      expect.objectContaining({ trade: 'plomberie', sort: 'relevance' }),
    )
    expect(screen.getByRole('link', { name: /Plomberie Martin/ })).toHaveAttribute(
      'href',
      '/artisans/a1',
    )
  })

  it('geocodes the address and searches around it', async () => {
    api.geocodeAddress.mockResolvedValue({ lat: 45.76, lng: 4.83, label: 'Lyon' })
    api.searchArtisans.mockResolvedValue(page([artisan]))
    renderAt('/artisans?address=Lyon&sort=distance')
    expect(await screen.findByText('3.2 km')).toBeInTheDocument()
    expect(api.searchArtisans).toHaveBeenCalledWith(
      expect.objectContaining({ lat: 45.76, lng: 4.83, sort: 'distance' }),
    )
  })

  it('shows an error when the address cannot be found', async () => {
    api.geocodeAddress.mockResolvedValue(null)
    renderAt('/artisans?address=zzz')
    expect(await screen.findByRole('alert')).toHaveTextContent('Adresse introuvable')
    expect(api.searchArtisans).not.toHaveBeenCalled()
  })

  it('shows an empty state', async () => {
    api.searchArtisans.mockResolvedValue(page([]))
    renderAt('/artisans')
    expect(await screen.findByText(/Aucun artisan ne correspond/)).toBeInTheDocument()
  })

  it('shows an error state when the search fails', async () => {
    api.searchArtisans.mockResolvedValue({ data: null, error: { status: 500, issues: [] } })
    renderAt('/artisans')
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger')
  })

  it('searches again with the submitted filters', async () => {
    api.searchArtisans.mockResolvedValue(page([artisan]))
    renderAt('/artisans')
    await screen.findByText('Plomberie Martin')
    await userEvent.type(screen.getByLabelText('Mot-clé'), 'fuite')
    await userEvent.type(screen.getByLabelText('Tarif horaire max (€)'), '60')
    await userEvent.selectOptions(screen.getByLabelText('Trier par'), 'price')
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
    expect(api.searchArtisans).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'fuite', maxHourlyRate: 60, sort: 'price', page: 1 }),
    )
  })

  it('paginates', async () => {
    api.searchArtisans.mockResolvedValue(page([artisan], 30))
    renderAt('/artisans')
    await screen.findByText('Page 1 sur 3')
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }))
    expect(api.searchArtisans).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
  })
})

describe('ArtisanDetailPage', () => {
  const full = { ...artisan, serviceArea: null, photos: [] }

  it('shows the artisan and asks anonymous visitors to log in', async () => {
    api.getArtisan.mockResolvedValue({ data: full, error: null })
    renderAt('/artisans/a1')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Plomberie Martin' }),
    ).toBeInTheDocument()
    expect(api.getArtisan).toHaveBeenCalledWith('a1')
    expect(screen.getByRole('link', { name: /Connectez-vous/ })).toHaveAttribute('href', '/login')
  })

  it('lets a customer start an intervention request for this artisan', async () => {
    auth.user = { role: 'customer' }
    api.getArtisan.mockResolvedValue({ data: full, error: null })
    renderAt('/artisans/a1')
    await userEvent.click(await screen.findByRole('link', { name: 'Demander une intervention' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/demandes/nouvelle?artisan=a1')
  })

  it('hides the call to action for other roles', async () => {
    auth.user = { role: 'worker' }
    api.getArtisan.mockResolvedValue({ data: full, error: null })
    renderAt('/artisans/a1')
    await screen.findByText('Plomberie Martin')
    expect(screen.queryByRole('link', { name: /intervention/ })).not.toBeInTheDocument()
  })

  it('shows a not found message', async () => {
    api.getArtisan.mockResolvedValue({ data: null, error: { status: 404, issues: [] } })
    renderAt('/artisans/zzz')
    expect(await screen.findByRole('alert')).toHaveTextContent("n'existe pas")
  })

  it('shows a generic error message', async () => {
    api.getArtisan.mockResolvedValue({ data: null, error: { status: 0, issues: [] } })
    renderAt('/artisans/a1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger')
  })
})
