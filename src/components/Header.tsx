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
    <header className="flex items-center justify-between border-b border-rule bg-board text-board-type px-6 py-4">
      <Link to="/" className="font-display text-xl font-semibold text-board-type">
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
              <span className="text-sm text-board-type/80">{displayName}</span>
            </div>
            <Link to="/account" className="text-sm font-medium text-board-type hover:underline">
              Mon compte
            </Link>
            {user.role === 'admin' && (
              <Link to="/admin" className="text-sm font-medium text-board-type hover:underline">
                Espace admin
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-accent-2 px-3 py-1.5 text-sm text-white hover:bg-accent"
            >
              Déconnexion
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="rounded-lg bg-accent-2 px-3 py-1.5 text-sm text-white hover:bg-accent"
          >
            Connexion
          </Link>
        )}
      </nav>
    </header>
  )
}
