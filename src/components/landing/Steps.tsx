import { useState } from 'react'
import { Icon } from './Icon'
import { Seg, SegItem } from './Seg'
import { avatar, badge, btn, container, fieldLabel, h2, input, lead, section } from './styles'

const steps = [
  { id: 's1', label: 'Décrire' },
  { id: 's2', label: 'Comparer' },
  { id: 's3', label: 'Réserver' },
]

const artisans = [
  { initial: 'A', job: 'Peintre en bâtiment', badge: 'Vérifié', on: false },
  { initial: 'B', job: 'Peintre décorateur', badge: 'Certifié', on: true },
  { initial: 'C', job: 'Rénovation intérieure', badge: 'Vérifié', on: false },
]

const demo =
  'grid min-h-[380px] content-start gap-4 rounded-card border border-rule bg-cotton p-6 shadow-soft'
const row =
  'flex min-w-0 flex-wrap items-center gap-4 rounded-input border bg-paper p-4 sm:flex-nowrap'
const fakeBtn = btn().replace('cursor-pointer', 'cursor-default')

export function Steps() {
  const [step, setStep] = useState('s1')

  return (
    <section className={`${section} bg-paper-2`} id="reserver" aria-labelledby="h-steps">
      <div
        className={`${container} grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`}
      >
        <div className="grid content-start gap-6">
          <h2 id="h-steps" className={h2}>
            Réservez en trois gestes
          </h2>
          <p className={lead}>De la demande au rendez-vous, sans appel ni devis perdu.</p>
          <Seg label="Étapes" tone="bg-paper-3" className="flex-wrap justify-self-start">
            {steps.map((s) => (
              <SegItem
                key={s.id}
                id={s.id}
                name="step"
                label={s.label}
                checked={step === s.id}
                onChange={() => setStep(s.id)}
              />
            ))}
          </Seg>
        </div>

        <div>
          {step === 's1' && (
            <div className={demo}>
              <h3 className="text-xl leading-tight">Votre demande</h3>
              <div className="grid gap-1">
                <label htmlFor="d1" className={fieldLabel}>
                  Service
                </label>
                <input className={input} id="d1" type="text" value="Peinture d’un salon" readOnly />
              </div>
              <div className="grid gap-1">
                <label htmlFor="d2" className={fieldLabel}>
                  Ville
                </label>
                <input className={input} id="d2" type="text" value="Votre ville" readOnly />
              </div>
              <span className={`${fakeBtn} justify-self-start`} aria-hidden="true">
                Voir les artisans
              </span>
            </div>
          )}
          {step === 's2' && (
            <div className={demo}>
              <h3 className="text-xl leading-tight">Artisans près de chez vous</h3>
              {artisans.map((a) => (
                <div
                  key={a.initial}
                  className={`${row} ${a.on ? 'border-accent-2 bg-accent-pale' : 'border-rule'}`}
                >
                  <span className={avatar} aria-hidden="true">
                    {a.initial}
                  </span>
                  <div className="min-w-0">
                    <strong>Prénom N.</strong>
                    <div className="text-sm text-muted">{a.job}</div>
                  </div>
                  <span className={badge}>
                    <Icon name="check" className="size-3.5" />
                    {a.badge}
                  </span>
                </div>
              ))}
            </div>
          )}
          {step === 's3' && (
            <div className={demo}>
              <h3 className="text-xl leading-tight">Choisissez un créneau</h3>
              <div className="flex flex-wrap gap-2">
                {['Lundi', 'Mardi', 'Mercredi', 'Jeudi'].map((d) => (
                  <span
                    key={d}
                    className={`inline-flex min-h-11 items-center rounded-input border px-4 text-sm leading-none font-medium ${
                      d === 'Mardi'
                        ? 'border-ink bg-ink text-paper'
                        : 'border-rule-2 bg-cotton text-ink'
                    }`}
                  >
                    {d}
                  </span>
                ))}
              </div>
              <div className={`${row} border-rule`}>
                <Icon name="cal" />
                <div className="min-w-0">
                  <strong>Mardi, au choix de l’heure</strong>
                  <div className="text-sm text-muted">Confirmation par l’artisan</div>
                </div>
              </div>
              <span className={`${fakeBtn} justify-self-start`} aria-hidden="true">
                Réserver
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
