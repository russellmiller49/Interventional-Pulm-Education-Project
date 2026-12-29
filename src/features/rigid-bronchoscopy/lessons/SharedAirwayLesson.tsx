'use client'

import { Check as CheckIcon, TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { rigidCourse } from '../course/course'
import { readyItems, roles, schools } from '../course/preparation'

function Ready() {
  const [calls, setCalls] = useState<Record<string, boolean>>({})
  const done = Object.keys(calls).length
  const agreed = readyItems.filter(({ id, stop }) => calls[id] === stop).length
  return (
    <section aria-labelledby="ready-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ready-heading" className="text-lg font-semibold">
          The syringe is connected. Go, or fix first?
        </h2>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {done === readyItems.length
            ? `You agreed with ${agreed} of ${readyItems.length}`
            : `${done} of ${readyItems.length} reviewed`}
        </p>
      </div>
      <ul className="grid gap-2 xl:grid-cols-2">
        {readyItems.map((item) => {
          const call = calls[item.id]
          const settled = call !== undefined
          return (
            <li
              key={item.id}
              className={cn(
                'rounded-xl border bg-card p-3',
                !settled
                  ? 'border-border'
                  : call === item.stop
                    ? 'border-emerald-500/60'
                    : 'border-rose-500/60',
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0">
                  <span className="block text-xs text-muted-foreground">{item.label}</span>
                  <span className="font-semibold">{item.value}</span>
                </p>
                {settled ? (
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
                      item.stop
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                        : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
                    )}
                  >
                    {item.stop ? (
                      <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                    ) : (
                      <CheckIcon className="h-3.5 w-3.5" aria-hidden />
                    )}
                    {item.stop ? 'Fix first' : 'Go'}
                  </span>
                ) : (
                  <div className="flex shrink-0 gap-1.5">
                    {(
                      [
                        ['Go', false],
                        ['Fix first', true],
                      ] as const
                    ).map(([label, stop]) => (
                      <button
                        key={label}
                        type="button"
                        aria-label={`${item.label}: ${label}`}
                        onClick={() => setCalls({ ...calls, [item.id]: stop })}
                        className="rounded-lg border border-border px-2.5 py-1 text-sm font-medium hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {settled && <p className="mt-2 text-sm leading-6">{item.why}</p>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Randomized comparison of breathing modes, as two plain bars. */
function Desaturation() {
  const rows = [
    { label: 'Breathing spontaneously', n: '24 of 32', value: 75, className: 'bg-rose-500' },
    {
      label: 'Controlled ventilation with a paralytic',
      n: '3 of 31',
      value: 9.7,
      className: 'bg-sky-600',
    },
  ]
  return (
    <section aria-labelledby="trial-heading" className="space-y-3">
      <h2 id="trial-heading" className="text-lg font-semibold">
        Paralytic or not? One randomized trial
      </h2>
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          Patients whose saturation fell below 95% during airway stenting
        </p>
        {rows.map(({ label, n, value, className }) => (
          <div key={label}>
            <p className="flex justify-between gap-3 text-sm">
              <span className="font-medium">{label}</span>
              <span className="text-muted-foreground">{n}</span>
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={cn('h-5 rounded-r-md', className)}
                style={{ width: `${value * 0.85}%` }}
              />
              <strong className="tabular-nums">{value}%</strong>
            </div>
          </div>
        ))}
        <p className="text-sm leading-6">
          Mean PaCO₂ was 70 mmHg breathing spontaneously and 41 mmHg with controlled ventilation.
          The trial did not study mediastinal masses, so it cannot settle that question.
        </p>
      </div>
    </section>
  )
}

function Room() {
  const [active, setActive] = useState(roles[0].id)
  const role = roles.find(({ id }) => id === active) ?? roles[0]
  return (
    <section aria-labelledby="room-heading" className="space-y-3">
      <h2 id="room-heading" className="text-lg font-semibold">
        Who stands where
      </h2>
      <div className="grid items-center gap-4 rounded-2xl border border-border bg-card p-4 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="relative mx-auto aspect-[4/5] w-full max-w-sm">
          <svg viewBox="0 0 100 125" className="absolute inset-0 h-full w-full" aria-hidden>
            <rect
              x="32"
              y="22"
              width="36"
              height="84"
              rx="4"
              className="fill-muted stroke-border"
            />
            <path
              d="M39 48 Q50 42 61 48 L63 76 Q61 98 57 102 L43 102 Q39 98 37 76 Z"
              className="fill-sky-200 stroke-sky-600/40 dark:fill-sky-900"
            />
            <ellipse
              cx="50"
              cy="33"
              rx="7"
              ry="9"
              fill="#dfae8f"
              stroke="#a8765a"
              strokeWidth=".6"
            />
            <path d="M46.6 41 h6.8 v7 h-6.8 z" fill="#dfae8f" />
            <path d="M50 34 V14" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M50 19 L33 30" stroke="#38bdf8" strokeWidth="1.2" fill="none" />
            <rect x="40" y="111" width="20" height="3" rx="1.5" className="fill-slate-500" />
          </svg>
          {roles.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === active}
              onClick={() => setActive(item.id)}
              className={cn(
                'absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 px-3 py-1.5 text-xs font-semibold shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                item.id === active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-primary/40 bg-card hover:border-primary',
              )}
              style={{ left: `${item.x}%`, top: `${item.y}%` }}
            >
              {item.short}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <h3 className="text-base font-semibold">{role.name}</h3>
          <p className="mt-1 leading-7">{role.task}</p>
        </div>
      </div>
    </section>
  )
}

function Schools() {
  return (
    <section aria-labelledby="schools-heading" className="space-y-3">
      <h2 id="schools-heading" className="text-lg font-semibold">
        The nearly closed airway: two schools
      </h2>
      <div className="grid gap-3 md:grid-cols-2">
        {schools.map(({ id, title, points }) => (
          <div key={id} className="rounded-2xl border border-border bg-card p-4">
            <h3 className="font-semibold">{title}</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="text-sm leading-6">
        <strong>Both agree:</strong> barrel in hand at the head of the bed, no rapid-sequence
        induction, ventilation proven at each step, a turn to the side or prone for a mediastinal
        mass, and ECMO agreed beforehand for the worst airways. The airway has been lost with every
        induction method.
      </p>
    </section>
  )
}

export function SharedAirwayLesson() {
  return (
    <LessonFrame
      course={rigidCourse}
      id="shared-airway"
      plain
      stage={
        <div className="min-h-0 flex-1 space-y-8 overflow-y-auto bg-muted/40 p-4 lg:p-6">
          <Ready />
          <Room />
          <Desaturation />
          <Schools />
        </div>
      }
    >
      <p>
        Two teams work in one airway, and neither can do its part without the other. Settle
        everything on the right before the first drug.
      </p>
      <h2>Anesthesia in one paragraph</h2>
      <p>
        General anesthesia, by vein. Propofol 100–200 mcg/kg/min and remifentanil 0.05–0.5
        mcg/kg/min are typical ranges. In the AQuIRE registry, therapeutic procedures under general
        or deep sedation had fewer complications than those under moderate sedation (odds ratio
        0.42).
      </p>
      <h2>Neuromuscular blockade</h2>
      <p>
        Not essential, and experts differ. It stops cough and movement, holds the cords open and
        improves gas exchange. It also takes away the patient’s own breathing. Decide by the airway:
      </p>
      <ul>
        <li>
          <strong>Usually fine:</strong> the airway is open enough to ventilate, or the narrowing is
          above the chest, where positive pressure helps.
        </li>
        <li>
          <strong>Wait:</strong> critical obstruction or a mediastinal mass, until ventilation is
          proven.
        </li>
        <li>
          <strong>Think twice:</strong> a fistula or tear, where positive pressure leaks into the
          chest.
        </li>
      </ul>
      <p className="text-sm">
        AQuIRE recorded complications in 3.0% with a paralytic and 6.7% without, but the difference
        disappeared after adjustment for the type of anesthesia.
      </p>
      <h2>Protect</h2>
      <ul>
        <li>Clear fluids until 2 hours, solids until 6 to 8 hours before.</li>
        <li>Eyes taped, tooth guard on, loose teeth recorded, dentures out.</li>
        <li>100% oxygen before induction.</li>
        <li>No oil-based lubricant if heat may be used.</li>
        <li>
          <strong>Full stomach:</strong> the barrel has no cuff and does not protect against
          aspiration. Wait if the airway allows it. If not, suppress acid, keep wide suction in
          hand, and plan with anesthesia for a cuffed tube first and the barrel beside it.
        </li>
      </ul>
      <Check
        prompt="Tumor in the mid-trachea leaves a 4 mm lumen. The patient sleeps sitting up and has stridor. Anesthesia proposes propofol and rocuronium together, lying flat, “to give you the best conditions.” What do you say?"
        options={[
          {
            text: 'Agree: the barrel will pass within seconds',
            why: 'If it does not, there is no airway, no breathing and no way back.',
          },
          {
            text: 'Agree, but ask for a larger propofol dose so that the patient does not cough',
            why: 'More drug removes the tone and effort that hold this airway open.',
          },
          {
            text: 'Semi-upright and slow; no paralytic until ventilation is proven',
            why: 'Both schools share this. The barrel is ready to go past the tumor the moment ventilation fails.',
          },
          {
            text: 'Intubate awake with a 7.5 tube, then paralyze',
            why: 'The tube stops above the tumor, or tears it. The narrowing lies below the reach of a normal tube cuff.',
          },
        ]}
        answer={2}
      />
    </LessonFrame>
  )
}
