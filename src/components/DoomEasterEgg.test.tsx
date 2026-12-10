import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DoomEasterEgg } from './DoomEasterEgg'

describe('DoomEasterEgg', () => {
  it('opens the game when the top-right corner is pulled inward and closes with Escape', () => {
    render(<DoomEasterEgg />)
    const corner = screen.getByRole('button', { name: 'Ouvrir le jeu DOOM' })

    fireEvent.pointerDown(corner, { button: 0, clientX: 390, clientY: 10 })
    fireEvent.pointerMove(window, { clientX: 310, clientY: 90 })

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByTitle('DOOM')).toHaveAttribute(
      'src',
      'https://diekmann.github.io/wasm-fizzbuzz/doom/',
    )

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('can also open by click and close with the dialog button', () => {
    render(<DoomEasterEgg />)
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le jeu DOOM' }))

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
