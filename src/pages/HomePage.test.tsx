import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type User } from '../context/AuthContext'
import { API_BASE_URL } from '../lib/auth-client'
import { HomePage } from './HomePage'

function setup(user: User | null = null, logout = vi.fn(async () => {})) {
  render(
    <AuthContext.Provider value={{ user, isPending: false, logout }}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/register" element={<p>Register</p>} />
          <Route path="/login" element={<p>Login</p>} />
          <Route path="/account" element={<p>Account</p>} />
          <Route path="/dashboard" element={<p>Dashboard</p>} />
          <Route path="/admin" element={<p>Admin</p>} />
          <Route path="/profil-artisan" element={<p>Artisan profile</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  return { logout }
}

describe('HomePage', () => {
  it('renders the hero heading and logged-out actions', () => {
    setup()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Le bon artisan, près de chez vous' }),
    ).toBeInTheDocument()

    const navigation = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(navigation).getByRole('link', { name: 'Connexion' })).toHaveAttribute(
      'href',
      '/login',
    )
    expect(within(navigation).getByRole('link', { name: 'Créer un compte' })).toHaveAttribute(
      'href',
      '/register',
    )
    expect(
      within(navigation).queryByRole('button', { name: 'Déconnexion' }),
    ).not.toBeInTheDocument()
  })

  it('shows profile, dashboard and logout actions instead of account creation when signed in', async () => {
    const user = userEvent.setup()
    const { logout } = setup({
      id: '1',
      name: 'Test User',
      email: 'test@example.com',
      image: '/api/profile/avatar/test-photo.webp',
      role: 'admin',
    })
    const navigation = screen.getByRole('navigation', { name: 'Navigation principale' })

    expect(screen.getByRole('img', { name: 'Photo de profil de Test User' })).toHaveAttribute(
      'src',
      new URL('/api/profile/avatar/test-photo.webp', API_BASE_URL).toString(),
    )
    expect(within(navigation).getByRole('link', { name: 'Mon profil' })).toHaveAttribute(
      'href',
      '/account',
    )
    expect(within(navigation).getByRole('link', { name: 'Espace admin' })).toHaveAttribute(
      'href',
      '/admin',
    )
    expect(within(navigation).getByRole('link', { name: 'Mon espace' })).toHaveAttribute(
      'href',
      '/dashboard',
    )
    expect(within(navigation).getByRole('button', { name: 'Déconnexion' })).toBeInTheDocument()
    expect(
      within(navigation).queryByRole('link', { name: 'Créer un compte' }),
    ).not.toBeInTheDocument()
    expect(within(navigation).queryByRole('link', { name: 'Connexion' })).not.toBeInTheDocument()

    await user.click(within(navigation).getByRole('button', { name: 'Déconnexion' }))
    expect(logout).toHaveBeenCalledOnce()
    expect(screen.getByText('Login')).toBeInTheDocument()
  })

  it('asks for both fields before searching', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
    expect(screen.getByText(/Indiquez un service et une ville/)).toBeInTheDocument()
  })

  it('switches the booking step panel', async () => {
    setup()
    expect(screen.getByText('Votre demande')).toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Réserver'))
    expect(screen.getByText('Choisissez un créneau')).toBeInTheDocument()
  })

  it('rejects an empty email then goes to register', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }))
    expect(screen.getByText(/adresse email valide/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.fr')
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }))
    expect(screen.getByText('Register')).toBeInTheDocument()
  })
})
