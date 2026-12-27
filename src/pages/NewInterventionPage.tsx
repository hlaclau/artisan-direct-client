import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { createIntervention, listTrades, type Trade, type Urgency } from '../lib/api'

const inputClass =
  'min-h-11 w-full rounded-input border border-rule-2 bg-cotton px-3 text-ink hover:border-slate focus-visible:border-accent-2'

const urgencies: { value: Urgency; label: string }[] = [
  { value: 'low', label: 'Pas urgent' },
  { value: 'normal', label: 'Normal' },
  { value: 'urgent', label: 'Urgent' },
]

export function NewInterventionPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [trades, setTrades] = useState<Trade[]>([])
  const [tradeId, setTradeId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [urgency, setUrgency] = useState<Urgency>('normal')
  const [street, setStreet] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [city, setCity] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    void listTrades().then((result) => {
      if (result.error) setError('Impossible de charger les métiers.')
      else setTrades(result.data.data)
    })
  }, [])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (loading) return
    if (!tradeId) return setError('Veuillez choisir un métier.')
    if (title.trim().length < 3) return setError('Le titre doit faire au moins 3 caractères.')
    if (description.trim().length < 10) {
      return setError('La description doit faire au moins 10 caractères.')
    }
    if (!street.trim() || !city.trim()) return setError("Veuillez saisir l'adresse complète.")
    if (!/^\d{5}$/.test(postalCode.trim())) return setError('Le code postal doit faire 5 chiffres.')

    setLoading(true)
    setError('')
    const result = await createIntervention({
      tradeId,
      title: title.trim(),
      description: description.trim(),
      urgency,
      address: { street: street.trim(), postalCode: postalCode.trim(), city: city.trim() },
    })
    setLoading(false)
    if (result.error) {
      setError(
        result.error.status === 403
          ? 'Seuls les comptes client peuvent créer une demande.'
          : 'Une erreur est survenue.',
      )
      return
    }
    // Keep the artisan chosen from their profile so the next step preselects them
    const artisan = searchParams.get('artisan')
    navigate(
      `/demandes/${result.data.id}/envoyer${artisan ? `?artisan=${encodeURIComponent(artisan)}` : ''}`,
    )
  }

  return (
    <div className="flex justify-center bg-paper p-4">
      <div className="w-full max-w-lg rounded-card border border-rule bg-cotton p-6 shadow-soft">
        <h1 className="mb-6 font-display text-2xl font-semibold text-ink">Nouvelle demande</h1>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <div>
            <label htmlFor="trade" className="mb-1 block text-sm font-medium text-ink-2">
              Métier
            </label>
            <select
              id="trade"
              value={tradeId}
              onChange={(e) => setTradeId(e.target.value)}
              className={inputClass}
            >
              <option value="">Choisir un métier</option>
              {trades.map((trade) => (
                <option key={trade.id} value={trade.id}>
                  {trade.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="title" className="mb-1 block text-sm font-medium text-ink-2">
              Titre
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
              maxLength={120}
            />
          </div>

          <div>
            <label htmlFor="description" className="mb-1 block text-sm font-medium text-ink-2">
              Description du problème
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${inputClass} py-2`}
              rows={4}
              maxLength={2000}
            />
          </div>

          <div>
            <label htmlFor="urgency" className="mb-1 block text-sm font-medium text-ink-2">
              Urgence
            </label>
            <select
              id="urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as Urgency)}
              className={inputClass}
            >
              {urgencies.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="street" className="mb-1 block text-sm font-medium text-ink-2">
              Adresse de l'intervention
            </label>
            <input
              id="street"
              type="text"
              autoComplete="street-address"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="postalCode" className="mb-1 block text-sm font-medium text-ink-2">
                Code postal
              </label>
              <input
                id="postalCode"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="city" className="mb-1 block text-sm font-medium text-ink-2">
                Ville
              </label>
              <input
                id="city"
                type="text"
                autoComplete="address-level2"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="min-h-11 rounded-input bg-accent-2 px-4 font-display font-semibold text-cotton hover:bg-accent hover:text-ink disabled:opacity-60"
          >
            {loading ? 'Création...' : 'Continuer'}
          </button>
        </form>
      </div>
    </div>
  )
}
