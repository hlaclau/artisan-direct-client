import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Header } from './Header'

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))

vi.mock('../context/useAuth', () => ({ useAuth }))
vi.mock('../lib/auth-client', () => ({ API_BASE_URL: 'http://localhost:3000' }))

function setup() {
  render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>,
  )
}

describe('Header', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('shows the signed-in user full name instead of their email', () => {
    useAuth.mockReturnValue({
      user: { name: 'Test User', email: 'test@example.com' },
      logout: vi.fn(),
    })

    setup()

    expect(screen.getByText('Test User')).toBeInTheDocument()
    expect(screen.queryByText('test@example.com')).not.toBeInTheDocument()
  })

  it('shows the profile photo to the left of the user name', () => {
    useAuth.mockReturnValue({
      user: {
        name: 'Test User',
        email: 'test@example.com',
        image: '/api/profile/avatar/test-photo.webp',
      },
      logout: vi.fn(),
    })

    setup()

    expect(screen.getByRole('img', { name: 'Photo de profil de Test User' })).toHaveAttribute(
      'src',
      'http://localhost:3000/api/profile/avatar/test-photo.webp',
    )
    expect(screen.getByText('Test User')).toBeInTheDocument()
  })

  it('falls back to the email when the user has no name', () => {
    useAuth.mockReturnValue({
      user: { name: '  ', email: 'test@example.com' },
      logout: vi.fn(),
    })

    setup()

    expect(screen.getByText('test@example.com')).toBeInTheDocument()
  })
})
