import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { authApiBaseURL, useSession } from '../lib/auth-client'

type Role = 'client' | 'artisan'

export function ChooseRolePage() {
  const { user, isPending, logout } = useAuth()
  const navigate = useNavigate()
  const { refetch } = useSession()
  const [role, setRole] = useState<Role | ''>('')
  const [loading, setLoading] = useState(false)
  const [assigned, setAssigned] = useState(false)
  const [error, setError] = useState('')
  const busy = useRef(false)

  if (isPending) return <p>Chargement...</p>
  if (!user) return <Navigate to="/login" replace />
  if (user.role) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />

  const refresh = async (conflict = false) => {
    setLoading(true)
    try {
      await refetch()
      setError(
        conflict
          ? 'Un rôle a déjà été choisi. Actualisez votre session ou reconnectez-vous.'
          : 'Votre choix a été enregistré. Si la session ne se met pas à jour, réessayez ou reconnectez-vous.',
      )
    } catch {
      setError("Impossible d'actualiser votre session. Réessayez ou reconnectez-vous.")
    } finally {
      setLoading(false)
      busy.current = false
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy.current || assigned) return
    if (!role) {
      setError('Veuillez choisir Client ou Artisan.')
      return
    }
    busy.current = true
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${authApiBaseURL.replace(/\/+$/, '')}/api/me/role`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      })
      if (response.ok || response.status === 409) {
        setAssigned(true)
        await refresh(response.status === 409)
        return
      }
      if (response.status === 401) setError('Votre session a expiré. Veuillez vous reconnecter.')
      else if (response.status === 403)
        setError("Cette action n'est pas autorisée. Veuillez réessayer depuis le site.")
      else setError("Impossible d'enregistrer votre choix. Veuillez réessayer.")
    } catch {
      setError('Impossible de contacter le serveur. Vérifiez votre connexion et réessayez.')
    } finally {
      setLoading(false)
      busy.current = false
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-73px)] items-center justify-center bg-stone-50 p-4">
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-2xl font-bold text-stone-900">Vous êtes client ou artisan ?</h1>
        <p className="mb-4 text-stone-700">Ce choix est définitif et ne pourra pas être modifié.</p>
        {error && (
          <p role="alert" className="mb-4 text-red-600">
            {error}
          </p>
        )}
        <form onSubmit={submit} className="flex flex-col gap-4">
          <fieldset disabled={loading || assigned} className="flex gap-6">
            <legend className="mb-2 font-medium">Type de compte</legend>
            <label>
              <input
                type="radio"
                name="role"
                value="client"
                checked={role === 'client'}
                onChange={() => setRole('client')}
              />{' '}
              Client
            </label>
            <label>
              <input
                type="radio"
                name="role"
                value="artisan"
                checked={role === 'artisan'}
                onChange={() => setRole('artisan')}
              />{' '}
              Artisan
            </label>
          </fieldset>
          {!assigned && (
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-stone-900 py-2 font-medium text-white disabled:opacity-50"
            >
              {loading ? 'Enregistrement...' : 'Confirmer mon choix'}
            </button>
          )}
        </form>
        {assigned && (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              if (!busy.current) {
                busy.current = true
                void refresh()
              }
            }}
            className="mt-4 underline"
          >
            Actualiser la session
          </button>
        )}
        {error && (
          <p className="mt-4">
            <button
              type="button"
              className="underline"
              onClick={() => {
                void logout()
                  .then(() => navigate('/login', { replace: true }))
                  .catch(() => setError('Impossible de vous déconnecter. Réessayez.'))
              }}
            >
              Se reconnecter
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
