import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArtisanProfileForm } from '../components/ArtisanProfileForm'
import { ArtisanValidationPanel } from '../components/ArtisanValidationPanel'
import {
  createArtisanProfile,
  getMyArtisanProfileDetails,
  type ApiError,
  type OwnArtisanProfileDetails,
} from '../lib/api'
import {
  artisanOnlyMessage,
  isProfileConflict,
  sessionExpiredMessage,
  type ArtisanFormValues,
} from '../lib/artisan-profile-form'

function PageCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100vh-73px)] items-center justify-center bg-paper p-4">
      <div className="w-full max-w-md rounded-card border border-rule bg-cotton p-6 shadow-soft">
        {children}
      </div>
    </div>
  )
}

function CreateProfile({ onCreated }: { onCreated: () => void }) {
  const create = async (values: ArtisanFormValues): Promise<ApiError | null> => {
    // The API also asks where the artisan leaves from: the company address is used.
    const result = await createArtisanProfile({
      companyName: values.companyName,
      siret: values.siret,
      phone: values.phone,
      description: values.description || undefined,
      address: values.address,
      postalCode: values.postalCode,
      city: values.city,
      departureAddress: values.address,
      departurePostalCode: values.postalCode,
      departureCity: values.city,
    })
    if (result.error && !isProfileConflict(result.error)) return result.error
    onCreated()
    return null
  }

  return (
    <PageCard>
      <h1 className="mb-6 text-2xl font-semibold text-ink">Mon profil artisan</h1>
      <ArtisanProfileForm
        submitLabel="Créer mon profil"
        pendingLabel="Enregistrement..."
        onSubmit={create}
      />
    </PageCard>
  )
}

type Lookup =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'found'; profile: OwnArtisanProfileDetails }
  | { kind: 'error'; status: number }

function LookupError({ status, onRetry }: { status: number; onRetry: () => void }) {
  // Signing in again or switching account fixes 401 and 403: retrying would change nothing
  const retry = status !== 401 && status !== 403
  let message = 'Impossible de charger votre profil. Veuillez réessayer.'
  if (status === 401) message = sessionExpiredMessage
  if (status === 403) message = artisanOnlyMessage
  return (
    <>
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
      >
        {message}
      </div>
      {status === 401 && (
        <Link
          to="/login"
          className="mt-4 inline-block font-medium text-accent-2 underline hover:text-accent"
        >
          Se reconnecter
        </Link>
      )}
      {retry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 min-h-11 rounded-input border border-rule-2 px-4 font-display font-semibold text-ink-2 hover:border-slate"
        >
          Réessayer
        </button>
      )}
    </>
  )
}

export function ArtisanProfilePage() {
  const [lookup, setLookup] = useState<Lookup>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    void getMyArtisanProfileDetails().then((result) => {
      if (!current) return
      if (result.error) {
        // The API answers 404 until the artisan has filled in a complete profile
        setLookup(
          result.error.status === 404
            ? { kind: 'missing' }
            : { kind: 'error', status: result.error.status },
        )
        return
      }
      setLookup({ kind: 'found', profile: result.data })
    })
    return () => {
      current = false
    }
  }, [attempt])

  const reload = () => {
    setLookup({ kind: 'loading' })
    setAttempt((n) => n + 1)
  }

  if (lookup.kind === 'missing') return <CreateProfile onCreated={reload} />

  return (
    <PageCard>
      <h1 className="mb-6 text-2xl font-semibold text-ink">Mon profil artisan</h1>

      {lookup.kind === 'loading' && <p className="text-muted">Chargement...</p>}

      {lookup.kind === 'error' && <LookupError status={lookup.status} onRetry={reload} />}

      {lookup.kind === 'found' && (
        <>
          <p className="mb-4 font-medium text-ink-2">{lookup.profile.companyName}</p>
          <ArtisanValidationPanel
            profile={lookup.profile}
            onChange={(profile) => setLookup({ kind: 'found', profile })}
            onStale={reload}
          />
          <Link
            to="/dashboard"
            className="mt-6 inline-block font-medium text-accent-2 underline hover:text-accent"
          >
            Retour au tableau de bord
          </Link>
        </>
      )}
    </PageCard>
  )
}
