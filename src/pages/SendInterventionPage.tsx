import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { listEligibleArtisans, submitIntervention, type ArtisanOption } from '../lib/api'

const MAX_ARTISANS = 5

export function SendInterventionPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [artisans, setArtisans] = useState<ArtisanOption[] | null>(null)
  const [searchParams] = useSearchParams()
  const preselected = searchParams.get('artisan')
  const [selected, setSelected] = useState<string[]>(preselected ? [preselected] : [])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    void listEligibleArtisans().then((result) => {
      if (result.error) setError('Impossible de charger les artisans.')
      else {
        setArtisans(result.data.data)
        // Drop a preselected artisan that cannot receive this request
        setSelected((current) => current.filter((v) => result.data.data.some((a) => a.id === v)))
      }
    })
  }, [])

  const toggle = (artisanId: string) =>
    setSelected((current) =>
      current.includes(artisanId)
        ? current.filter((value) => value !== artisanId)
        : current.length < MAX_ARTISANS
          ? [...current, artisanId]
          : current,
    )

  const send = async () => {
    if (loading || selected.length === 0) return
    setLoading(true)
    setError('')
    const result = await submitIntervention(id, selected)
    setLoading(false)
    if (result.error) {
      setError(
        result.error.status === 409
          ? 'Cette demande a déjà été envoyée.'
          : "L'envoi a échoué, veuillez réessayer.",
      )
      return
    }
    navigate('/demandes')
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-1 font-display text-2xl font-semibold text-ink">Choisir les artisans</h1>
      <p className="mb-6 text-sm text-muted">
        Sélectionnez jusqu'à {MAX_ARTISANS} artisans à qui envoyer votre demande.
      </p>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
        >
          {error}
        </div>
      )}

      {artisans === null && !error && <p className="text-muted">Chargement...</p>}
      {artisans?.length === 0 && (
        <p className="rounded-card border border-rule bg-cotton p-6 text-center text-muted">
          Aucun artisan n'est disponible pour l'instant. Votre demande reste en brouillon.
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {artisans?.map((artisan) => {
          const checked = selected.includes(artisan.id)
          return (
            <li key={artisan.id}>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-card border bg-cotton p-4 ${
                  checked ? 'border-accent-2' : 'border-rule'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(artisan.id)}
                  className="mt-1 size-4"
                />
                <span>
                  <span className="block font-display font-semibold text-ink">
                    {artisan.companyName}
                  </span>
                  <span className="block text-sm text-muted">{artisan.city}</span>
                  {artisan.description && (
                    <span className="mt-1 block text-sm text-ink-2">{artisan.description}</span>
                  )}
                </span>
              </label>
            </li>
          )
        })}
      </ul>

      <div className="mt-6 flex items-center gap-4">
        <button
          type="button"
          onClick={() => void send()}
          disabled={loading || selected.length === 0}
          className="min-h-11 rounded-input bg-accent-2 px-4 font-display font-semibold text-cotton hover:bg-accent hover:text-ink disabled:opacity-60"
        >
          {loading ? 'Envoi...' : `Envoyer la demande (${selected.length})`}
        </button>
        <Link to="/demandes" className="text-sm text-muted underline">
          Plus tard
        </Link>
      </div>
    </div>
  )
}
