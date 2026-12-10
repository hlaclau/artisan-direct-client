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
