import type { ValidationStatus } from '../lib/api'

const statuses: Record<ValidationStatus, { label: string; message: string; badge: string }> = {
  pending: {
    label: 'En attente',
    message: 'Votre profil est en attente de validation par un administrateur.',
    badge: 'bg-accent-pale text-accent-2',
  },
  approved: {
    label: 'Validé',
    message: 'Votre profil a été validé par un administrateur.',
    badge: 'bg-verified-pale text-verified',
  },
  rejected: {
    label: 'Refusé',
    message: 'Votre profil a été refusé par un administrateur.',
    badge: 'bg-red-50 text-red-700',
  },
}

const unknownStatus = {
  label: 'Statut inconnu',
  message: "Le statut de validation de votre profil n'a pas pu être déterminé.",
  badge: 'bg-paper-3 text-ink-2',
}

interface Props {
  // The API sends a plain string: anything but the three known values gets a neutral display
  status: string
  reason: string | null
}

export function ArtisanValidationStatus({ status, reason }: Props) {
  const { label, message, badge } = Object.hasOwn(statuses, status)
    ? statuses[status as ValidationStatus]
    : unknownStatus
  return (
    <div role="status" className="rounded-lg border border-rule bg-paper p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-ink-2">Statut de validation</span>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${badge}`}>{label}</span>
      </div>
      <p className="mt-2 text-sm text-ink-2">{message}</p>
      {status === 'rejected' && (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm break-words text-red-700">
          <span className="font-medium">Motif du refus :</span>{' '}
          {reason?.trim() || "Aucun motif n'a été communiqué."}
        </p>
      )}
    </div>
  )
}
