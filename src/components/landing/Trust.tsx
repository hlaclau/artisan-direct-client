import { Icon, type IconName } from './Icon'
import { container, h2, photoFilter, section } from './styles'

const items: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'shield',
    title: 'Artisans vérifiés',
    text: 'Chaque profil est contrôlé après l’inscription.',
  },
  {
    icon: 'cal',
    title: 'Rendez-vous simple',
    text: 'Vous choisissez un créneau, l’artisan confirme.',
  },
  {
    icon: 'star',
    title: 'Avis transparents',
    text: 'Des retours de clients qui ont vraiment réservé.',
  },
]

export function Trust() {
  return (
    <section className={section} id="confiance" aria-labelledby="h-trust">
      <div
        className={`${container} grid items-stretch gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`}
      >
        <figure className="m-0 min-w-0">
          <div className="relative aspect-[16/10] overflow-hidden rounded-card bg-paper-2 lg:aspect-auto lg:h-full lg:min-h-[460px]">
            <img
              src="/landing/artisan.jpg"
              alt="Un artisan travaille de ses mains sur un projet"
              loading="lazy"
              width={1000}
              height={668}
              className={`absolute inset-0 size-full object-cover object-[78%_50%] ${photoFilter}`}
            />
          </div>
        </figure>
        <div>
          <h2 id="h-trust" className={h2}>
            Des profils vérifiés, pas des inconnus
          </h2>
          <ul className="mt-10 list-none border-t border-rule-2 p-0">
            {items.map((t) => (
              <li
                key={t.title}
                className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-4 border-b border-rule-2 py-6"
              >
                <span className="grid size-14 place-items-center rounded-[14px] bg-accent-pale text-accent-2">
                  <Icon name={t.icon} />
                </span>
                <div>
                  <h3 className="text-[1.5625rem] leading-tight">{t.title}</h3>
                  <p className="mt-0.5 text-muted">{t.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
