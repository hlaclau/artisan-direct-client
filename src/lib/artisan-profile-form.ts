import type { ApiError } from './api'

// Shared by the forms that create and correct an artisan profile

export interface ArtisanFormValues {
  companyName: string
  siret: string
  phone: string
  description: string
  address: string
  postalCode: string
  city: string
}

export const emptyArtisanForm: ArtisanFormValues = {
  companyName: '',
  siret: '',
  phone: '',
  description: '',
  address: '',
  postalCode: '',
  city: '',
}

export type Field = Exclude<keyof ArtisanFormValues, 'description'>
export type Errors = Partial<Record<Field, string>>

// The API asks for a departure address: the company address fills it in when the profile is
// created, and the form never shows it afterwards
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

export const fieldOrder: Field[] = [
  'companyName',
  'siret',
  'phone',
  'address',
  'postalCode',
  'city',
]

export const invalidFieldsMessage = 'Certains champs ne sont pas valides, corrigez-les ci-dessous.'

const genericError = 'Une erreur est survenue.'
export const sessionExpiredMessage = 'Votre session a expiré. Veuillez vous reconnecter.'
export const artisanOnlyMessage = 'Seuls les comptes artisan ont un profil artisan.'

export const isSiretConflict = (error: ApiError) =>
  error.status === 409 && !!error.message?.includes('SIRET')

// The profile changed elsewhere (created in another tab, or not finalized): the page has to read
// it again instead of showing the form
export const isProfileConflict = (error: ApiError) =>
  error.status === 409 && !isSiretConflict(error)

// Only problems the user can fix are detailed: anything technical stays out of sight
export function apiErrors(error: ApiError): { fields: Errors; message: string } {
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
      message: Object.keys(fields).length ? invalidFieldsMessage : genericError,
    }
  }
  if (isSiretConflict(error)) {
    fields.siret = 'Ce SIRET est déjà utilisé par un autre profil.'
    return { fields, message: invalidFieldsMessage }
  }
  if (error.status === 401) return { fields, message: sessionExpiredMessage }
  if (error.status === 403) return { fields, message: artisanOnlyMessage }
  return { fields, message: genericError }
}

export function validate(values: ArtisanFormValues): Errors {
  const errors: Errors = {}
  if (!values.companyName) errors.companyName = "Veuillez saisir le nom de l'entreprise."
  else if (values.companyName.length > 200) errors.companyName = '200 caractères maximum.'
  if (!/^\d{14}$/.test(values.siret)) errors.siret = 'Le SIRET doit contenir 14 chiffres.'
  if (values.phone.length < 6) errors.phone = 'Veuillez saisir un numéro de téléphone.'
  else if (values.phone.length > 20) errors.phone = '20 caractères maximum.'
  if (!values.address) errors.address = "Veuillez saisir l'adresse."
  else if (values.address.length > 300) errors.address = '300 caractères maximum.'
  if (!values.postalCode) errors.postalCode = 'Veuillez saisir le code postal.'
  else if (values.postalCode.length > 10) errors.postalCode = '10 caractères maximum.'
  if (!values.city) errors.city = 'Veuillez saisir la ville.'
  else if (values.city.length > 100) errors.city = '100 caractères maximum.'
  return errors
}

export const trimValues = (values: ArtisanFormValues): ArtisanFormValues => ({
  companyName: values.companyName.trim(),
  siret: values.siret.trim(),
  phone: values.phone.trim(),
  description: values.description.trim(),
  address: values.address.trim(),
  postalCode: values.postalCode.trim(),
  city: values.city.trim(),
})
