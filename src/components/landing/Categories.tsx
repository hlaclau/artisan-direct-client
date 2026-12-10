import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { Icon, type IconName } from './Icon'
import { container, h2, section } from './styles'

type Variant = 'plain' | 'photo' | 'reno' | 'coach'

const variants: Record<Variant, { tile: string; ico: string; go: string; p: string }> = {
  plain: {
    tile: 'border-rule bg-cotton text-ink',
    ico: 'size-[52px] bg-accent-pale text-accent-2',
    go: 'text-muted group-hover:text-accent-2',
    p: 'max-w-[28ch] text-sm text-muted',
  },
  photo: {
    tile: 'isolate overflow-hidden border-board bg-board text-board-type lg:row-span-1',
    ico: 'size-[52px] bg-board/55 text-accent backdrop-blur-sm',
    go: 'text-board-type',
    p: 'max-w-[28ch] text-sm text-board-type/90',
  },
  reno: {
    tile: 'isolate overflow-hidden border-board bg-board p-10! text-board-type sm:col-span-2 lg:row-span-2',
    ico: 'size-16 bg-board/55 text-accent backdrop-blur-sm',
    go: 'text-board-type',
    p: 'max-w-[28ch] text-base text-board-type/80',
  },
  coach: {
    tile: 'col-span-full border-accent/35 bg-accent-pale text-ink sm:flex-row sm:items-center',
    ico: 'size-[52px] bg-accent-pale text-accent-2',
    go: 'text-muted group-hover:text-accent-2',
    p: 'max-w-[48ch] text-sm text-ink-2',
  },
}

type TileProps = {
  variant?: Variant
  className?: string
  icon: IconName
  title: string
  text: string
  image?: string
}

function Tile({ variant = 'plain', className = '', icon, title, text, image }: TileProps) {
  const v = variants[variant]
  return (
    <Link
      to="/register"
      className={`group relative flex min-h-[168px] min-w-0 flex-col justify-between gap-6 rounded-card border p-6 no-underline transition duration-200 hover:-translate-y-[3px] hover:shadow-soft ${v.tile} ${className}`}
    >
      {image && (
        <div className="absolute inset-0 -z-10 bg-paper-2">
          <img
            src={`/landing/${image}.jpg`}
            alt=""
            loading="lazy"
            width={1000}
            height={668}
            className="absolute inset-0 size-full object-cover saturate-[0.65] contrast-[0.97] sepia-[0.08]"
          />
          <div className="absolute inset-0 bg-linear-to-b from-board/30 to-board/85" />
        </div>
      )}
      <span className={`grid place-items-center rounded-[14px] ${v.ico}`}>
        <Icon name={icon} />
      </span>
      <Icon
        name="out"
        strokeWidth={2}
        className={`absolute top-6 right-6 size-6 transition duration-200 group-hover:translate-x-[3px] group-hover:-translate-y-[3px] ${v.go}`}
      />
      <div className={variant === 'coach' ? 'sm:mr-auto' : ''}>
        <h3
          className={`leading-tight ${variant === 'reno' ? 'text-[2.441rem]' : 'text-[1.5625rem]'}`}
        >
          {title}
        </h3>
        <p className={`mt-1 ${v.p}`}>{text}</p>
      </div>
    </Link>
  )
}

export function Categories() {
  const { user } = useAuth()
  return (
    <section className={section} id="categories" aria-labelledby="h-cat">
      <div className={container}>
        <div className="mb-16 flex flex-wrap items-end justify-between gap-6">
          <h2 id="h-cat" className={h2}>
            Un artisan pour chaque projet
          </h2>
          <Link
            to={user ? '/dashboard' : '/register'}
            className="group inline-flex min-h-11 items-center gap-2 font-display font-semibold text-accent-2 no-underline hover:underline"
          >
            Voir toutes les catégories
            <Icon
              name="arrow"
              strokeWidth={2}
              className="size-5 transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:auto-rows-[200px] sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-[200px_200px_128px]">
          <Tile
            variant="reno"
            icon="home"
            title="Rénovation"
            text="Peinture, sols, cuisine, salle de bain : confiez le chantier à un pro."
            image="renovation"
          />
          <Tile icon="wrench" title="Bricolage" text="Montage, réparations, petits travaux." />
          <Tile
            variant="photo"
            className="lg:row-span-2"
            icon="leaf"
            title="Jardinage"
            text="Tonte, taille, plantations, entretien."
            image="jardinage"
          />
          <Tile
            variant="photo"
            icon="spark"
            title="Ménage"
            text="Un intérieur propre, à votre rythme."
            image="menage"
          />
          <Tile
            variant="coach"
            icon="cap"
            title="Coaching"
            text="Bien-être, sport, accompagnement : un coach près de vous."
          />
        </div>
      </div>
    </section>
  )
}
