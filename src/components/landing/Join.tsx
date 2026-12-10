import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { Seg, SegItem } from './Seg'
import { btn, container, fieldLabel, h2, input, lead, section } from './styles'

export function Join() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [status, setStatus] = useState('')

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const email = e.currentTarget.elements.namedItem('em') as HTMLInputElement
    if (!email.value.trim() || !email.validity.valid) {
      setStatus('Entrez une adresse email valide pour continuer.')
      return
    }
    setStatus('')
    navigate('/register')
  }

  return (
    <section
      className={`${section} bg-board text-center text-board-type`}
      id="inscription"
      aria-labelledby="h-join"
    >
      <div className={container}>
        <h2 id="h-join" className={`${h2} mx-auto max-w-[16ch]`}>
          Prêt à lancer votre projet ?
        </h2>
        <p className={`${lead} mx-auto mt-4 text-board-type/80`}>
          {user
            ? 'Retrouvez vos projets dans votre espace.'
            : 'Créez votre compte en une minute, client ou artisan.'}
        </p>
        {user ? (
          <Link className={`${btn()} mt-10`} to="/dashboard">
            Accéder à mon espace
          </Link>
        ) : (
          <form
            noValidate
            onSubmit={onSubmit}
            className="mx-auto mt-10 grid max-w-[1080px] items-end gap-3 rounded-card bg-paper p-4 text-left text-ink shadow-soft sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto_auto]"
          >
            <div className="grid min-w-0 gap-1">
              <label htmlFor="fn" className={fieldLabel}>
                Prénom
              </label>
              <input
                className={input}
                id="fn"
                name="fn"
                type="text"
                placeholder="Votre prénom"
                autoComplete="given-name"
              />
            </div>
            <div className="grid min-w-0 gap-1">
              <label htmlFor="em" className={fieldLabel}>
                Email
              </label>
              <input
                className={input}
                id="em"
                name="em"
                type="email"
                placeholder="exemple@email.com"
                autoComplete="email"
              />
            </div>
            <Seg label="Je souhaite m’inscrire en tant que" className="sm:col-span-2 lg:col-span-1">
              <SegItem id="r1" name="role" value="client" label="Client" defaultChecked />
              <SegItem id="r2" name="role" value="artisan" label="Artisan" />
            </Seg>
            <button className={`${btn()} sm:col-span-2 lg:col-span-1`} type="submit">
              Créer mon compte
            </button>
          </form>
        )}
        <p
          className="mt-4 min-h-[1.5em] text-center text-sm text-board-type/80"
          role="status"
          aria-live="polite"
        >
          {status}
        </p>
      </div>
    </section>
  )
}
