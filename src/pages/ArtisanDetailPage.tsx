import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { getArtisan, type PublicArtisan } from '../lib/api'

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

type State =
  | { status: 'loading' }
  | { status: 'notFound' }
  | { status: 'error' }
  | { status: 'ok'; artisan: PublicArtisan }

const ctaClass =
  'inline-flex min-h-11 items-center justify-center rounded-input bg-accent-2 px-5 font-display font-semibold text-cotton no-underline hover:bg-accent hover:text-ink'

export function ArtisanDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    void getArtisan(id).then((result) => {
      if (cancelled) return
      if (!result.error) setState({ status: 'ok', artisan: result.data })
      else setState({ status: result.error.status === 404 ? 'notFound' : 'error' })
    })
    return () => {
      cancelled = true
    }
  }, [id])

  const back = (
    <Link to="/artisans" className="mb-4 inline-block text-sm text-accent-2 hover:underline">
      Retour à la recherche
    </Link>
  )

  if (state.status === 'loading') {
    return <p className="p-6 text-muted">Chargement...</p>
  }
  if (state.status !== 'ok') {
    return (
      <div className="mx-auto max-w-3xl p-6">
        {back}
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
        >
          {state.status === 'notFound'
            ? "Cet artisan n'existe pas ou n'est plus disponible."
            : "Impossible de charger l'artisan."}
        </div>
      </div>
    )
  }

  const { artisan } = state
  const { hourlyRate, travelFee } = artisan.rates

  return (
    <div className="bg-paper px-4 py-8">
      <div className="mx-auto max-w-3xl">
        {back}
        <article className="rounded-card border border-rule bg-cotton p-6 shadow-soft">
          <h1 className="font-display text-3xl font-semibold text-ink">{artisan.displayName}</h1>
          {artisan.city && <p className="mt-1 text-muted">{artisan.city}</p>}

          {artisan.trades.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {artisan.trades.map((trade) => (
                <li
                  key={trade.slug}
                  className="rounded-full bg-accent-pale px-3 py-1 text-sm font-semibold text-accent-2"
                >
                  {trade.name}
                </li>
              ))}
            </ul>
          )}

          {artisan.description && <p className="mt-4 text-ink-2">{artisan.description}</p>}

          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-muted">Tarif horaire</dt>
              <dd className="font-semibold text-ink">
                {hourlyRate === null ? 'Sur devis' : euro.format(hourlyRate)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Frais de déplacement</dt>
              <dd className="font-semibold text-ink">
                {travelFee === null ? 'Sur devis' : euro.format(travelFee)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Avis</dt>
              <dd className="font-semibold text-ink">
                {artisan.ratingAverage === null
                  ? "Pas encore d'avis"
                  : `${artisan.ratingAverage.toFixed(1)} / 5 (${artisan.reviewCount})`}
              </dd>
            </div>
          </dl>

          {artisan.serviceArea && (
            <p className="mt-6 text-sm text-ink-2">
              Zone d'intervention : {artisan.serviceArea.radiusKm} km autour de{' '}
              {artisan.serviceArea.address}
            </p>
          )}

          {artisan.photos.length > 0 && (
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {artisan.photos.map((photo) => (
                <li key={photo.id}>
                  <img
                    src={photo.url}
                    alt={`Réalisation de ${artisan.displayName}`}
                    loading="lazy"
                    className="aspect-square w-full rounded-input object-cover"
                  />
                </li>
              ))}
            </ul>
          )}

          <div className="mt-8">
            {user?.role === 'customer' ? (
              <Link
                to={`/demandes/nouvelle?artisan=${encodeURIComponent(artisan.id)}`}
                className={ctaClass}
              >
                Demander une intervention
              </Link>
            ) : !user ? (
              <Link to="/login" className={ctaClass}>
                Connectez-vous pour demander une intervention
              </Link>
            ) : null}
          </div>
        </article>
      </div>
    </div>
  )
}
