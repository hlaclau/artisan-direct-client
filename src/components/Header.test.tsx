import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '../context/AuthContext'
import { Header } from './Header'

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))

vi.mock('../context/useAuth', () => ({ useAuth }))
vi.mock('../lib/auth-client', () => ({ API_BASE_URL: 'http://localhost:3000' }))

function setup(user: User | null) {
  useAuth.mockReturnValue({ user, logout: vi.fn() })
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

  it('shows the signed-in user full name and account link', () => {
    setup({ id: '1', name: 'Test User', email: 'test@example.com', role: 'user' })

    expect(screen.getByText('Test User')).toBeInTheDocument()
    expect(screen.queryByText('test@example.com')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mon compte' })).toHaveAttribute('href', '/account')
  })

  it('shows the profile photo to the left of the user name', () => {
    setup({
      id: '1',
      name: 'Test User',
      email: 'test@example.com',
      image: '/api/profile/avatar/test-photo.webp',
    })

    expect(screen.getByRole('img', { name: 'Photo de profil de Test User' })).toHaveAttribute(
      'src',
      'http://localhost:3000/api/profile/avatar/test-photo.webp',
    )
    expect(screen.getByText('Test User')).toBeInTheDocument()
  })

  it('falls back to the email when the user has no name', () => {
    setup({ id: '1', name: '  ', email: 'test@example.com' })

    expect(screen.getByText('test@example.com')).toBeInTheDocument()
  })

  it('shows the admin link to admins only', () => {
    setup({ id: '1', name: 'Admin', email: 'admin@example.com', role: 'admin' })
    expect(screen.getByRole('link', { name: 'Espace admin' })).toHaveAttribute('href', '/admin')
  })

  it('hides the admin link from regular users', () => {
    setup({ id: '2', name: 'User', email: 'user@example.com', role: 'user' })
    expect(screen.queryByRole('link', { name: 'Espace admin' })).not.toBeInTheDocument()
  })

  it('hides the admin link when logged out', () => {
    setup(null)
    expect(screen.queryByRole('link', { name: 'Espace admin' })).not.toBeInTheDocument()
  })
})
