'use client'

import { Check as CheckIcon, X } from 'lucide-react'
import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { candidates, plans } from '../course/candidates'
import { rigidCourse } from '../course/course'

export function CandidateLesson() {
  const [index, setIndex] = useState(0)
  const [choices, setChoices] = useState<Record<string, string>>({})
  const patient = candidates[index]
  const choice = choices[patient.id]
  const best = plans.find(({ id }) => id === patient.plan) ?? plans[0]
  const settled = Object.keys(choices).length

  return (
    <LessonFrame
      course={rigidCourse}
      id="candidates"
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
            <h3 className="mt-6 font-semibold">What is your plan?</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {plans.map((plan) => {
                const right = Boolean(choice) && plan.id === patient.plan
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
      <h2>Four questions</h2>
      <ol>
        <li>
          <strong>Is there a symptom to relieve?</strong> A moderate narrowing found by chance
          carries mostly risk.
        </li>
        <li>
          <strong>Is the airway open beyond it?</strong> CT can mistake secretions for tumor. Look
          past it with a thin flexible scope.
        </li>
        <li>
          <strong>Can the barrel reach it?</strong> Trachea, main bronchi, bronchus intermedius.
        </li>
        <li>
          <strong>Is there time to benefit?</strong> A life expectancy of more than about 4 weeks is
          a common threshold, not an absolute one.
        </li>
      </ol>
      <h2>Rigid or flexible</h2>
      <p>
        For symptomatic obstruction the 2025 CHEST guideline suggests rigid over flexible: a
        conditional recommendation on very low-certainty evidence. In the AQuIRE registry both
        reopened the airway equally often, 93.5% rigid and 92.7% flexible, but rigid was used for
        bulkier, more central disease.
      </p>
      <p>
        Rigid gives you control of the airway, wide suction and compression, and it is the only way
        to place a silicone stent. Flexible reaches further, and goes through the barrel in nearly
        every rigid case.
      </p>
      <h2>What closes the way through the mouth</h2>
      <ul>
        <li>An unstable cervical spine</li>
        <li>An unstable fracture of the face</li>
        <li>A neck or jaw that cannot be brought into line</li>
      </ul>
      <p>
        Most other things on the usual lists (obesity, a small mouth, heart disease, a high oxygen
        requirement) are risks to weigh or difficulties to plan for. The barrel does not seal, so a
        patient who depends on high PEEP may not tolerate it.
      </p>
      <h2>Antithrombotics, elective cases</h2>
      <ul>
        <li>Aspirin: continue.</li>
        <li>Clopidogrel: stop 5 days before (CHEST) or 7 days (BTS).</li>
        <li>Warfarin: stop 5 days before. No heparin bridge for atrial fibrillation.</li>
        <li>Apixaban, rivaroxaban, edoxaban: stop 2 days before high-risk work such as coring.</li>
      </ul>
      <Check
        prompt="Which finding at the bedside matters most if the tumor is in the left main bronchus?"
        options={[
          {
            text: 'Mallampati class 3',
            why: 'It predicts a harder laryngoscopy with a curved blade. The barrel retracts the tongue itself.',
          },
          {
            text: 'The head turns only 20° to the right',
            why: 'The head has to turn to the right for a straight barrel to line up with the left main bronchus. Check rotation, not only extension.',
          },
          {
            text: 'Body mass index of 38',
            why: 'It makes position and ventilation harder, on either side. Plan for it.',
          },
          {
            text: 'No upper teeth',
            why: 'It gives you more room. Pad the gum.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
