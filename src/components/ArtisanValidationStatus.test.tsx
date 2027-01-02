import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ArtisanValidationStatus } from './ArtisanValidationStatus'

describe('ArtisanValidationStatus', () => {
  it.each([
    ['pending', 'En attente', 'est en attente de validation'],
    ['approved', 'Validé', 'a été validé'],
    ['rejected', 'Refusé', 'a été refusé'],
  ] as const)('labels the %s status', (status, label, message) => {
    render(<ArtisanValidationStatus status={status} reason={null} />)
    expect(screen.getByText(label)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(message)
  })

  it('only shows the reason of a refusal', () => {
    const { rerender } = render(<ArtisanValidationStatus status="rejected" reason="Incomplet" />)
    expect(screen.getByRole('status')).toHaveTextContent('Motif du refus : Incomplet')

    rerender(<ArtisanValidationStatus status="approved" reason="Incomplet" />)
    expect(screen.queryByText(/Motif du refus/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Incomplet/)).not.toBeInTheDocument()
  })

  it('falls back to a neutral sentence when the reason is blank', () => {
    render(<ArtisanValidationStatus status="rejected" reason="   " />)
    expect(screen.getByRole('status')).toHaveTextContent(
      "Motif du refus : Aucun motif n'a été communiqué.",
    )
  })

  it.each(['suspended', '', 'toString'])(
    'shows a neutral badge for the unknown status %j',
    (status) => {
      render(<ArtisanValidationStatus status={status} reason="Incomplet" />)
      expect(screen.getByText('Statut inconnu')).toBeInTheDocument()
      expect(screen.getByRole('status')).toHaveTextContent("n'a pas pu être déterminé")
      expect(screen.queryByText(/Motif du refus/)).not.toBeInTheDocument()
    },
  )

  it('lets a long reason without spaces wrap inside the card', () => {
    render(<ArtisanValidationStatus status="rejected" reason={'a'.repeat(400)} />)
    expect(screen.getByText(/Motif du refus/).closest('p')).toHaveClass('break-words')
  })
})
