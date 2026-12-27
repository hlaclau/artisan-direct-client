import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  approveArtisan,
  createArtisanProfile,
  createIntervention,
  deleteIntervention,
  geocodeAddress,
  getArtisan,
  listEligibleArtisans,
  listInterventions,
  listPendingArtisans,
  listTrades,
  rejectArtisan,
  searchArtisans,
  submitIntervention,
} from './api'

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }))

afterEach(() => fetchMock.mockReset())

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  return { url, init }
}

describe('api', () => {
  it.each([
    ['listTrades', () => listTrades(), '/api/trades', undefined],
    ['listInterventions', () => listInterventions(), '/api/interventions?pageSize=100', undefined],
    [
      'listEligibleArtisans',
      () => listEligibleArtisans(),
      '/api/interventions/artisans',
      undefined,
    ],
    [
      'listPendingArtisans',
      () => listPendingArtisans(),
      '/api/admin/artisans?status=pending',
      undefined,
    ],
    ['deleteIntervention', () => deleteIntervention('i 1'), '/api/interventions/i 1', 'DELETE'],
    ['approveArtisan', () => approveArtisan('a/1'), '/api/admin/artisans/a%2F1/approve', 'POST'],
  ])('%s calls the right endpoint', async (_name, run, path, method) => {
    fetchMock.mockReturnValue(json({ ok: true }))
    const result = await run()
    const { url, init } = lastCall()
    expect(url.endsWith(path)).toBe(true)
    expect(init.method).toBe(method)
    expect(init.credentials).toBe('include')
    expect(result.error).toBeNull()
  })

  it('sends the body of createIntervention as JSON', async () => {
    fetchMock.mockReturnValue(json({ id: '1' }))
    const input = {
      tradeId: 't',
      title: 'x',
      description: 'y',
      urgency: 'normal' as const,
      address: { street: 's', postalCode: '75002', city: 'Paris' },
    }
    await createIntervention(input)
    const { init } = lastCall()
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify(input))
  })

  it('sends the artisan ids when submitting', async () => {
    fetchMock.mockReturnValue(json({ data: [] }))
    await submitIntervention('i1', ['a1', 'a2'])
    const { url, init } = lastCall()
    expect(url.endsWith('/api/interventions/i1/submissions')).toBe(true)
    expect(init.body).toBe(JSON.stringify({ artisanIds: ['a1', 'a2'] }))
  })

  it('sends the reason when rejecting an artisan', async () => {
    fetchMock.mockReturnValue(json({ id: 'a1' }))
    await rejectArtisan('a1', 'Documents manquants')
    const { url, init } = lastCall()
    expect(url.endsWith('/api/admin/artisans/a1/reject')).toBe(true)
    expect(init.body).toBe(JSON.stringify({ reason: 'Documents manquants' }))
  })

  it('returns null data on a 204 response', async () => {
    fetchMock.mockReturnValue(Promise.resolve(new Response(null, { status: 204 })))
    const result = await deleteIntervention('i1')
    expect(result).toEqual({ data: null, error: null })
  })

  it('maps validation errors on a 400', async () => {
    const message = JSON.stringify([{ path: ['title'], message: 'Required' }])
    fetchMock.mockReturnValue(json({ error: { message } }, 400))
    const result = await listTrades()
    expect(result.error).toEqual({
      status: 400,
      message: undefined,
      issues: [{ field: 'title', message: 'Required' }],
    })
  })

  it('returns the API message and no issues on other errors', async () => {
    fetchMock.mockReturnValue(json({ message: 'Forbidden' }, 403))
    const result = await listInterventions()
    expect(result.error).toEqual({ status: 403, message: 'Forbidden', issues: [] })
  })

  it('returns a status 0 error when the network fails', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    expect((await listTrades()).error).toEqual({ status: 0, issues: [] })
  })

  describe('artisan search', () => {
    it('builds the query string and skips empty values', async () => {
      fetchMock.mockReturnValue(json({ data: [], meta: { page: 1, pageSize: 20, total: 0 } }))
      await searchArtisans({ trade: 'plomberie', q: '', lat: 45.7, lng: 4.8, sort: 'distance' })
      const { url } = lastCall()
      expect(url.endsWith('/api/artisans?trade=plomberie&lat=45.7&lng=4.8&sort=distance')).toBe(
        true,
      )
    })

    it('calls the bare endpoint without params', async () => {
      fetchMock.mockReturnValue(json({ data: [], meta: { page: 1, pageSize: 20, total: 0 } }))
      await searchArtisans({})
      expect(lastCall().url.endsWith('/api/artisans')).toBe(true)
    })

    it('fetches one artisan by encoded id', async () => {
      fetchMock.mockReturnValue(json({ id: 'a/1' }))
      const result = await getArtisan('a/1')
      expect(lastCall().url.endsWith('/api/artisans/a%2F1')).toBe(true)
      expect(result.data?.id).toBe('a/1')
    })

    it('returns a 404 error for an unknown artisan', async () => {
      fetchMock.mockReturnValue(json({ message: 'Artisan not found' }, 404))
      expect((await getArtisan('x')).error?.status).toBe(404)
    })
  })

  describe('geocodeAddress', () => {
    it('returns the coordinates of the first match', async () => {
      fetchMock.mockReturnValue(
        json({
          features: [{ geometry: { coordinates: [4.83, 45.76] }, properties: { label: 'Lyon' } }],
        }),
      )
      expect(await geocodeAddress('Lyon 3')).toEqual({ lat: 45.76, lng: 4.83, label: 'Lyon' })
      expect(lastCall().url).toContain('q=Lyon%203')
    })

    it('returns null when nothing matches, on HTTP error and on network failure', async () => {
      fetchMock.mockReturnValueOnce(json({ features: [] }))
      expect(await geocodeAddress('zzz')).toBeNull()
      fetchMock.mockReturnValueOnce(json({}, 500))
      expect(await geocodeAddress('zzz')).toBeNull()
      fetchMock.mockRejectedValueOnce(new Error('offline'))
      expect(await geocodeAddress('zzz')).toBeNull()
    })
  })

  describe('createArtisanProfile', () => {
    const input = {
      companyName: 'A',
      siret: '12345678901234',
      phone: '0102030405',
      address: 'a',
      postalCode: '75002',
      city: 'Paris',
      departureAddress: 'a',
      departurePostalCode: '75002',
      departureCity: 'Paris',
    }

    it('returns the created profile', async () => {
      fetchMock.mockReturnValue(json({ id: 'p1', validationStatus: 'pending', ...input }))
      const result = await createArtisanProfile(input)
      expect(result.data?.id).toBe('p1')
    })

    it('returns an error when the API refuses', async () => {
      fetchMock.mockReturnValue(json({ message: 'nope' }, 409))
      expect((await createArtisanProfile(input)).error?.status).toBe(409)
    })

    it('returns a status 0 error when the network fails', async () => {
      fetchMock.mockRejectedValue(new Error('offline'))
      expect((await createArtisanProfile(input)).error?.status).toBe(0)
    })
  })
})
