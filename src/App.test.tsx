import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => null,
      }),
    )
  })

  it('affiche la landing page', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: /Le bon artisan/ })).toBeInTheDocument()
  })
})
