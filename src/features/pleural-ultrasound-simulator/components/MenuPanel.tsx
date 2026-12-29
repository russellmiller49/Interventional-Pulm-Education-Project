'use client'

import { Check } from 'lucide-react'

import { cn } from '@/lib/cn'

import { CASES } from '../content/cases'
import { LESSONS } from '../content/lessons'
import { PATIENTS } from '../content/patients'
import type { Lesson, PatientId } from '../content/types'
import { progress } from '../state/progress'
import { useStore } from '../state/store'
import { Segmented } from './controls'

export type MenuTab = 'lessons' | 'patients' | 'free'

const TABS: readonly { value: MenuTab; label: string }[] = [
  { value: 'lessons', label: 'Lessons' },
  { value: 'patients', label: 'Patients' },
  { value: 'free', label: 'Free scan' },
]

const LEAD: Record<MenuTab, string> = {
  lessons: 'Six short lessons, from holding the probe to guiding a needle.',
  patients: 'Eight patients. Scan each one, decide what it is, and choose what to do.',
  free: 'Pick a patient and scan. Turn on Names to label the image.',
}

export function MenuPanel({
  tab,
  onTab,
  onOpen,
  patient,
  onPatient,
}: {
  tab: MenuTab
  onTab: (tab: MenuTab) => void
  onOpen: (activity: Lesson) => void
  patient: PatientId
  onPatient: (id: PatientId) => void
}) {
  const { finished } = useStore(progress)
  const list: readonly Lesson[] = tab === 'lessons' ? LESSONS : CASES
  const row =
    'flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-start transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
  return (
    <section aria-label="Choose what to do" className="flex h-full min-h-0 flex-col">
      <header className="space-y-3 border-b border-border px-4 py-3">
        <Segmented label="Choose what to do" value={tab} options={TABS} onChange={onTab} />
        <p className="text-sm leading-relaxed text-muted-foreground">{LEAD[tab]}</p>
      </header>
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
        {tab === 'free'
          ? Object.values(PATIENTS).map(({ id, label, position }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={patient === id}
                  onClick={() => onPatient(id)}
                  className={cn(row, patient === id && 'bg-muted font-medium')}
                >
                  <span className="min-w-0 flex-1 text-[15px] leading-snug">{label}</span>
                  <span className="shrink-0 text-sm font-normal capitalize text-muted-foreground">
                    {position}
                  </span>
                </button>
              </li>
            ))
          : list.map((activity, i) => {
              const over = finished.includes(activity.id)
              return (
                <li key={activity.id}>
                  <button type="button" onClick={() => onOpen(activity)} className={row}>
                    <span
                      className={cn(
                        'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums',
                        over ? 'bg-emerald-600 text-white' : 'bg-primary/10 text-primary',
                      )}
                    >
                      {over ? <Check className="h-3.5 w-3.5" aria-label="Finished" /> : i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] font-medium leading-snug">
                        {activity.title}
                      </span>
                      <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                        {describe(activity, over)}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
      </ul>
    </section>
  )
}

/** Lessons say what they teach. Patients keep their diagnosis until it has been worked out. */
function describe(activity: Lesson, finished: boolean): string {
  if (!('stem' in activity)) return activity.aim
  const { diagnosis, stem } = activity as (typeof CASES)[number]
  return finished ? diagnosis : `${stem.split('. ')[0]}.`.replace('..', '.')
}
