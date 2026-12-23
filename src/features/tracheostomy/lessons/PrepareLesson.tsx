'use client'

import { Check as CheckIcon, TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import { cn } from '@/lib/cn'

import { chartItems, roles } from '../content/preparation'
import { Check } from './Check'
import { LessonFrame } from './LessonFrame'

function Chart() {
  const [calls, setCalls] = useState<Record<string, boolean>>({})
  const done = Object.keys(calls).length
  const agreed = chartItems.filter(({ id, stop }) => calls[id] === stop).length
  return (
    <section aria-labelledby="chart-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="chart-heading" className="text-lg font-semibold">
          Chart review: go, or fix first?
        </h2>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {done === chartItems.length
            ? `You agreed with ${agreed} of ${chartItems.length}`
            : `${done} of ${chartItems.length} reviewed`}
        </p>
      </div>
      <ul className="grid gap-2 xl:grid-cols-2">
        {chartItems.map((item) => {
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

function Room() {
  const [active, setActive] = useState(roles[0].id)
  const role = roles.find(({ id }) => id === active) ?? roles[0]
  return (
    <section aria-labelledby="room-heading" className="space-y-3">
      <h2 id="room-heading" className="text-lg font-semibold">
        Who stands where
      </h2>
      <div className="grid items-center gap-4 rounded-2xl border border-border bg-card p-4 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div className="relative mx-auto aspect-[4/5] w-full max-w-sm">
          <svg viewBox="0 0 100 125" className="absolute inset-0 h-full w-full" aria-hidden>
            <rect
              x="33"
              y="17"
              width="34"
              height="98"
              rx="4"
              className="fill-muted stroke-border"
            />
            <rect
              x="37"
              y="20"
              width="26"
              height="15"
              rx="4"
              className="fill-background stroke-border"
            />
            {/* Shoulder roll, body, head tipped back */}
            <rect x="36" y="42" width="28" height="4.5" rx="2.2" className="fill-sky-500/50" />
            <path
              d="M39 46 Q50 40 61 46 L63 74 Q61 108 57 112 L43 112 Q39 108 37 74 Z"
              className="fill-sky-200 stroke-sky-600/40 dark:fill-sky-900"
            />
            <ellipse
              cx="50"
              cy="29.5"
              rx="7"
              ry="9"
              fill="#dfae8f"
              stroke="#a8765a"
              strokeWidth="0.6"
            />
            <path d="M46.6 37.5 h6.8 v6 h-6.8 z" fill="#dfae8f" />
            <circle cx="50" cy="40.6" r="1.6" className="fill-rose-500" />
            <path d="M50 27 C49 20 48 17 49 12" fill="none" stroke="#475569" strokeWidth="1.3" />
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

export function PrepareLesson() {
  return (
    <LessonFrame
      id="prepare"
      plain
      stage={
        <div className="min-h-0 flex-1 space-y-8 overflow-y-auto bg-muted/40 p-4 lg:p-6">
          <Chart />
          <Room />
        </div>
      }
    >
      <p>
        Most of what goes wrong was visible before the first cut. Review the chart, then set the
        room so that nobody has to look for anything.
      </p>
      <h2>Position</h2>
      <ol>
        <li>
          Roll behind the shoulders, head supported, neck extended. It lifts the trachea and brings
          more of it above the sternum.
        </li>
        <li>Head of the bed up a little if the blood pressure allows: less venous bleeding.</li>
        <li>
          Mark the thyroid notch, cricoid and sternal notch. Scan with the neck already extended.
        </li>
        <li>Chlorhexidine and a full drape.</li>
      </ol>
      <h2>Say aloud before you start</h2>
      <ul>
        <li>Tube type and size, and the one below it. Is the cuff tested?</li>
        <li>How hard was the last intubation, and who will redo it?</li>
        <li>What do we do if the tube comes out, or if there is no CO₂?</li>
        <li>At what saturation do we stop?</li>
      </ul>
      <Check
        prompt="The last laryngoscopy was a grade 4 view and took a bougie and three attempts. The neck itself is ideal. What changes most?"
        options={[
          {
            text: 'Nothing: the tracheostomy will solve the airway problem',
            why: 'Only once it is in. In between, the tube is pulled back to the cords and held by hand.',
          },
          {
            text: 'Do the pull-back over a bronchoscope with a second airway plan open and an experienced person holding the tube, or do it in the operating room',
            why: 'If the tube slips out you may not get it back from above. A difficult airway is a relative contraindication to the bedside route because of this one step.',
          },
          {
            text: 'Leave the tube where it is and puncture below its cuff',
            why: 'In its usual place the tube runs past rings 2 to 3, so the needle would go into the tube or the top of its cuff.',
          },
          {
            text: 'Extubate to a supraglottic airway at the start',
            why: 'That gives up the secured tube at the beginning in the patient least likely to be reintubated.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
