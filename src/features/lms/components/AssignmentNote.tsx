import { CalendarClock, ListChecks } from 'lucide-react'

import { cn } from '@/lib/cn'

import { daysBetween, formatDate, todayIso } from '../plan/dates'
import type { MyAssignment } from '../shared'

/** "Due Fri 12 Dec", with how soon. */
export function dueLabel(dueOn: string, locale: string, today = todayIso()) {
  const days = daysBetween(today, dueOn)
  const date = formatDate(dueOn, locale)
  if (days < 0) return { text: `Was due ${date}`, tone: 'late' as const }
  if (days === 0) return { text: 'Due today', tone: 'soon' as const }
  if (days === 1) return { text: 'Due tomorrow', tone: 'soon' as const }
  if (days <= 7) return { text: `Due ${date}`, tone: 'soon' as const }
  return { text: `Due ${date}`, tone: 'normal' as const }
}

export function DueChip({
  dueOn,
  locale,
  done,
}: {
  dueOn: string | null
  locale: string
  done?: boolean
}) {
  if (!dueOn) return null
  const due = dueLabel(dueOn, locale)
  return (
    <span
      className={cn(
        'lms-num inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium',
        done || due.tone === 'normal'
          ? 'border-border bg-muted/60 text-muted-foreground'
          : due.tone === 'late'
            ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200',
      )}
    >
      <CalendarClock aria-hidden className="h-3 w-3" />
      {due.text}
    </span>
  )
}

/** What a program asked for on this module, said to the learner it is assigned to. */
export function AssignmentNote({
  assignment,
  locale,
  done,
}: {
  assignment: MyAssignment
  locale: string
  done?: boolean
}) {
  return (
    <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="text-sm font-semibold text-foreground">
          Assigned by {assignment.programName}
        </p>
        <DueChip dueOn={assignment.dueOn} locale={locale} done={done} />
      </div>
      {assignment.stepPolicy === 'required' ? (
        <p className="mt-2 flex items-start gap-2 text-sm leading-6 text-foreground">
          <ListChecks aria-hidden className="mt-1 h-4 w-4 shrink-0 text-primary" />
          <span>
            Your program asks you to complete each step, so there is no skipping ahead in this
            module. A wrong answer never holds you back, and your answers are not shared.
          </span>
        </p>
      ) : null}
      {assignment.note ? (
        <p className="mt-2 text-sm leading-6 text-muted-foreground">“{assignment.note}”</p>
      ) : null}
    </div>
  )
}
