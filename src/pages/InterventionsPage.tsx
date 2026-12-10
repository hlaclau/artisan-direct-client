import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import {
  deleteIntervention,
  listInterventions,
  type Intervention,
  type InterventionStatus,
  type Urgency,
} from '../lib/api'

const statusLabels: Record<InterventionStatus, string> = {
  draft: 'Brouillon',
  submitted: 'Envoyée',
  quoted: 'Devis reçu',
  accepted: 'Acceptée',
  scheduled: 'Planifiée',
  in_progress: 'En cours',
  completed: 'Terminée',
  paid: 'Payée',
  cancelled: 'Annulée',
}

const urgencyLabels: Record<Urgency, string> = {
  low: 'Pas urgent',
  normal: 'Normal',
  urgent: 'Urgent',
}

export function InterventionsPage() {
  const { user } = useAuth()
  const isCustomer = user?.role === 'customer'
  const [items, setItems] = useState<Intervention[] | null>(null)
  const [error, setError] = useState('')

  const [reload, setReload] = useState(0)

  useEffect(() => {
    void listInterventions().then((result) => {
      if (result.error) {
        setError('Impossible de charger les demandes.')
        return
      }
      setError('')
      setItems(result.data.data)
    })
  }, [reload])

  const remove = async (id: string) => {
    const result = await deleteIntervention(id)
    if (result.error) {
      setError('Impossible de supprimer ce brouillon.')
      return
    }
    setReload((n) => n + 1)
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {isCustomer ? 'Mes demandes' : 'Demandes reçues'}
        </h1>
        {isCustomer && (
          <Link
            to="/demandes/nouvelle"
            className="rounded-input bg-accent-2 px-4 py-2 font-display font-semibold text-cotton hover:bg-accent hover:text-ink"
          >
            Nouvelle demande
          </Link>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
        >
          {error}
        </div>
      )}

      {items === null && !error && <p className="text-muted">Chargement...</p>}

      {items?.length === 0 && (
        <p className="rounded-card border border-rule bg-cotton p-6 text-center text-muted">
          {isCustomer
            ? "Vous n'avez pas encore de demande d'intervention."
            : "Aucune demande ne vous a été envoyée pour l'instant."}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {items?.map((item) => (
          <li key={item.id} className="rounded-card border border-rule bg-cotton p-4 shadow-soft">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-ink">{item.title}</h2>
              <span className="shrink-0 rounded-full bg-accent-pale px-3 py-1 text-xs font-medium text-accent-2">
                {statusLabels[item.status]}
              </span>
            </div>
            <p className="mt-1 text-sm text-ink-2">{item.description}</p>
            <p className="mt-2 text-sm text-muted">
              {item.address.street}, {item.address.postalCode} {item.address.city} ·{' '}
              {urgencyLabels[item.urgency]}
            </p>
            {isCustomer && item.status === 'draft' && (
              <div className="mt-3 flex gap-4 text-sm">
                <Link
                  to={`/demandes/${item.id}/envoyer`}
                  className="font-medium text-accent-2 underline hover:text-accent"
                >
                  Choisir les artisans et envoyer
                </Link>
                <button
                  type="button"
                  onClick={() => void remove(item.id)}
                  className="text-red-600 underline"
                >
                  Supprimer
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
