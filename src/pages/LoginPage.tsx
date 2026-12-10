import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { authClient } from '../lib/auth-client'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const navigate = useNavigate()
  const location = useLocation()

  const requestedPath = (location.state as { from?: { pathname: string } })?.from?.pathname
  const from = requestedPath || '/'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { error: authError } = await authClient.signIn.email({
        email,
        password,
      })

      if (authError) {
        setError('Identifiants incorrects ou échec de connexion.')
      } else {
        navigate(from, { replace: true })
      }
    } catch {
      setError('Une erreur est survenue lors de la connexion.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    setError('')
    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}${requestedPath || '/dashboard'}`,
      })
    } catch {
      setError('Une erreur est survenue lors de la connexion avec Google.')
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-73px)] items-center justify-center bg-paper p-4">
      <div className="w-full max-w-md rounded-card border border-rule bg-cotton p-6 shadow-soft">
        <h1 className="mb-6 text-2xl font-semibold text-ink">Connexion</h1>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium text-ink-2">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-11 w-full rounded-input border border-rule-2 bg-cotton px-3 text-ink hover:border-slate focus-visible:border-accent-2"
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium text-ink-2">
              Mot de passe
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-11 w-full rounded-input border border-rule-2 bg-cotton px-3 text-ink hover:border-slate focus-visible:border-accent-2"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="min-h-11 w-full rounded-input bg-accent-2 py-2 font-display font-semibold text-cotton transition-colors hover:bg-accent hover:text-ink disabled:opacity-50 disabled:hover:bg-accent-2 disabled:hover:text-cotton"
          >
            {loading ? 'Connexion en cours...' : 'Se connecter'}
          </button>
        </form>

        <div className="my-4 flex items-center justify-center gap-2">
          <span className="h-px flex-1 bg-rule-2" />
          <span className="text-xs text-muted">OU</span>
          <span className="h-px flex-1 bg-rule-2" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          className="min-h-11 w-full rounded-input border border-rule-2 py-2 font-display font-semibold text-ink-2 transition-colors hover:bg-paper-2"
        >
          Continuer avec Google
        </button>

        <p className="mt-6 text-center text-sm text-muted">
          Pas encore de compte ?{' '}
          <Link to="/register" className="font-medium text-accent-2 underline hover:text-accent">
            S'inscrire
          </Link>
        </p>
      </div>
    </div>
  )
}
