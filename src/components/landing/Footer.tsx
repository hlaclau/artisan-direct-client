import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { Logo } from './Logo'
import { container } from './styles'

const link =
  'inline-flex min-h-9 items-center text-board-type/80 no-underline hover:text-board-type hover:underline'

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 text-base leading-tight text-board-type">{title}</h3>
      <ul className="m-0 grid list-none gap-1 p-0">{children}</ul>
    </div>
  )
}

export function Footer() {
  const { user } = useAuth()
  return (
    <footer className="border-t border-board-type/15 bg-board pt-24 pb-10 text-board-type">
      <div className={container}>
        <Logo className="text-[clamp(2rem,5vw,3.5rem)]" />
        <div className="mt-16 grid gap-4 sm:grid-cols-3 sm:gap-8">
          <Column title="Clients">
            <li>
              <a className={link} href="#top">
                Trouver un artisan
              </a>
            </li>
            <li>
              <a className={link} href="#categories">
                Catégories
              </a>
            </li>
            <li>
              <a className={link} href="#reserver">
                Comment ça marche
              </a>
            </li>
          </Column>
          <Column title="Artisans">
            <li>
              <a className={link} href="#inscription">
                Devenir artisan
              </a>
            </li>
            <li>
              <a className={link} href="#confiance">
                Vérification des profils
              </a>
            </li>
          </Column>
          <Column title="ArtisansDirect">
            {user ? (
              <li>
                <Link className={link} to="/dashboard">
                  Mon espace
                </Link>
              </li>
            ) : (
              <>
                <li>
                  <Link className={link} to="/login">
                    Connexion
                  </Link>
                </li>
                <li>
                  <Link className={link} to="/register">
                    Créer un compte
                  </Link>
                </li>
              </>
            )}
          </Column>
        </div>
        <p className="mt-16 border-t border-board-type/15 pt-6 text-sm text-board-type/70">
          © 2026 ArtisansDirect. La plateforme qui vous met en relation avec des artisans de
          confiance.
          <br />
          Photographies :{' '}
          <a className="underline" href="https://unsplash.com">
            Unsplash
          </a>
          .
        </p>
      </div>
    </footer>
  )
}
