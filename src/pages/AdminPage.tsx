import { useEffect, useState, type FormEvent } from 'react'
import {
  approveArtisan,
  listPendingArtisans,
  rejectArtisan,
  type ApiError,
  type PendingArtisan,
} from '../lib/api'

const MAX_REASON = 1000
const genericError = 'Une erreur est survenue.'

function actionError(error: ApiError) {
  if (error.status === 409) return 'Ce profil est incomplet et ne peut pas encore être validé.'
  return genericError
}

function ArtisanCard({
  artisan,
  onDone,
}: {
  artisan: PendingArtisan
  onDone: () => Promise<void>
}) {
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const finish = async (result: { error: ApiError | null }) => {
    if (result.error) {
      setError(actionError(result.error))
      setBusy(false)
      return
    }
    await onDone()
    setBusy(false)
  }

  const approve = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    await finish(await approveArtisan(artisan.id))
  }

  const reject = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const trimmed = reason.trim()
    if (!trimmed) {
      setReasonError('Veuillez saisir le motif du refus.')
      return
    }
    if (trimmed.length > MAX_REASON) {
      setReasonError(`${MAX_REASON} caractères maximum.`)
      return
    }
    setReasonError('')
    setBusy(true)
    setError('')
    await finish(await rejectArtisan(artisan.id, trimmed))
  }

  const inputId = `reason-${artisan.id}`
  // Signing up as an artisan creates an empty profile that cannot be approved until it is filled in
  const incomplete = !artisan.companyName || !artisan.siret

  return (
    <li className="rounded-card border border-rule bg-cotton p-4 shadow-soft">
      <h3 className="text-lg font-semibold text-ink">{artisan.companyName ?? 'Sans nom'}</h3>
      <div className="mt-2 grid gap-1 text-sm text-ink-2">
        <p>SIRET : {artisan.siret ?? '-'}</p>
        <p>Téléphone : {artisan.phone ?? '-'}</p>
        <p>
          Adresse : {[artisan.address, artisan.postalCode, artisan.city].filter(Boolean).join(' ')}
        </p>
        {artisan.description && <p>{artisan.description}</p>}
      </div>
      {incomplete && (
        <p className="mt-3 text-sm text-muted">
          Profil incomplet : l'artisan n'a pas encore renseigné ses informations.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
        >
          {error}
        </div>
      )}

      {rejecting ? (
        <form onSubmit={reject} noValidate className="mt-4 flex flex-col gap-3">
          <div>
            <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink-2">
              Motif du refus
              <span aria-hidden="true" className="ml-0.5 text-red-600">
                *
              </span>
            </label>
            <textarea
              id={inputId}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              aria-invalid={!!reasonError}
              aria-describedby={reasonError ? `${inputId}-error` : undefined}
              className="w-full rounded-input border border-rule-2 bg-cotton px-3 py-2 text-ink hover:border-slate focus-visible:border-accent-2"
            />
            {reasonError && (
              <p id={`${inputId}-error`} role="alert" className="mt-1 text-sm text-red-600">
                {reasonError}
              </p>
            )}
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 rounded-input bg-accent-2 px-4 font-display font-semibold text-cotton hover:bg-accent hover:text-ink disabled:opacity-50"
            >
              Confirmer le refus
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setRejecting(false)
                setReason('')
                setReasonError('')
              }}
              className="min-h-11 rounded-input border border-rule-2 px-4 font-display font-semibold text-ink-2 disabled:opacity-50"
            >
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={approve}
            disabled={busy || incomplete}
            className="min-h-11 rounded-input bg-accent-2 px-4 font-display font-semibold text-cotton hover:bg-accent hover:text-ink disabled:opacity-50"
          >
            Valider
          </button>
          <button
            type="button"
            onClick={() => setRejecting(true)}
            disabled={busy}
            className="min-h-11 rounded-input border border-rule-2 px-4 font-display font-semibold text-ink-2 disabled:opacity-50"
          >
            Refuser
          </button>
        </div>
      )}
    </li>
  )
}

export function AdminPage() {
  const [artisans, setArtisans] = useState<PendingArtisan[] | null>(null)
  const [error, setError] = useState('')

  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let current = true
    void listPendingArtisans().then((result) => {
      if (!current) return
      if (result.error) {
        setError(genericError)
        return
      }
      setError('')
      setArtisans(result.data)
    })
    return () => {
      current = false
    }
  }, [refresh])

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold">Espace administrateur</h1>
      <h2 className="mt-6 text-xl font-semibold text-ink">Artisans en attente de validation</h2>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
        >
          {error}
        </div>
      )}

      {artisans === null && !error && <p className="mt-4 text-muted">Chargement...</p>}
      {artisans?.length === 0 && (
        <p className="mt-4 text-muted">Aucun artisan en attente de validation.</p>
      )}
      {artisans && artisans.length > 0 && (
        <ul className="mt-4 flex max-w-2xl flex-col gap-4">
          {artisans.map((artisan) => (
            <ArtisanCard
              key={artisan.id}
              artisan={artisan}
              onDone={async () => setRefresh((n) => n + 1)}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
