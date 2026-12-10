import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { createArtisanProfile, type ApiError } from '../lib/api'

type Field = 'companyName' | 'siret' | 'phone' | 'address' | 'postalCode' | 'city'
type Errors = Partial<Record<Field, string>>

const inputClass =
  'min-h-11 w-full rounded-input border border-rule-2 bg-cotton px-3 text-ink hover:border-slate focus-visible:border-accent-2'

// The API asks for a departure address: the company address fills it in
const apiFieldToForm: Record<string, Field> = {
  companyName: 'companyName',
  siret: 'siret',
  phone: 'phone',
  address: 'address',
  departureAddress: 'address',
  postalCode: 'postalCode',
  departurePostalCode: 'postalCode',
  city: 'city',
  departureCity: 'city',
}

const fieldOrder: Field[] = ['companyName', 'siret', 'phone', 'address', 'postalCode', 'city']

const genericError = 'Une erreur est survenue.'

// Only problems the user can fix are detailed: anything technical stays out of sight
function apiErrors(error: ApiError): { fields: Errors; message: string } {
  const fields: Errors = {}
  if (error.status === 400) {
    for (const issue of error.issues) {
      const field = apiFieldToForm[issue.field]
      if (field && !fields[field]) {
        fields[field] =
          field === 'siret' ? 'Le SIRET doit contenir 14 chiffres.' : 'Valeur invalide.'
      }
    }
    return {
      fields,
      message: Object.keys(fields).length
        ? 'Certains champs ne sont pas valides, corrigez-les ci-dessous.'
        : genericError,
    }
  }
  if (error.status === 409) {
    if (error.message?.includes('SIRET')) {
      fields.siret = 'Ce SIRET est déjà utilisé par un autre profil.'
      return { fields, message: 'Certains champs ne sont pas valides, corrigez-les ci-dessous.' }
    }
    return { fields, message: 'Un profil artisan existe déjà pour votre compte.' }
  }
  if (error.status === 401) {
    return { fields, message: 'Votre session a expiré. Veuillez vous reconnecter.' }
  }
  if (error.status === 403) {
    return { fields, message: 'Seuls les comptes artisan peuvent créer un profil artisan.' }
  }
  return { fields, message: genericError }
}

export function ArtisanProfilePage() {
  const [companyName, setCompanyName] = useState('')
  const [siret, setSiret] = useState('')
  const [phone, setPhone] = useState('')
  const [description, setDescription] = useState('')
  const [address, setAddress] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [city, setCity] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState(false)

  const focusFirstInvalid = (fields: Errors) => {
    const first = fieldOrder.find((field) => fields[field])
    if (first) document.getElementById(first)?.focus()
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (loading) return
    const nextErrors: Errors = {}
    if (!companyName.trim()) nextErrors.companyName = "Veuillez saisir le nom de l'entreprise."
    else if (companyName.trim().length > 200) nextErrors.companyName = '200 caractères maximum.'
    if (!/^\d{14}$/.test(siret.trim())) nextErrors.siret = 'Le SIRET doit contenir 14 chiffres.'
    if (phone.trim().length < 6) nextErrors.phone = 'Veuillez saisir un numéro de téléphone.'
    else if (phone.trim().length > 20) nextErrors.phone = '20 caractères maximum.'
    if (!address.trim()) nextErrors.address = "Veuillez saisir l'adresse."
    else if (address.trim().length > 300) nextErrors.address = '300 caractères maximum.'
    if (!postalCode.trim()) nextErrors.postalCode = 'Veuillez saisir le code postal.'
    else if (postalCode.trim().length > 10) nextErrors.postalCode = '10 caractères maximum.'
    if (!city.trim()) nextErrors.city = 'Veuillez saisir la ville.'
    else if (city.trim().length > 100) nextErrors.city = '100 caractères maximum.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setError('Certains champs ne sont pas valides, corrigez-les ci-dessous.')
      focusFirstInvalid(nextErrors)
      return
    }

    setLoading(true)
    setError('')
    // The API also asks where the artisan leaves from: the company address is used.
    const result = await createArtisanProfile({
      companyName: companyName.trim(),
      siret: siret.trim(),
      phone: phone.trim(),
      description: description.trim() || undefined,
      address: address.trim(),
      postalCode: postalCode.trim(),
      city: city.trim(),
      departureAddress: address.trim(),
      departurePostalCode: postalCode.trim(),
      departureCity: city.trim(),
    })
    setLoading(false)
    if (result.error) {
      const { fields, message } = apiErrors(result.error)
      setErrors(fields)
      setError(message)
      focusFirstInvalid(fields)
      return
    }
    setCreated(true)
  }

  if (created) {
    return (
      <div className="flex min-h-[calc(100vh-73px)] items-center justify-center bg-paper p-4">
        <div className="w-full max-w-md rounded-card border border-rule bg-cotton p-6 text-center shadow-soft">
          <h1 className="mb-2 text-2xl font-semibold text-ink">Profil créé</h1>
          <p role="status" className="mb-6 text-ink-2">
            Votre profil est en attente de validation par un administrateur.
          </p>
          <Link to="/dashboard" className="font-medium text-accent-2 underline hover:text-accent">
            Retour au tableau de bord
          </Link>
        </div>
      </div>
    )
  }

  const textField = (
    id: Field,
    label: string,
    value: string,
    set: (v: string) => void,
    props: { autoComplete?: string; inputMode?: 'numeric' | 'tel'; hint?: string } = {},
  ) => (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink-2">
        {label}
        <span aria-hidden="true" className="ml-0.5 text-red-600">
          *
        </span>
      </label>
      <input
        id={id}
        type="text"
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        value={value}
        onChange={(e) => set(e.target.value)}
        className={inputClass}
        required
        aria-invalid={!!errors[id]}
        aria-describedby={errors[id] ? `${id}-error` : undefined}
      />
      {props.hint && !errors[id] && <p className="mt-1 text-sm text-muted">{props.hint}</p>}
      {errors[id] && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red-600">
          {errors[id]}
        </p>
      )}
    </div>
  )

  return (
    <div className="flex min-h-[calc(100vh-73px)] items-center justify-center bg-paper p-4">
      <div className="w-full max-w-md rounded-card border border-rule bg-cotton p-6 shadow-soft">
        <h1 className="mb-6 text-2xl font-semibold text-ink">Mon profil artisan</h1>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
          >
            {error}
          </div>
        )}

        <p className="mb-4 text-sm text-muted">
          <span aria-hidden="true" className="text-red-600">
            *
          </span>{' '}
          Champs obligatoires
        </p>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {textField('companyName', "Nom de l'entreprise", companyName, setCompanyName, {
            autoComplete: 'organization',
          })}
          {textField('siret', 'SIRET', siret, setSiret, {
            inputMode: 'numeric',
            hint: '14 chiffres.',
          })}
          {textField('phone', 'Téléphone', phone, setPhone, {
            autoComplete: 'tel',
            inputMode: 'tel',
          })}
          {textField('address', 'Adresse', address, setAddress, {
            autoComplete: 'street-address',
          })}
          {textField('postalCode', 'Code postal', postalCode, setPostalCode, {
            autoComplete: 'postal-code',
          })}
          {textField('city', 'Ville', city, setCity, { autoComplete: 'address-level2' })}

          <div>
            <label htmlFor="description" className="mb-1 block text-sm font-medium text-ink-2">
              Description
            </label>
            <textarea
              id="description"
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${inputClass} py-2`}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="min-h-11 w-full rounded-input bg-accent-2 py-2 font-display font-semibold text-cotton transition-colors hover:bg-accent hover:text-ink disabled:opacity-50 disabled:hover:bg-accent-2 disabled:hover:text-cotton"
          >
            {loading ? 'Enregistrement...' : 'Créer mon profil'}
          </button>
        </form>
      </div>
    </div>
  )
}
