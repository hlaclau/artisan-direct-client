const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export interface ArtisanProfileInput {
  companyName: string
  siret: string
  phone: string
  description?: string
  address: string
  postalCode: string
  city: string
  departureAddress: string
  departurePostalCode: string
  departureCity: string
}

export interface ArtisanProfile extends ArtisanProfileInput {
  id: string
  validationStatus: string
}

export interface FieldIssue {
  field: string
  message: string
}

export interface ApiError {
  status: number
  message?: string
  issues: FieldIssue[]
}

export type ApiResult<T> = { data: T; error: null } | { data: null; error: ApiError }

// The API reports validation errors as a ZodError whose message is a JSON list of issues
function parseIssues(body: unknown): FieldIssue[] {
  try {
    const message = (body as { error?: { message?: string } }).error?.message
    const issues = JSON.parse(message ?? '[]') as { path?: unknown[]; message?: string }[]
    return issues.map((issue) => ({
      field: String(issue.path?.[0] ?? ''),
      message: issue.message ?? '',
    }))
  } catch {
    return []
  }
}

async function toError(res: Response): Promise<ApiError> {
  const body: unknown = await res.json().catch(() => null)
  return {
    status: res.status,
    message: (body as { message?: string } | null)?.message,
    issues: res.status === 400 ? parseIssues(body) : [],
  }
}

export async function createArtisanProfile(
  input: ArtisanProfileInput,
): Promise<ApiResult<ArtisanProfile>> {
  try {
    const res = await fetch(`${baseURL}/api/artisans`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!res.ok) return { data: null, error: await toError(res) }
    return { data: (await res.json()) as ArtisanProfile, error: null }
  } catch {
    return { data: null, error: { status: 0, issues: [] } }
  }
}

export type ValidationStatus = 'pending' | 'approved' | 'rejected'

// The profile of the signed-in artisan, with the outcome of the admin review.
// `validationStatus` stays a plain string, as in the API (known values: ValidationStatus).
export interface OwnArtisanProfile extends ArtisanProfile {
  validationReason: string | null
}

// Answers 404 while the artisan has not filled in a complete profile yet
export const getMyArtisanProfile = () => request<OwnArtisanProfile>('/api/artisans/me')

// The profile exactly as the API stores and returns it (GET, PUT and resubmit routes)
export interface OwnArtisanProfileDetails {
  id: string
  companyName: string
  siret: string
  phone: string
  description: string | null
  address: string
  postalCode: string
  city: string
  country: string
  departureAddress: string
  departurePostalCode: string
  departureCity: string
  departureLatitude: number | null
  departureLongitude: number | null
  serviceRadiusKm: number
  validationStatus: string
  validationReason: string | null
}

// Same call as getMyArtisanProfile, typed with every stored field: an update has to send them all
export const getMyArtisanProfileDetails = () =>
  request<OwnArtisanProfileDetails>('/api/artisans/me')

// The body of PUT /api/artisans/me. The route replaces the whole profile: an optional field that
// is left out or null is reset (description, country, coordinates, service radius).
export interface ArtisanProfileReplacement {
  companyName: string
  siret: string
  phone: string
  description: string | null
  address: string
  postalCode: string
  city: string
  country: string
  departureAddress: string
  departurePostalCode: string
  departureCity: string
  departureLatitude: number | null
  departureLongitude: number | null
  serviceRadiusKm: number
}

// Never changes the validation status. 400: invalid body, 404: no profile,
// 409: the profile is not finalized or the SIRET is already used
export const replaceMyArtisanProfile = (input: ArtisanProfileReplacement) =>
  request<OwnArtisanProfileDetails>('/api/artisans/me', {
    method: 'PUT',
    body: JSON.stringify(input),
  })

// Asks for a new review of a rejected profile: the API answers the profile, pending again
// and without a reason. 404: no complete profile, 409: the profile is already pending or approved
export const resubmitMyArtisanProfile = () =>
  request<OwnArtisanProfileDetails>('/api/artisans/me/resubmit', { method: 'POST' })

export interface PendingArtisan {
  id: string
  companyName: string | null
  siret: string | null
  phone: string | null
  address: string | null
  postalCode: string | null
  city: string | null
  description: string | null
  createdAt: string
}

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${baseURL}${path}`, {
      credentials: 'include',
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
    })
    if (!res.ok) return { data: null, error: await toError(res) }
    return { data: (res.status === 204 ? null : await res.json()) as T, error: null }
  } catch {
    return { data: null, error: { status: 0, issues: [] } }
  }
}

export interface Trade {
  id: string
  slug: string
  name: string
}

export type InterventionStatus =
  | 'draft'
  | 'submitted'
  | 'quoted'
  | 'accepted'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'paid'
  | 'cancelled'

export type Urgency = 'low' | 'normal' | 'urgent'

export interface Address {
  street: string
  postalCode: string
  city: string
}

export interface Intervention {
  id: string
  tradeId: string
  title: string
  description: string
  urgency: Urgency
  address: Address
  status: InterventionStatus
  createdAt: string
  updatedAt: string
}

export interface InterventionInput {
  tradeId: string
  title: string
  description: string
  urgency: Urgency
  address: Address
}

export interface ArtisanOption {
  id: string
  companyName: string
  city: string
  description: string | null
}

export const listTrades = () => request<{ data: Trade[] }>('/api/trades')

export const listInterventions = () =>
  request<{ data: Intervention[]; meta: { total: number } }>('/api/interventions?pageSize=100')

export const createIntervention = (input: InterventionInput) =>
  request<Intervention>('/api/interventions', { method: 'POST', body: JSON.stringify(input) })

export const deleteIntervention = (id: string) =>
  request<null>(`/api/interventions/${id}`, { method: 'DELETE' })

export const listEligibleArtisans = () =>
  request<{ data: ArtisanOption[] }>('/api/interventions/artisans')

export const submitIntervention = (id: string, artisanIds: string[]) =>
  request<{ data: unknown[] }>(`/api/interventions/${id}/submissions`, {
    method: 'POST',
    body: JSON.stringify({ artisanIds }),
  })

export const listPendingArtisans = () =>
  request<PendingArtisan[]>('/api/admin/artisans?status=pending')

export const approveArtisan = (id: string) =>
  request<PendingArtisan>(`/api/admin/artisans/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
  })

export const rejectArtisan = (id: string, reason: string) =>
  request<PendingArtisan>(`/api/admin/artisans/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })

export type ArtisanSort = 'relevance' | 'distance' | 'rating' | 'price'

export interface ArtisanTrade {
  slug: string
  name: string
}

export interface ArtisanSummary {
  id: string
  displayName: string
  description: string | null
  city: string | null
  trades: ArtisanTrade[]
  rates: { hourlyRate: number | null; travelFee: number | null }
  ratingAverage: number | null
  reviewCount: number
  distanceKm: number | null
}

export interface PublicArtisan extends ArtisanSummary {
  serviceArea: {
    address: string
    latitude: number
    longitude: number
    radiusKm: number
  } | null
  photos: { id: string; url: string; createdAt: string }[]
}

export interface ArtisanSearchParams {
  trade?: string
  q?: string
  lat?: number
  lng?: number
  maxHourlyRate?: number
  // Needs lat and lng: the API answers 400 without them
  maxDistanceKm?: number
  sort?: ArtisanSort
  page?: number
  pageSize?: number
}

export interface ArtisanSearchResult {
  data: ArtisanSummary[]
  meta: { page: number; pageSize: number; total: number }
}

export const searchArtisans = (params: ArtisanSearchParams) => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value))
  }
  const qs = query.toString()
  return request<ArtisanSearchResult>(`/api/artisans${qs ? `?${qs}` : ''}`)
}

export const getArtisan = (id: string) =>
  request<PublicArtisan>(`/api/artisans/${encodeURIComponent(id)}`)

export interface GeoPoint {
  lat: number
  lng: number
  label: string
}

// Turns a free-form address or city into coordinates with the public French address API
export async function geocodeAddress(address: string): Promise<GeoPoint | null> {
  try {
    const url = `https://api-adresse.data.gouv.fr/search/?limit=1&q=${encodeURIComponent(address)}`
    const res = await fetch(url)
    if (!res.ok) return null
    const body = (await res.json()) as {
      features?: { geometry: { coordinates: [number, number] }; properties: { label: string } }[]
    }
    const feature = body.features?.[0]
    if (!feature) return null
    const [lng, lat] = feature.geometry.coordinates
    return { lat, lng, label: feature.properties.label }
  } catch {
    return null
  }
}
