import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { API_BASE_URL } from '../../lib/auth-client'
import { Icon, type IconName } from './Icon'
import { Logo } from './Logo'
import { avatar, badge, btn, container, fieldLabel, input, lead, photoFilter } from './styles'

const categories: { name: string; icon: IconName }[] = [
  { name: 'Ménage', icon: 'spark' },
  { name: 'Bricolage', icon: 'wrench' },
  { name: 'Jardinage', icon: 'leaf' },
  { name: 'Rénovation', icon: 'home' },
  { name: 'Coaching', icon: 'cap' },
]

const pins = [
  {
    name: 'Rénovation',
    icon: 'home',
    pos: 'top-[6%] left-[2%] hidden sm:inline-flex lg:-left-[8%]',
  },
  {
    name: 'Jardinage',
    icon: 'leaf',
    pos: 'top-[22%] right-[2%] lg:-right-[6%] [animation-delay:-3s]',
  },
  { name: 'Bricolage', icon: 'wrench', pos: 'top-[46%] left-[2%] lg:-left-[10%]' },
  {
    name: 'Ménage',
    icon: 'spark',
    pos: 'top-[62%] right-[2%] lg:-right-[4%] [animation-delay:-3s]',
  },
] as const

const navLink =
  'inline-flex min-h-11 items-center rounded-input px-4 text-sm font-medium text-board-type/80 no-underline transition-colors hover:bg-board-type/10 hover:text-board-type'

export function Hero() {
  const [status, setStatus] = useState('')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const displayName = user?.name.trim() || user?.email
  const profilePhotoUrl = user?.image ? new URL(user.image, API_BASE_URL).toString() : null

  const onLogout = async () => {
    await logout()
    navigate('/login')
  }

  const onSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const q = String(data.get('q') ?? '').trim()
    const city = String(data.get('city') ?? '').trim()
    setStatus(
      q && city
        ? `La recherche n’est pas encore branchée : « ${q} » à ${city}.`
        : 'Indiquez un service et une ville pour lancer la recherche.',
    )
  }

  return (
    <header className="relative bg-board pb-16 text-board-type">
      <div className={container}>
        <nav className="relative z-300" aria-label="Navigation principale">
          <div className="flex min-h-20 items-center gap-2 sm:gap-6">
            <Logo />
            <div className="ml-10 hidden gap-2 lg:flex">
              <a className={navLink} href="#categories">
                Catégories
              </a>
              <a className={navLink} href="#reserver">
                Comment ça marche
              </a>
              <a className={navLink} href="#confiance">
                Confiance
              </a>
            </div>
            <div className="ml-auto flex items-center gap-2">
              {user ? (
                <>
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
                  <Link className={navLink} to="/account">
                    Mon profil
                  </Link>
                  {user.role === 'admin' && (
                    <Link
                      className={`${btn({ quiet: true, size: 'sm' })} hidden sm:inline-flex`}
                      to="/admin"
                    >
                      Espace admin
                    </Link>
                  )}
                  <button
                    type="button"
                    className={btn({ quiet: true, size: 'sm' })}
                    onClick={onLogout}
                  >
                    Déconnexion
                  </button>
                  <Link className={btn({ size: 'sm' })} to="/dashboard">
                    Mon espace
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    className={`${btn({ quiet: true, size: 'sm' })} hidden sm:inline-flex`}
                    to="/login"
                  >
                    Connexion
                  </Link>
                  <Link className={btn({ size: 'sm' })} to="/register">
                    Créer un compte
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>

        <div
          id="top"
          className="grid items-center gap-4 pt-6 sm:gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
        >
          <div>
            <h1 className="max-w-[14ch] text-[clamp(2.75rem,4.4vw+1rem,5rem)] leading-[1.02] text-balance">
              Le bon artisan, près de chez vous
            </h1>
            <p className={`${lead} mt-4 max-w-[34ch] text-board-type/80`}>
              Des professionnels vérifiés, à quelques rues de chez vous.
            </p>

            <form
              role="search"
              noValidate
              onSubmit={onSearch}
              className="mt-6 grid max-w-[680px] items-end gap-2 rounded-card bg-paper p-3 text-ink shadow-soft sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]"
            >
              <div className="grid min-w-0 gap-1">
                <label htmlFor="q" className={`${fieldLabel} pl-2`}>
                  Quel service ?
                </label>
                <input
                  className={input}
                  id="q"
                  name="q"
                  type="text"
                  placeholder="Peinture, fuite, taille de haie…"
                  autoComplete="off"
                />
              </div>
              <div className="grid min-w-0 gap-1">
                <label htmlFor="city" className={`${fieldLabel} pl-2`}>
                  Ville ou code postal
                </label>
                <input
                  className={input}
                  id="city"
                  name="city"
                  type="text"
                  placeholder="Lyon, 69003…"
                  autoComplete="postal-code"
                />
              </div>
              <button className={`${btn()} w-full sm:w-auto`} type="submit">
                <Icon name="search" className="size-5" />
                Rechercher
              </button>
            </form>
            <p
              className="mt-2 min-h-[1.5em] text-sm text-board-type/80"
              role="status"
              aria-live="polite"
            >
              {status}
            </p>

            <div className="mt-6 flex max-w-[680px] flex-wrap gap-2">
              {categories.map((c) => (
                <a
                  key={c.name}
                  href="#categories"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-board-type/20 bg-board-type/5 px-4 text-sm leading-none font-medium text-board-type no-underline transition-colors hover:border-accent hover:bg-board-type/15"
                >
                  <Icon name={c.icon} className="size-[18px] text-accent" />
                  {c.name}
                </a>
              ))}
            </div>
          </div>

          <div
            className="relative mt-6 aspect-[4/5] w-full max-w-[400px] justify-self-center lg:mt-0 lg:max-w-[470px] lg:justify-self-end"
            role="img"
            aria-label="Un artisan au travail, avec les métiers disponibles près de chez vous"
          >
            <div className="absolute inset-0 overflow-hidden rounded-card bg-paper-2 shadow-soft">
              <img
                src="/landing/hero.jpg"
                alt=""
                width={1000}
                height={668}
                fetchPriority="high"
                className={`absolute inset-0 size-full object-cover object-[72%_50%] ${photoFilter}`}
              />
              <div className="absolute inset-0 bg-linear-to-b from-transparent from-55% to-board/55" />
            </div>
            {pins.map((p) => (
              <span
                key={p.name}
                className={`absolute z-[3] inline-flex min-h-10 animate-float items-center gap-2 rounded-full border border-board-type/20 bg-board-3 pr-4 pl-2 text-sm leading-none font-medium whitespace-nowrap text-board-type shadow-soft motion-reduce:animate-none ${p.pos}`}
              >
                <i className="grid size-7 place-items-center rounded-full bg-accent/20 text-accent">
                  <Icon name={p.icon} className="size-4" />
                </i>
                {p.name}
              </span>
            ))}
            <div className="absolute right-0 -bottom-[10%] z-[3] grid w-[min(270px,62%)] gap-3 rounded-card bg-paper p-4 text-ink shadow-soft lg:-right-[2%] lg:-bottom-[8%]">
              <div className="flex items-center gap-3">
                <span className={avatar} aria-hidden="true">
                  P
                </span>
                <div>
                  <div className="font-display leading-tight font-semibold">Prénom N.</div>
                  <div className="text-sm text-muted">Votre métier</div>
                </div>
              </div>
              <span className={`${badge} justify-self-start`}>
                <Icon name="check" className="size-3.5" />
                Vérifié
              </span>
              <a
                className="inline-flex min-h-11 items-center justify-center rounded-input border border-ink/35 px-4 font-display text-sm leading-none font-semibold text-ink no-underline transition-colors hover:border-ink hover:bg-ink/10"
                href="#reserver"
              >
                Réserver
              </a>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
