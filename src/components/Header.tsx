import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { API_BASE_URL } from '../lib/auth-client'

export function Header() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const displayName = user?.name.trim() || user?.email
  const profilePhotoUrl = user?.image ? new URL(user.image, API_BASE_URL).toString() : null

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4">
      <Link to="/" className="text-xl font-bold text-stone-900">
        ArtisansDirect
      </Link>
      <nav className="flex items-center gap-4">
        {user ? (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              {profilePhotoUrl ? (
                <img
                  src={profilePhotoUrl}
                  alt={`Photo de profil de ${displayName}`}
                  className="h-8 w-8 rounded-full border border-stone-200 object-cover"
                />
              ) : (
                <span
                  role="img"
                  aria-label={`Avatar de ${displayName}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-200 text-sm font-medium text-stone-700"
                >
                  {displayName?.slice(0, 1).toUpperCase() ?? '?'}
                </span>
              )}
              <span className="text-sm text-stone-600">{displayName}</span>
            </div>
            <Link to="/account" className="text-sm font-medium text-stone-700 hover:text-stone-950">
              Mon compte
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700"
            >
              Déconnexion
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm text-white hover:bg-stone-700"
          >
            Connexion
          </Link>
        )}
      </nav>
    </header>
  )
}
