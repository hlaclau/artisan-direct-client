import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  geocodeAddress,
  listTrades,
  searchArtisans,
  type ArtisanSearchResult,
  type ArtisanSort,
  type ArtisanSummary,
  type Trade,
} from '../lib/api'

const PAGE_SIZE = 12

const inputClass =
  'min-h-11 w-full rounded-input border border-rule-2 bg-cotton px-3 text-ink hover:border-slate focus-visible:border-accent-2'

const sorts: { value: ArtisanSort; label: string }[] = [
  { value: 'relevance', label: 'Pertinence' },
  { value: 'distance', label: 'Distance' },
  { value: 'rating', label: 'Note' },
  { value: 'price', label: 'Tarif horaire' },
]

// A usable maximum distance: a number of km of at least 1, anything else means no limit
const parseMaxDistance = (value: string | null) => {
  const distance = Number(value)
  return value && Number.isFinite(distance) && distance >= 1 ? distance : undefined
}

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

export function ArtisanCard({ artisan }: { artisan: ArtisanSummary }) {
  const { hourlyRate } = artisan.rates
  return (
    <li>
      <Link
        to={`/artisans/${artisan.id}`}
        className="flex h-full flex-col gap-3 rounded-card border border-rule bg-cotton p-5 text-ink no-underline transition hover:-translate-y-0.5 hover:shadow-soft"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">{artisan.displayName}</h2>
          {artisan.distanceKm !== null && (
            <span className="whitespace-nowrap text-sm text-muted">{artisan.distanceKm} km</span>
          )}
        </div>
        {artisan.city && <p className="text-sm text-muted">{artisan.city}</p>}
        {artisan.trades.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {artisan.trades.map((trade) => (
              <li
                key={trade.slug}
                className="rounded-full bg-accent-pale px-2.5 py-1 text-xs font-semibold text-accent-2"
              >
                {trade.name}
              </li>
            ))}
          </ul>
        )}
        {artisan.description && (
          <p className="line-clamp-3 text-sm text-ink-2">{artisan.description}</p>
        )}
        <div className="mt-auto flex items-center justify-between pt-2 text-sm">
          <span className="text-muted">
            {artisan.ratingAverage === null
              ? "Pas encore d'avis"
              : `${artisan.ratingAverage.toFixed(1)} / 5 (${artisan.reviewCount} avis)`}
          </span>
          <span className="font-semibold">
            {hourlyRate === null ? 'Tarif sur devis' : `${euro.format(hourlyRate)} / h`}
          </span>
        </div>
      </Link>
    </li>
  )
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ok'; result: ArtisanSearchResult }

export function ArtisansSearchPage() {
  const [params, setParams] = useSearchParams()
  const [trades, setTrades] = useState<Trade[]>([])
  const [state, setState] = useState<State>({ status: 'loading' })

  const trade = params.get('trade') ?? ''
  const q = params.get('q') ?? ''
  const address = params.get('address') ?? ''
  const maxHourlyRate = params.get('maxHourlyRate') ?? ''
  // Measured from the address: ignored without one, as the API refuses it without a point
  const maxDistanceKm = address ? parseMaxDistance(params.get('maxDistanceKm')) : undefined
  const sortParam = params.get('sort')
  const sort: ArtisanSort = sorts.some((s) => s.value === sortParam)
    ? (sortParam as ArtisanSort)
    : 'relevance'
  const page = Math.max(1, Number(params.get('page')) || 1)

  useEffect(() => {
    void listTrades().then((result) => {
      if (!result.error) setTrades(result.data.data)
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      setState({ status: 'loading' })
      let point: { lat: number; lng: number } | undefined
      if (address) {
        const found = await geocodeAddress(address)
        if (cancelled) return
        if (!found) {
          setState({ status: 'error', message: `Adresse introuvable : « ${address} ».` })
          return
        }
        point = found
      }
      const result = await searchArtisans({
        trade: trade || undefined,
        q: q || undefined,
        lat: point?.lat,
        lng: point?.lng,
        maxHourlyRate: maxHourlyRate ? Number(maxHourlyRate) : undefined,
        maxDistanceKm,
        sort: point || sort !== 'distance' ? sort : 'relevance',
        page,
        pageSize: PAGE_SIZE,
      })
      if (cancelled) return
      if (result.error) {
        setState({ status: 'error', message: 'Impossible de charger les artisans.' })
      } else {
        setState({ status: 'ok', result: result.data })
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [trade, q, address, maxHourlyRate, maxDistanceKm, sort, page])

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const next = new URLSearchParams()
    for (const key of ['trade', 'q', 'address', 'maxHourlyRate', 'maxDistanceKm', 'sort']) {
      const value = String(data.get(key) ?? '').trim()
      if (value) next.set(key, value)
    }
    // A maximum distance is measured from the address: without one it is dropped
    if (!next.has('address')) next.delete('maxDistanceKm')
    setParams(next)
  }

  const goToPage = (target: number) => {
    const next = new URLSearchParams(params)
    next.set('page', String(target))
    setParams(next)
  }

  const total = state.status === 'ok' ? state.result.meta.total : 0
  // Best rated come first: a first page without any rating means there are no reviews at all yet
  const noReviewsYet =
    sort === 'rating' &&
    page === 1 &&
    state.status === 'ok' &&
    state.result.data.every((artisan) => artisan.ratingAverage === null)
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="bg-paper px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-6 font-display text-3xl font-semibold text-ink">Trouver un artisan</h1>

        <form
          role="search"
          onSubmit={onSubmit}
          // The key remounts the uncontrolled fields when the URL changes (landing links, back button)
          key={params.toString()}
          className="mb-8 grid gap-3 rounded-card border border-rule bg-cotton p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label htmlFor="trade" className="mb-1 block text-sm font-medium text-ink-2">
              Métier
            </label>
            <select id="trade" name="trade" defaultValue={trade} className={inputClass}>
              <option value="">Tous les métiers</option>
              {trade && !trades.some((t) => t.slug === trade) && (
                <option value={trade}>{trade}</option>
              )}
              {trades.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="q" className="mb-1 block text-sm font-medium text-ink-2">
              Mot-clé
            </label>
            <input
              id="q"
              name="q"
              type="text"
              defaultValue={q}
              placeholder="Nom, spécialité…"
              className={inputClass}
            />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="address" className="mb-1 block text-sm font-medium text-ink-2">
              Adresse, ville ou code postal
            </label>
            <input
              id="address"
              name="address"
              type="text"
              defaultValue={address}
              placeholder="Lyon, 69003…"
              autoComplete="street-address"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="maxHourlyRate" className="mb-1 block text-sm font-medium text-ink-2">
              Tarif horaire max (€)
            </label>
            <input
              id="maxHourlyRate"
              name="maxHourlyRate"
              type="number"
              min={0}
              defaultValue={maxHourlyRate}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="maxDistanceKm" className="mb-1 block text-sm font-medium text-ink-2">
              Distance max (km)
            </label>
            <input
              id="maxDistanceKm"
              name="maxDistanceKm"
              type="number"
              min={1}
              step="any"
              defaultValue={maxDistanceKm ?? ''}
              disabled={!address}
              aria-describedby={address ? undefined : 'maxDistanceKm-hint'}
              className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-60`}
            />
            {!address && (
              <p id="maxDistanceKm-hint" className="mt-1 text-xs text-muted">
                Lancez une recherche avec une adresse pour limiter la distance.
              </p>
            )}
          </div>
          <div>
            <label htmlFor="sort" className="mb-1 block text-sm font-medium text-ink-2">
              Trier par
            </label>
            <select id="sort" name="sort" defaultValue={sort} className={inputClass}>
              {sorts.map((s) => (
                <option key={s.value} value={s.value} disabled={s.value === 'distance' && !address}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="min-h-11 self-end rounded-input bg-accent-2 px-4 font-display font-semibold text-cotton hover:bg-accent hover:text-ink sm:col-span-2 lg:col-span-1"
          >
            Rechercher
          </button>
        </form>

        {state.status === 'loading' && <p className="text-muted">Chargement...</p>}
        {state.status === 'error' && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
          >
            {state.message}
          </div>
        )}
        {state.status === 'ok' && state.result.data.length === 0 && (
          <p className="rounded-card border border-rule bg-cotton p-6 text-center text-muted">
            Aucun artisan ne correspond à votre recherche. Essayez d'élargir les filtres.
          </p>
        )}
        {state.status === 'ok' && state.result.data.length > 0 && (
          <>
            <p className="mb-4 text-sm text-muted" role="status">
              {total} artisan{total > 1 ? 's' : ''} trouvé{total > 1 ? 's' : ''}
            </p>
            {noReviewsYet && (
              <p className="mb-4 text-sm text-muted">
                Aucun avis pour le moment : le tri par note prendra effet dès les premiers avis.
              </p>
            )}
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {state.result.data.map((artisan) => (
                <ArtisanCard key={artisan.id} artisan={artisan} />
              ))}
            </ul>
            {lastPage > 1 && (
              <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - 1)}
                  className="min-h-11 rounded-input border border-rule-2 px-4 text-ink disabled:opacity-50"
                >
                  Précédent
                </button>
                <span className="text-sm text-muted">
                  Page {page} sur {lastPage}
                </span>
                <button
                  type="button"
                  disabled={page >= lastPage}
                  onClick={() => goToPage(page + 1)}
                  className="min-h-11 rounded-input border border-rule-2 px-4 text-ink disabled:opacity-50"
                >
                  Suivant
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  )
}
