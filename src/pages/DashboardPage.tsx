import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export function DashboardPage() {
  const { user } = useAuth()

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold">Tableau de bord (Privé)</h1>
      {(user?.role === 'customer' || user?.role === 'worker') && (
        <Link
          to="/demandes"
          className="mt-6 mr-3 inline-block rounded-input bg-accent-2 px-4 py-2 font-display font-semibold text-cotton hover:bg-accent hover:text-ink"
        >
          {user.role === 'customer' ? 'Mes demandes' : 'Demandes reçues'}
        </Link>
      )}
      {user?.role === 'worker' && (
        <Link
          to="/profil-artisan"
          className="mt-6 inline-block rounded-input bg-accent-2 px-4 py-2 font-display font-semibold text-cotton hover:bg-accent hover:text-ink"
        >
          Compléter mon profil artisan
        </Link>
      )}
    </div>
  )
}
