import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getMyArtisanProfileDetails,
  replaceMyArtisanProfile,
  resubmitMyArtisanProfile,
  type ArtisanProfileReplacement,
} from './api'

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

afterEach(() => fetchMock.mockReset())

const replacement: ArtisanProfileReplacement = {
  companyName: 'Dupont SARL',
  siret: '12345678901234',
  phone: '0612345678',
  description: null,
  address: '12 rue de la République',
  postalCode: '69001',
  city: 'Lyon',
  country: 'Belgique',
  departureAddress: '8 chemin des Vignes',
  departurePostalCode: '69300',
  departureCity: 'Caluire-et-Cuire',
  departureLatitude: 45.7946,
  departureLongitude: 4.8463,
  serviceRadiusKm: 35,
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('getMyArtisanProfileDetails', () => {
  it('reads the stored profile of the signed-in artisan with the session cookie', async () => {
    const profile = {
      ...replacement,
      id: 'a1',
      validationStatus: 'rejected',
      validationReason: 'x',
    }
    fetchMock.mockResolvedValue(json(profile))

    const result = await getMyArtisanProfileDetails()

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/api\/artisans\/me$/)
    expect(init.method).toBeUndefined()
    expect(init.credentials).toBe('include')
    expect(result).toEqual({ data: profile, error: null })
  })
})

describe('replaceMyArtisanProfile', () => {
  it('puts every field of the profile as JSON with the session cookie', async () => {
    const stored = { ...replacement, id: 'a1', validationStatus: 'rejected', validationReason: 'x' }
    fetchMock.mockResolvedValue(json(stored))

    const result = await replaceMyArtisanProfile(replacement)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/api\/artisans\/me$/)
    expect(init.method).toBe('PUT')
    expect(init.credentials).toBe('include')
    expect(init.headers).toMatchObject({ 'content-type': 'application/json' })
    expect(JSON.parse(init.body as string)).toEqual(replacement)
    expect(result).toEqual({ data: stored, error: null })
  })

  it('keeps null values in the body: an omitted field would be reset by the API', async () => {
    fetchMock.mockResolvedValue(json({}))
    await replaceMyArtisanProfile({
      ...replacement,
      departureLatitude: null,
      departureLongitude: null,
    })
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string)
    expect(body).toMatchObject({
      description: null,
      departureLatitude: null,
      departureLongitude: null,
    })
  })

  it('lists the fields the API rejected', async () => {
    const error = {
      message: JSON.stringify([{ path: ['siret'], message: 'SIRET must be 14 digits' }]),
    }
    fetchMock.mockResolvedValue(json({ success: false, error }, 400))
    const result = await replaceMyArtisanProfile(replacement)
    expect(result.data).toBeNull()
    expect(result.error).toEqual({
      status: 400,
      message: undefined,
      issues: [{ field: 'siret', message: 'SIRET must be 14 digits' }],
    })
  })

  it.each([
    [404, 'Artisan profile not found'],
    [409, 'SIRET already used'],
  ])('reports a %i with the message of the API', async (status, message) => {
    fetchMock.mockResolvedValue(json({ message }, status))
    const result = await replaceMyArtisanProfile(replacement)
    expect(result.error).toEqual({ status, message, issues: [] })
  })

  it('reports a network failure as status 0', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    const result = await replaceMyArtisanProfile(replacement)
    expect(result.error?.status).toBe(0)
  })
})

describe('resubmitMyArtisanProfile', () => {
  it('posts without a body with the session cookie and returns the pending profile', async () => {
    const pending = {
      ...replacement,
      id: 'a1',
      validationStatus: 'pending',
      validationReason: null,
    }
    fetchMock.mockResolvedValue(json(pending))

    const result = await resubmitMyArtisanProfile()

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/api\/artisans\/me\/resubmit$/)
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('include')
    expect(init.body).toBeUndefined()
    expect(result).toEqual({ data: pending, error: null })
  })

  it.each([
    [404, 'Artisan profile not found'],
    [409, 'Artisan profile is not rejected'],
  ])('reports a %i with the message of the API', async (status, message) => {
    fetchMock.mockResolvedValue(json({ message }, status))
    const result = await resubmitMyArtisanProfile()
    expect(result.data).toBeNull()
    expect(result.error).toEqual({ status, message, issues: [] })
  })

  it.each([401, 403])('reports a %i', async (status) => {
    fetchMock.mockResolvedValue(json({ message: 'no' }, status))
    const result = await resubmitMyArtisanProfile()
    expect(result.error?.status).toBe(status)
  })

  it('reports a network failure as status 0', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    const result = await resubmitMyArtisanProfile()
    expect(result.error?.status).toBe(0)
  })
})
