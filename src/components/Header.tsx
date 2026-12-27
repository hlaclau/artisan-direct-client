import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export function Header() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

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
        <Link to="/artisans" className="text-sm font-medium text-board-type hover:underline">
          Trouver un artisan
        </Link>
        {user ? (
          <div className="flex items-center gap-4">
            {(user.role === 'customer' || user.role === 'worker') && (
              <Link to="/demandes" className="text-sm font-medium text-board-type hover:underline">
                {user.role === 'customer' ? 'Mes demandes' : 'Demandes reçues'}
              </Link>
            )}
            {user.role === 'admin' && (
              <Link to="/admin" className="text-sm font-medium text-board-type hover:underline">
                Espace admin
              </Link>
            )}
            <span className="text-sm text-board-type/80">{user.email}</span>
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
