import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/** Notes and readings: in the corner of a stage, or above it on a phone, where they would hide the tumor. */
export function StageNotes({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'pointer-events-none order-first flex flex-col items-start gap-2 p-2 md:absolute md:left-3 md:top-3 md:z-[2] md:max-w-[min(70%,25rem)] md:p-0',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function StageText({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <p className="rounded-xl bg-slate-950/80 px-3 py-2 text-sm leading-5 text-slate-100">
      {title && <strong className="block text-cyan-200">{title}</strong>}
      {children}
    </p>
  )
}

export type Tone = 'plain' | 'good' | 'thin' | 'bad'

const TONES: Record<Tone, string> = {
  plain: 'text-slate-50',
  good: 'text-emerald-300',
  thin: 'text-amber-300',
  bad: 'text-rose-300',
}

export function Readings({
  items,
  label = 'Readings',
}: {
  items: { label: string; value: string; tone?: Tone }[]
  label?: string
}) {
  return (
    <dl aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map(({ label: name, value, tone = 'plain' }) => (
        <div key={name} className="rounded-lg bg-slate-950/80 px-2.5 py-1.5">
          <dt className="text-xs leading-4 text-slate-300">{name}</dt>
          <dd className={cn('text-sm font-semibold tabular-nums leading-5', TONES[tone])}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Color for a margin: living tumor, under 5 mm, or 5 mm and more. */
export const marginTone = (mm: number): Tone => (mm < 0 ? 'bad' : mm < 5 ? 'thin' : 'good')
export const marginText = (mm: number) => (mm < 0 ? 'Tumor uncovered' : `${mm.toFixed(0)} mm`)
