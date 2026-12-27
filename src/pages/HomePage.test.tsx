import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthContext, type User } from '../context/AuthContext'
import { HomePage } from './HomePage'

function SearchProbe() {
  const { pathname, search } = useLocation()
  return <p>{`Search ${pathname}${search}`}</p>
}

function setup(user: User | null = null) {
  render(
    <AuthContext.Provider value={{ user, isPending: false, logout: async () => {} }}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/register" element={<p>Register</p>} />
          <Route path="/artisans" element={<SearchProbe />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('HomePage', () => {
  it('renders the hero heading', () => {
    setup()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Le bon artisan, près de chez vous' }),
    ).toBeInTheDocument()
  })

  it('asks for both fields before searching', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
    expect(screen.getByText(/Indiquez un service et une ville/)).toBeInTheDocument()
  })

  it('opens the artisan search with the service and city', async () => {
    setup()
    await userEvent.type(screen.getByLabelText('Quel service ?'), 'fuite')
    await userEvent.type(screen.getByLabelText('Ville ou code postal'), 'Lyon')
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
    expect(screen.getByText('Search /artisans?q=fuite&address=Lyon')).toBeInTheDocument()
  })

  it('links the categories to the artisan search', () => {
    setup()
    expect(screen.getAllByRole('link', { name: 'Jardinage' })[0]).toHaveAttribute(
      'href',
      '/artisans?trade=Jardinage',
    )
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

  it('shows login and register links when logged out', () => {
    setup()
    expect(screen.getAllByRole('link', { name: 'Connexion' })[0]).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('button', { name: 'Déconnexion' })).not.toBeInTheDocument()
  })

  it('shows account actions when logged in', () => {
    setup({ id: '1', email: 'a@b.fr', name: 'A', role: 'user' })
    expect(screen.getAllByRole('link', { name: 'Mon espace' })[0]).toHaveAttribute(
      'href',
      '/dashboard',
    )
    expect(screen.getByRole('button', { name: 'Déconnexion' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Connexion' })).not.toBeInTheDocument()
  })
})
