import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ApiError } from '../lib/api'
import {
  apiErrors,
  emptyArtisanForm,
  fieldOrder,
  invalidFieldsMessage,
  trimValues,
  validate,
  type ArtisanFormValues,
  type Errors,
  type Field,
} from '../lib/artisan-profile-form'

const inputClass =
  'min-h-11 w-full rounded-input border border-rule-2 bg-cotton px-3 text-ink hover:border-slate focus-visible:border-accent-2'

const focusFirstInvalid = (fields: Errors) => {
  const first = fieldOrder.find((field) => fields[field])
  if (first) document.getElementById(first)?.focus()
}

interface Props {
  initialValues?: ArtisanFormValues
  submitLabel: string
  pendingLabel: string
  // Gets the trimmed values once they pass the checks. Resolves with the error to show, or with
  // null when the submission is dealt with (saved, or the caller reads the profile again).
  onSubmit: (values: ArtisanFormValues) => Promise<ApiError | null>
  // Adds a cancel button
  onCancel?: () => void
  // Id of the heading that names the form
  labelledBy?: string
  // Moves the focus to the first field when the form appears
  focusOnMount?: boolean
}

export function ArtisanProfileForm({
  initialValues = emptyArtisanForm,
  submitLabel,
  pendingLabel,
  onSubmit,
  onCancel,
  labelledBy,
  focusOnMount = false,
}: Props) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  // State updates are asynchronous: a ref stops a second submit sent before the re-render
  const submitting = useRef(false)

  useEffect(() => {
    if (focusOnMount) document.getElementById(fieldOrder[0])?.focus()
  }, [focusOnMount])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (submitting.current) return
    const trimmed = trimValues(values)
    const nextErrors = validate(trimmed)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setError(invalidFieldsMessage)
      focusFirstInvalid(nextErrors)
      return
    }

    submitting.current = true
    setLoading(true)
    setError('')
    const failure = await onSubmit(trimmed)
    submitting.current = false
    setLoading(false)
    if (!failure) return
    const { fields, message } = apiErrors(failure)
    setErrors(fields)
    setError(message)
    focusFirstInvalid(fields)
  }

  const textField = (
    id: Field,
    label: string,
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
        value={values[id]}
        onChange={(e) => setValues((current) => ({ ...current, [id]: e.target.value }))}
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
    <>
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

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-labelledby={labelledBy}
        className="flex flex-col gap-4"
      >
        {textField('companyName', "Nom de l'entreprise", { autoComplete: 'organization' })}
        {textField('siret', 'SIRET', { inputMode: 'numeric', hint: '14 chiffres.' })}
        {textField('phone', 'Téléphone', { autoComplete: 'tel', inputMode: 'tel' })}
        {textField('address', 'Adresse', { autoComplete: 'street-address' })}
        {textField('postalCode', 'Code postal', { autoComplete: 'postal-code' })}
        {textField('city', 'Ville', { autoComplete: 'address-level2' })}

        <div>
          <label htmlFor="description" className="mb-1 block text-sm font-medium text-ink-2">
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            maxLength={2000}
            value={values.description}
            onChange={(e) => setValues((current) => ({ ...current, description: e.target.value }))}
            className={`${inputClass} py-2`}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="min-h-11 w-full rounded-input bg-accent-2 py-2 font-display font-semibold text-cotton transition-colors hover:bg-accent hover:text-ink disabled:opacity-50 disabled:hover:bg-accent-2 disabled:hover:text-cotton"
        >
          {loading ? pendingLabel : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-11 w-full rounded-input border border-rule-2 py-2 font-display font-semibold text-ink-2 hover:border-slate disabled:opacity-50 disabled:hover:border-rule-2"
          >
            Annuler
          </button>
        )}
      </form>
    </>
  )
}
