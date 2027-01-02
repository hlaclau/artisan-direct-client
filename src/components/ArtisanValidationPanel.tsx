import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  replaceMyArtisanProfile,
  resubmitMyArtisanProfile,
  type ApiError,
  type ArtisanProfileReplacement,
  type OwnArtisanProfileDetails,
} from '../lib/api'
import {
  artisanOnlyMessage,
  isProfileConflict,
  sessionExpiredMessage,
  type ArtisanFormValues,
} from '../lib/artisan-profile-form'
import { ArtisanProfileForm } from './ArtisanProfileForm'
import { ArtisanValidationStatus } from './ArtisanValidationStatus'

const savedNotice =
  "Vos modifications sont enregistrées. Votre profil reste refusé tant que vous n'avez pas demandé une nouvelle validation."
const resubmittedNotice =
  'Votre demande a été envoyée : un administrateur va réexaminer votre profil.'

const primaryButton =
  'min-h-11 w-full rounded-input bg-accent-2 py-2 font-display font-semibold text-cotton transition-colors hover:bg-accent hover:text-ink disabled:opacity-50 disabled:hover:bg-accent-2 disabled:hover:text-cotton'
const secondaryButton =
  'min-h-11 w-full rounded-input border border-rule-2 py-2 font-display font-semibold text-ink-2 hover:border-slate disabled:opacity-50 disabled:hover:border-rule-2'

const toFormValues = (profile: OwnArtisanProfileDetails): ArtisanFormValues => ({
  companyName: profile.companyName,
  siret: profile.siret,
  phone: profile.phone,
  description: profile.description ?? '',
  address: profile.address,
  postalCode: profile.postalCode,
  city: profile.city,
})

// The API replaces the whole profile and resets what is left out, so every stored field is sent:
// the form only knows seven of them and the others go back exactly as they were loaded.
// The exception is where the artisan leaves from: the creation copies the company address into
// it and the form never shows it, so a corrected address moves it too (same rule as creation).
// The stored coordinates describe the old address: they are only kept while it is unchanged,
// otherwise they are cleared (the client cannot geocode). Profiles created from the form have no
// coordinates anyway.
const toReplacement = (
  profile: OwnArtisanProfileDetails,
  values: ArtisanFormValues,
): ArtisanProfileReplacement => {
  const addressChanged =
    values.address !== profile.address ||
    values.postalCode !== profile.postalCode ||
    values.city !== profile.city
  return {
    companyName: values.companyName,
    siret: values.siret,
    phone: values.phone,
    description: values.description || null,
    address: values.address,
    postalCode: values.postalCode,
    city: values.city,
    country: profile.country,
    departureAddress: addressChanged ? values.address : profile.departureAddress,
    departurePostalCode: addressChanged ? values.postalCode : profile.departurePostalCode,
    departureCity: addressChanged ? values.city : profile.departureCity,
    departureLatitude: addressChanged ? null : profile.departureLatitude,
    departureLongitude: addressChanged ? null : profile.departureLongitude,
    serviceRadiusKm: profile.serviceRadiusKm,
  }
}

function resubmitMessage(status: number) {
  if (status === 401) return sessionExpiredMessage
  if (status === 403) return artisanOnlyMessage
  return "La demande n'a pas pu être envoyée. Veuillez réessayer."
}

function Notice({ children }: { children: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  // The button or the form the artisan just used is gone: the focus moves to the outcome
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <p
      ref={ref}
      role="status"
      tabIndex={-1}
      className="mt-4 rounded-lg border border-verified/30 bg-verified-pale p-3 text-sm text-verified"
    >
      {children}
    </p>
  )
}

interface Props {
  profile: OwnArtisanProfileDetails
  // The API answered with the profile as it is now (saved, or waiting for a new validation)
  onChange: (profile: OwnArtisanProfileDetails) => void
  // The profile is not what the page assumed (gone, not finalized, or already reviewed again):
  // the page has to read it again
  onStale: () => void
}

// The validation status of the artisan profile. While it is rejected, the artisan can correct the
// profile (PUT) and then ask for a new validation (POST resubmit): two explicit steps, so a failed
// request never hides a saved one and the second step is still there to retry.
export function ArtisanValidationPanel({ profile, onChange, onStale }: Props) {
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const [resubmitting, setResubmitting] = useState(false)
  const [resubmitFailure, setResubmitFailure] = useState<number | null>(null)
  // State updates are asynchronous: a ref stops a second request sent before the re-render
  const busy = useRef(false)
  const editButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      editButton.current?.focus()
    }
  }, [editing])

  const startEditing = () => {
    setNotice('')
    setResubmitFailure(null)
    setEditing(true)
  }

  const cancelEditing = () => {
    restoreFocus.current = true
    setEditing(false)
  }

  const save = async (values: ArtisanFormValues): Promise<ApiError | null> => {
    const result = await replaceMyArtisanProfile(toReplacement(profile, values))
    if (result.error) {
      if (result.error.status === 404 || isProfileConflict(result.error)) {
        onStale()
        return null
      }
      return result.error
    }
    setNotice(savedNotice)
    setEditing(false)
    onChange(result.data)
    return null
  }

  const resubmit = async () => {
    if (busy.current) return
    busy.current = true
    setResubmitting(true)
    setResubmitFailure(null)
    const result = await resubmitMyArtisanProfile()
    busy.current = false
    setResubmitting(false)
    if (!result.error) {
      setNotice(resubmittedNotice)
      onChange(result.data)
      return
    }
    // No complete profile or not rejected anymore: what the page shows is out of date
    if (result.error.status === 404 || result.error.status === 409) {
      onStale()
      return
    }
    setResubmitFailure(result.error.status)
  }

  const rejected = profile.validationStatus === 'rejected'
  const corrected = notice === savedNotice

  return (
    <>
      <ArtisanValidationStatus
        status={profile.validationStatus}
        reason={profile.validationReason}
      />

      {notice && <Notice key={notice}>{notice}</Notice>}

      {rejected && editing && (
        <div className="mt-6">
          <h2 id="correction-title" className="mb-4 text-lg font-semibold text-ink">
            Corriger mon profil
          </h2>
          <ArtisanProfileForm
            initialValues={toFormValues(profile)}
            submitLabel="Enregistrer les modifications"
            pendingLabel="Enregistrement..."
            onSubmit={save}
            onCancel={cancelEditing}
            labelledBy="correction-title"
            focusOnMount
          />
        </div>
      )}

      {rejected && !editing && (
        <div className="mt-6">
          <p className="mb-3 text-sm text-ink-2">
            Vous pouvez corriger votre profil, puis demander un nouvel examen à un administrateur.
          </p>
          {resubmitFailure !== null && (
            <div
              role="alert"
              className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
            >
              {resubmitMessage(resubmitFailure)}
              {resubmitFailure === 401 && (
                <Link
                  to="/login"
                  className="mt-2 block font-medium text-accent-2 underline hover:text-accent"
                >
                  Se reconnecter
                </Link>
              )}
            </div>
          )}
          <div className="flex flex-col gap-3">
            <button
              ref={editButton}
              type="button"
              onClick={startEditing}
              disabled={resubmitting}
              className={corrected ? secondaryButton : primaryButton}
            >
              Corriger mon profil
            </button>
            <button
              type="button"
              onClick={() => void resubmit()}
              disabled={resubmitting}
              className={corrected ? primaryButton : secondaryButton}
            >
              {resubmitting ? 'Envoi en cours...' : 'Demander une nouvelle validation'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
