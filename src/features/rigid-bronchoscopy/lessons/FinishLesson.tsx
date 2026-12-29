'use client'

import { Check as CheckIcon, X } from 'lucide-react'
import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { rigidCourse } from '../course/course'
import { beforeOut, type BridgeId, bridges, leavers, rates } from '../course/finish'

function Bridges() {
  const [picks, setPicks] = useState<Record<string, BridgeId>>({})
  return (
    <section aria-labelledby="bridge-heading" className="space-y-3">
      <h2 id="bridge-heading" className="text-lg font-semibold">
        What takes over when the barrel comes out?
      </h2>
      <ul className="grid gap-3 xl:grid-cols-3">
        {leavers.map((patient) => {
          const pick = picks[patient.id]
          return (
            <li
              key={patient.id}
              className="flex flex-col rounded-2xl border border-border bg-card p-4"
            >
              <h3 className="font-semibold">{patient.title}</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{patient.detail}</p>
              <div role="group" aria-label={patient.title} className="mt-3 grid gap-1.5">
                {bridges.map(({ id, label }) => {
                  const best = pick && id === patient.best
                  const missed = pick === id && !best
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-disabled={Boolean(pick)}
                      aria-pressed={pick === id}
                      onClick={() => {
                        if (!pick) setPicks({ ...picks, [patient.id]: id })
                      }}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        !pick && 'border-border hover:border-primary/60',
                        pick && !best && !missed && 'border-border opacity-50',
                        best && 'border-emerald-500 bg-emerald-500/10',
                        missed && 'border-rose-500 bg-rose-500/10',
                      )}
                    >
                      {best && <CheckIcon className="h-4 w-4 text-emerald-600" aria-hidden />}
                      {missed && <X className="h-4 w-4 text-rose-600" aria-hidden />}
                      {label}
                    </button>
                  )
                })}
              </div>
              <p aria-live="polite" className="mt-3 text-sm leading-6">
                {pick && patient.why}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Rates() {
  return (
    <section aria-labelledby="rates-heading" className="space-y-3">
      <h2 id="rates-heading" className="text-lg font-semibold">
        Rates: say what was counted
      </h2>
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
        {rates.map(({ id, label, value, shown, counted }) => (
          <div key={id}>
            <p className="font-medium">{label}</p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className="h-5 min-w-1 rounded-r-md bg-sky-600"
                style={{ width: `${value * 2.2}%` }}
              />
              <strong className="tabular-nums">{shown}</strong>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{counted}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export function FinishLesson() {
  return (
    <LessonFrame
      course={rigidCourse}
      id="finish"
      plain
      stage={
        <div className="min-h-0 flex-1 space-y-8 overflow-y-auto bg-muted/40 p-4 lg:p-6">
          <section aria-labelledby="out-heading" className="space-y-3">
            <h2 id="out-heading" className="text-lg font-semibold">
              Before the barrel comes out
            </h2>
            <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {beforeOut.map(({ title, text }, i) => (
                <li key={title} className="flex gap-3 rounded-xl border border-border bg-card p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {i + 1}
                  </span>
                  <span>
                    <strong className="block">{title}</strong>
                    <span className="text-sm leading-6 text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <Bridges />
          <Rates />
        </div>
      }
    >
      <p>
        The airway is least protected in the minutes after the barrel leaves it. Expect laryngospasm
        and CO₂ retention: in one series 9 of 10 patients retained CO₂ after the scope came out.
      </p>
      <h2>The first day</h2>
      <ul>
        <li>Head up, humidified oxygen, nebulized bronchodilator or lidocaine for cough.</li>
        <li>
          Swelling shows itself <strong>2 to 24 hours</strong> after the case. Patients are often
          kept overnight after work on the larynx or subglottis, and always after a difficult
          airway, laryngospasm or stridor.
        </li>
        <li>
          Stay in also for a new oxygen requirement, large bleeding, a tear, or prolonged low
          saturation.
        </li>
        <li>Sore throat, stiff neck and streaks of blood are common and settle in a day or two.</li>
        <li>
          Hoarseness or painful swallowing that lasts: look at the larynx and call ENT early. A
          dislocated arytenoid can be put back, and the voice recovers better when it is done soon.
        </li>
      </ul>
      <h2>Stridor in recovery</h2>
      <ol>
        <li>Sit up. Humidified oxygen.</li>
        <li>Nebulized epinephrine. Dexamethasone is often given; the evidence is thin.</li>
        <li>Heliox 70:30 if oxygen needs allow it.</li>
        <li>Look at the larynx early, and intubate early with a small tube.</li>
      </ol>
      <h2>What the patient gains</h2>
      <p>
        In malignant obstruction the airway was reopened in 93% of procedures. Breathlessness
        improved clearly in 48% and quality of life in 42%. The most breathless gained the most.
      </p>
      <h2>When are you ready?</h2>
      <p>
        The ACCP asks for 20 supervised procedures and 10 a year after that; US fellowships ask for
        50. A count is a floor, not proof. Skill scores put fellows at the target after 5 to 24
        procedures, so ask to be scored.
      </p>
      <Check
        prompt="Before the procedure the daughter asks, “What is the chance that this kills him?” He has a malignant tracheal tumor and is short of breath at rest."
        options={[
          {
            text: 'About 15 in 100',
            why: 'That is death from any cause within 30 days. It mostly reflects the cancer, not the procedure.',
          },
          {
            text: 'About 4 in 100',
            why: 'That is the rate of any complication, most of them treatable.',
          },
          {
            text: 'Close to zero; it is a routine procedure',
            why: 'It is not zero, and urgent cases in sicker patients carry more.',
          },
          {
            text: 'About 1 in 200 from the procedure on average, though he may die of the cancer within weeks',
            why: 'Two numbers, and what each one counts. Breathless at rest, his own risk is higher than the average. Then say what he stands to gain: about half feel clearly less breathless.',
          },
        ]}
        answer={3}
      />
    </LessonFrame>
  )
}
