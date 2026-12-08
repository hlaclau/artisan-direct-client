import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { HomePage } from './HomePage'

function setup() {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/register" element={<p>Register</p>} />
      </Routes>
    </MemoryRouter>,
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
