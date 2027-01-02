import { afterEach, describe, expect, it, vi } from 'vitest'
import { getMyArtisanProfile } from './api'

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

afterEach(() => fetchMock.mockReset())

describe('getMyArtisanProfile', () => {
  it('reads the profile of the signed-in artisan with the session cookie', async () => {
    const profile = { id: 'a1', validationStatus: 'rejected', validationReason: 'Incomplet' }
    fetchMock.mockResolvedValue(new Response(JSON.stringify(profile), { status: 200 }))

    const result = await getMyArtisanProfile()

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/api\/artisans\/me$/)
    expect(init.method).toBeUndefined()
    expect(init.credentials).toBe('include')
    expect(result).toEqual({ data: profile, error: null })
  })

  it('reports a missing profile as a 404 error', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: 'Artisan profile not found' }), { status: 404 }),
    )
    const result = await getMyArtisanProfile()
    expect(result.data).toBeNull()
    expect(result.error?.status).toBe(404)
  })

  it('reports a network failure as status 0', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    const result = await getMyArtisanProfile()
    expect(result.error?.status).toBe(0)
  })
})
