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
        <Route
          path="/artisans"
          element={
            <>
              <ArtisansSearchPage />
              <Location />
            </>
          }
        />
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

  describe('maximum distance', () => {
    const lastSearch = () => api.searchArtisans.mock.lastCall![0] as { maxDistanceKm?: number }

    beforeEach(() => {
      api.geocodeAddress.mockResolvedValue({ lat: 45.76, lng: 4.83, label: 'Lyon' })
      api.searchArtisans.mockResolvedValue(page([artisan]))
    })

    it('searches within the distance given in the URL, around the address', async () => {
      renderAt('/artisans?address=Lyon&maxDistanceKm=15')
      await screen.findByText('Plomberie Martin')
      expect(api.searchArtisans).toHaveBeenCalledWith(
        expect.objectContaining({ lat: 45.76, lng: 4.83, maxDistanceKm: 15 }),
      )
      const field = screen.getByLabelText('Distance max (km)')
      expect(field).toBeEnabled()
      expect(field).toHaveValue(15)
    })

    it('puts the distance in the URL and searches again when submitted', async () => {
      renderAt('/artisans?address=Lyon&sort=distance')
      await screen.findByText('Plomberie Martin')
      expect(lastSearch().maxDistanceKm).toBeUndefined()

      await userEvent.type(screen.getByLabelText('Distance max (km)'), '10')
      await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))

      expect(await screen.findByTestId('location')).toHaveTextContent(
        '/artisans?address=Lyon&maxDistanceKm=10&sort=distance',
      )
      expect(api.searchArtisans).toHaveBeenLastCalledWith(
        expect.objectContaining({
          lat: 45.76,
          lng: 4.83,
          maxDistanceKm: 10,
          sort: 'distance',
          page: 1,
        }),
      )
    })

    it('goes back to the first page when the distance changes', async () => {
      api.searchArtisans.mockResolvedValue(page([artisan], 30))
      renderAt('/artisans?address=Lyon&page=2')
      await screen.findByText('Page 2 sur 3')
      await userEvent.type(screen.getByLabelText('Distance max (km)'), '5')
      await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
      await screen.findByText('Page 1 sur 3')
      expect(api.searchArtisans).toHaveBeenLastCalledWith(
        expect.objectContaining({ maxDistanceKm: 5, page: 1 }),
      )
    })

    it('removes the limit when the field is emptied', async () => {
      renderAt('/artisans?address=Lyon&maxDistanceKm=15')
      await screen.findByText('Plomberie Martin')
      await userEvent.clear(screen.getByLabelText('Distance max (km)'))
      await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
      expect(await screen.findByTestId('location')).toHaveTextContent('/artisans?address=Lyon')
      expect(screen.getByTestId('location')).not.toHaveTextContent('maxDistanceKm')
      expect(lastSearch().maxDistanceKm).toBeUndefined()
    })

    it('is disabled, with an explanation, and not sent while there is no address', async () => {
      renderAt('/artisans?maxDistanceKm=15')
      await screen.findByText('Plomberie Martin')
      const field = screen.getByLabelText('Distance max (km)')
      expect(field).toBeDisabled()
      expect(field).toHaveValue(null)
      expect(field).toHaveAccessibleDescription(/avec une adresse/)
      expect(api.geocodeAddress).not.toHaveBeenCalled()
      expect(lastSearch().maxDistanceKm).toBeUndefined()
    })

    it('drops the distance when the address is cleared', async () => {
      renderAt('/artisans?address=Lyon&maxDistanceKm=15')
      await screen.findByText('Plomberie Martin')
      await userEvent.clear(screen.getByLabelText('Adresse, ville ou code postal'))
      await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
      expect(await screen.findByTestId('location')).toHaveTextContent(
        /^\/artisans\?sort=relevance$/,
      )
      expect(lastSearch().maxDistanceKm).toBeUndefined()
      expect(screen.getByLabelText('Distance max (km)')).toBeDisabled()
    })

    it.each(['abc', '0', '-3', '0.5'])('ignores the unusable distance %s', async (value) => {
      renderAt(`/artisans?address=Lyon&maxDistanceKm=${value}`)
      await screen.findByText('Plomberie Martin')
      expect(lastSearch().maxDistanceKm).toBeUndefined()
      expect(screen.getByLabelText('Distance max (km)')).toHaveValue(null)
    })
  })

  describe('sort by rating', () => {
    const rated = {
      ...artisan,
      id: 'a2',
      displayName: 'Électricité Durand',
      ratingAverage: 4.5,
      reviewCount: 2,
    }

    it('asks the API to sort by rating', async () => {
      api.searchArtisans.mockResolvedValue(page([rated, artisan]))
      renderAt('/artisans')
      await screen.findByText('Plomberie Martin', { selector: 'h2' })
      await userEvent.selectOptions(screen.getByLabelText('Trier par'), 'rating')
      await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
      expect(await screen.findByTestId('location')).toHaveTextContent('/artisans?sort=rating')
      expect(api.searchArtisans).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: 'rating', page: 1 }),
      )
    })

    it('says that the sort has no effect while nobody has a review', async () => {
      api.searchArtisans.mockResolvedValue(page([artisan]))
      renderAt('/artisans?sort=rating')
      expect(await screen.findByText(/Aucun avis pour le moment/)).toBeInTheDocument()
    })

    it('does not say so when some artisans have a rating', async () => {
      api.searchArtisans.mockResolvedValue(page([rated, artisan]))
      renderAt('/artisans?sort=rating')
      await screen.findByText('2 artisans trouvés')
      expect(screen.queryByText(/Aucun avis pour le moment/)).not.toBeInTheDocument()
    })

    it('does not say so for the other sorts', async () => {
      api.searchArtisans.mockResolvedValue(page([artisan]))
      renderAt('/artisans?sort=price')
      await screen.findByText('1 artisan trouvé')
      expect(screen.queryByText(/Aucun avis pour le moment/)).not.toBeInTheDocument()
    })

    it('does not say so on later pages, where unrated artisans come last anyway', async () => {
      api.searchArtisans.mockResolvedValue(page([artisan], 30))
      renderAt('/artisans?sort=rating&page=3')
      await screen.findByText('Page 3 sur 3')
      expect(screen.queryByText(/Aucun avis pour le moment/)).not.toBeInTheDocument()
    })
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
