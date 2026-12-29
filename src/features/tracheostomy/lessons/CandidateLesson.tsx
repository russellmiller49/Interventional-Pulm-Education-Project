'use client'

import { Check as CheckIcon, X } from 'lucide-react'
import { useState } from 'react'

import { cn } from '@/lib/cn'

import { candidates, plans } from '../content/candidates'
import { Check } from './Check'
import { LessonFrame } from './LessonFrame'

export function CandidateLesson() {
  const [index, setIndex] = useState(0)
  const [choices, setChoices] = useState<Record<string, string>>({})
  const patient = candidates[index]
  const choice = choices[patient.id]
  const best = plans.find(({ id }) => id === patient.plan) ?? plans[0]
  const settled = Object.keys(choices).length

  return (
    <LessonFrame
      id="why-and-when"
      plain
      stage={
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-muted/40 p-4 lg:p-6">
          <div role="group" aria-label="Patients" className="flex flex-wrap gap-2">
            {candidates.map((item, i) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  i === index
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card hover:border-primary/60',
                )}
              >
                {choices[item.id] && <CheckIcon className="h-3.5 w-3.5" aria-label="Decided" />}
                Patient {i + 1}
              </button>
            ))}
            <span className="ml-auto self-center text-sm text-muted-foreground">
              {settled} of {candidates.length} decided
            </span>
          </div>
          <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:p-6">
            <h2 className="text-xl font-semibold">{patient.title}</h2>
            <p className="mt-2 max-w-3xl leading-7">{patient.story}</p>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {patient.chart.map(([label, value]) => (
                <div key={label} className="rounded-xl bg-muted/60 px-4 py-3">
                  <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-6 font-semibold">What is your plan today?</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {plans.map((plan) => {
                const right = choice && plan.id === patient.plan
                const missed = choice === plan.id && plan.id !== patient.plan
                return (
                  <button
                    key={plan.id}
                    type="button"
                    aria-disabled={Boolean(choice)}
                    onClick={() => {
                      if (!choice) setChoices({ ...choices, [patient.id]: plan.id })
                    }}
                    className={cn(
                      'rounded-xl border-2 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      !choice && 'border-border hover:border-primary/60',
                      choice && !right && !missed && 'border-border opacity-50',
                      right && 'border-emerald-500 bg-emerald-500/10',
                      missed && 'border-rose-500 bg-rose-500/10',
                    )}
                  >
                    <span className="flex items-center gap-1.5 font-semibold">
                      {right && <CheckIcon className="h-4 w-4 text-emerald-600" aria-hidden />}
                      {missed && <X className="h-4 w-4 text-rose-600" aria-hidden />}
                      {plan.label}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">{plan.detail}</span>
                  </button>
                )
              })}
            </div>
            <div aria-live="polite">
              {choice && (
                <div className="mt-5 space-y-3 border-t border-border pt-4 leading-7">
                  <p>
                    <strong>{choice === patient.plan ? 'Yes. ' : `Better: ${best.label}. `}</strong>
                    {patient.why}
                  </p>
                  {index < candidates.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setIndex(index + 1)}
                      className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      Patient {index + 2}
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>
        </div>
      }
    >
      <h2>Who needs one</h2>
      <ul>
        <li>Ventilation likely to go on for another week or more</li>
        <li>Airway obstruction above the trachea</li>
        <li>Secretions or an airway the patient cannot manage alone</li>
      </ul>
      <h2>When</h2>
      <p>
        Early tracheostomy does not save lives. In TracMan (909 patients, within 4 days or after
        10), 30-day mortality was 30.8% with early and 31.5% with late placement. More than half of
        the late group never needed a tracheostomy. SETPOINT2 found no better recovery with early
        tracheostomy after severe stroke.
      </p>
      <p>
        Pooled trials do show fewer pneumonias and ICU days with early tracheostomy. The French
        guideline advises against it before day 4. Decide on the likely course, not on the date.
      </p>
      <h2>Which route</h2>
      <table className="w-full text-left text-sm leading-6 [&_td]:border-t [&_td]:border-border [&_td]:py-1.5 [&_td]:pr-2 [&_td]:align-top [&_th]:pb-1 [&_th]:pr-2">
        <thead>
          <tr>
            <th scope="col">Percutaneous</th>
            <th scope="col">Surgical</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Bedside, small incision, tight tract</td>
            <td>Open view, vessels tied, isthmus divided</td>
          </tr>
          <tr>
            <td>About a quarter of the wound infections (RR 0.24)</td>
            <td>Safer re-entry if the tube comes out in the first days</td>
          </tr>
          <tr>
            <td>Normal neck, patient stable on the ventilator</td>
            <td>Goiter, mass, scar, high vessel, no landmarks, obstructed airway</td>
          </tr>
        </tbody>
      </table>
      <p>Mortality and major bleeding are similar.</p>
      <Check
        prompt="A family asks whether doing it on day 3 rather than day 10 will improve the chance of survival. What do you tell them?"
        options={[
          {
            text: 'Yes: early tracheostomy lowers mortality in ventilated patients',
            why: 'Neither TracMan nor SETPOINT2 showed that, and neither did the trials pooled together.',
          },
          {
            text: 'No difference in survival has been shown, and waiting may avoid the procedure altogether',
            why: 'In the late group of TracMan only 45% ended up with a tracheostomy.',
          },
          {
            text: 'No: early tracheostomy raises mortality because of bleeding',
            why: 'Procedure-related death is rare, about 1 in 600, and early placement did not raise mortality in the trials.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
