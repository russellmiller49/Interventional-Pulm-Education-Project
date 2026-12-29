'use client'

import type { Route } from 'next'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useLocale } from 'next-intl'
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  Download,
  Lock,
  Plus,
  TriangleAlert,
  X,
} from 'lucide-react'

import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { catalogTracks, focusAreas, suggestFocusFromProfile } from '../catalog/tracks'
import type { CatalogModule, FocusId } from '../catalog/types'
import { WEEKDAY_SHORT, formatDate, isIsoDate } from '../plan/dates'
import {
  buildSchedule,
  clampMinutesPerDay,
  defaultPlan,
  groupByWeek,
  remainingMinutes,
  suggestModuleIds,
} from '../plan/engine'
import { buildIcs } from '../plan/ics'
import type { StudyPlan } from '../plan/types'
import { MAX_MINUTES_PER_DAY, MIN_MINUTES_PER_DAY } from '../plan/types'
import { planWork, usePlanSchedule } from '../plan/usePlanSchedule'
import { formatMinutes } from '../progress/compute'
import { useIsGuest, useViewer } from '../viewer/useViewer'
import { DueChip } from './AssignmentNote'
import { GuestMyLearning, MyLearningTabs } from './MyLearning'
import { LmsPage, PageHeading, Panel, linkButton } from './primitives'
import { trackTone } from './tones'

const minutePresets = [15, 20, 30, 45, 60, 90] as const
// Monday first, as a working week reads.
const weekdayOrder = [1, 2, 3, 4, 5, 6, 0] as const

function StepHeading({ step, title, detail }: { step: number; title: string; detail?: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="lms-num mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
        {step}
      </span>
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {detail ? <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{detail}</p> : null}
      </div>
    </div>
  )
}

const toggleClass = (selected: boolean) =>
  cn(
    'inline-flex items-center justify-center rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    selected
      ? 'border-primary/40 bg-primary/10 text-primary'
      : 'border-border bg-background text-foreground hover:bg-muted',
  )

const fieldClass =
  'h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/40'

export function PlanView({ modules }: { modules: readonly CatalogModule[] }) {
  return useIsGuest() ? <GuestMyLearning view="plan" /> : <StudyPlanEditor modules={modules} />
}

function StudyPlanEditor({ modules }: { modules: readonly CatalogModule[] }) {
  const locale = useLocale()
  const params = useSearchParams()
  const viewer = useViewer()
  const { plan: saved, ready, today, progress, assignments, save } = usePlanSchedule(modules)
  const byId = useMemo(() => new Map(modules.map((entry) => [entry.id, entry])), [modules])

  // What the learner has changed since the plan was last saved; null means nothing.
  const [edited, setEdited] = useState<StudyPlan | null>(null)
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [toAdd, setToAdd] = useState('')

  // The starting point: the saved plan; with none, the focus in the address or in the profile.
  const askedFocus = params.get('focus')
  const initial = useMemo(() => {
    if (!ready || viewer.status === 'loading') return null
    if (saved) return saved
    const focusIds = focusAreas.map((area) => area.id)
    const focus: FocusId[] = focusIds.includes(askedFocus as FocusId)
      ? [askedFocus as FocusId]
      : suggestFocusFromProfile({
          interests: viewer.account?.profile.interests,
          learningGoals: viewer.account?.profile.learningGoals,
          professionalRole: viewer.account?.profile.professionalRole,
        }).slice(0, 2)
    return { ...defaultPlan(today, focus), moduleIds: suggestModuleIds(focus, modules) }
  }, [ready, saved, askedFocus, viewer, today, modules])

  const draft = edited ?? initial
  const dirty = edited !== null || (!saved && Boolean(initial?.moduleIds.length))

  function change(patch: Partial<StudyPlan>) {
    if (!draft) return
    setEdited({ ...draft, ...patch })
    setSaving('idle')
  }

  const assignedIds = useMemo(
    () => new Set(assignments.map((entry) => entry.moduleId)),
    [assignments],
  )
  const work = useMemo(
    () =>
      planWork({
        planModuleIds: draft?.moduleIds ?? [],
        assignments,
        modules: byId,
        progress,
      }),
    [draft, assignments, byId, progress],
  )
  const schedule = useMemo(
    () =>
      draft
        ? buildSchedule({ plan: draft, work, from: draft.startOn > today ? draft.startOn : today })
        : null,
    [draft, work, today],
  )

  if (!draft || !schedule) {
    return (
      <LmsPage>
        <MyLearningTabs />
        <PageHeading title="Your study plan" />
        <p className="mt-8 text-sm text-muted-foreground">Reading your plan.</p>
      </LmsPage>
    )
  }

  const queue = draft.moduleIds.filter((id) => byId.has(id) && !assignedIds.has(id))
  const available = modules.filter(
    (entry) => !draft.moduleIds.includes(entry.id) && !assignedIds.has(entry.id),
  )
  const suggested = suggestModuleIds(draft.focus, modules).filter(
    (id) => !draft.moduleIds.includes(id) && !assignedIds.has(id),
  )
  const weeks = groupByWeek(schedule.days)
  const studyDaysPerWeek = draft.studyDays.length
  const minutesLeft = (id: string) => {
    const entry = byId.get(id)
    return entry ? remainingMinutes(entry.planMinutes, progress[id]) : 0
  }

  function toggleFocus(id: FocusId) {
    const focus = draft!.focus.includes(id)
      ? draft!.focus.filter((value) => value !== id)
      : [...draft!.focus, id]
    // An untouched plan follows the focus; once edited, the modules are the learner's own list.
    change(
      saved || queue.length > 0
        ? { focus }
        : { focus, moduleIds: suggestModuleIds(focus, modules) },
    )
  }

  function move(id: string, by: -1 | 1) {
    const ids = [...draft!.moduleIds]
    const from = ids.indexOf(id)
    const order = queue
    const neighbour = order[order.indexOf(id) + by]
    if (from < 0 || !neighbour) return
    const to = ids.indexOf(neighbour)
    ;[ids[from], ids[to]] = [ids[to], ids[from]]
    change({ moduleIds: ids })
  }

  async function onSave() {
    setSaving('saving')
    setSaveError(null)
    const result = await save(draft!)
    setSaving(result.ok ? 'saved' : 'failed')
    if (result.ok) setEdited(null)
    else setSaveError(result.error ?? 'Saved in this browser, but not to your account.')
  }

  function downloadCalendar() {
    const text = buildIcs({
      days: schedule!.days,
      titleFor: (id) => byId.get(id)?.shortTitle ?? id,
      stamp: new Date(),
    })
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'study-plan.ics'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <LmsPage>
      <MyLearningTabs />
      <PageHeading
        title="Your study plan"
        lead="Choose what to work through and how much time you have. The schedule is laid out from today and re-laid whenever you open it, so a missed day only moves the finish date."
      />

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel className="space-y-4">
            <StepHeading
              step={1}
              title="Your focus"
              detail="What you are here to learn. It decides which modules are suggested."
            />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Focus areas">
              {focusAreas.map((area) => {
                const selected = draft.focus.includes(area.id)
                return (
                  <button
                    key={area.id}
                    type="button"
                    aria-pressed={selected}
                    title={area.summary}
                    onClick={() => toggleFocus(area.id)}
                    className={toggleClass(selected)}
                  >
                    {selected ? <Check aria-hidden className="me-1.5 h-3.5 w-3.5" /> : null}
                    {area.title}
                  </button>
                )
              })}
            </div>
          </Panel>

          <Panel className="space-y-4">
            <StepHeading
              step={2}
              title="Modules, in order"
              detail="Worked through from the top. Anything your program assigns is scheduled first, by due date."
            />

            {assignments.length > 0 ? (
              <ul className="space-y-2">
                {assignments.map((assignment) => {
                  const entry = byId.get(assignment.moduleId)
                  if (!entry) return null
                  const left = minutesLeft(entry.id)
                  return (
                    <li
                      key={assignment.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5"
                    >
                      <Lock aria-hidden className="h-4 w-4 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{entry.title}</span>
                        <span className="lms-num block text-xs text-muted-foreground">
                          Assigned by {assignment.programName} ·{' '}
                          {left > 0 ? `${formatMinutes(left)} left` : 'done'}
                        </span>
                      </span>
                      <DueChip dueOn={assignment.dueOn} locale={locale} done={left === 0} />
                    </li>
                  )
                })}
              </ul>
            ) : null}

            {queue.length > 0 ? (
              <ol className="space-y-2">
                {queue.map((id, index) => {
                  const entry = byId.get(id)!
                  const left = minutesLeft(id)
                  return (
                    <li
                      key={id}
                      className="flex items-center gap-3 rounded-xl border border-border/80 bg-background px-3.5 py-2.5"
                    >
                      <span
                        aria-hidden
                        className={cn('h-8 w-1 shrink-0 rounded-full', trackTone[entry.track].bar)}
                      />
                      <span className="min-w-0 flex-1">
                        <Link
                          href={`/catalog/${entry.id}` as Route}
                          className="block truncate text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {entry.title}
                        </Link>
                        <span className="lms-num block text-xs text-muted-foreground">
                          {left > 0 ? `${formatMinutes(left)} left` : 'Done'}
                          {schedule.moduleFinishOn[id]
                            ? ` · finishes ${formatDate(schedule.moduleFinishOn[id], locale)}`
                            : ''}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center">
                        <button
                          type="button"
                          onClick={() => move(id, -1)}
                          disabled={index === 0}
                          aria-label={`Move ${entry.shortTitle} earlier`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
                        >
                          <ArrowUp aria-hidden className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(id, 1)}
                          disabled={index === queue.length - 1}
                          aria-label={`Move ${entry.shortTitle} later`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
                        >
                          <ArrowDown aria-hidden className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            change({ moduleIds: draft.moduleIds.filter((value) => value !== id) })
                          }
                          aria-label={`Remove ${entry.shortTitle} from the plan`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <X aria-hidden className="h-4 w-4" />
                        </button>
                      </span>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">
                No modules of your own yet. Choose a focus above, or add one below.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="sr-only" htmlFor="plan-add-module">
                Add a module
              </label>
              <select
                id="plan-add-module"
                value={toAdd}
                onChange={(event) => setToAdd(event.target.value)}
                className={cn(fieldClass, 'min-w-0 flex-1 basis-56')}
              >
                <option value="">Add a module…</option>
                {catalogTracks.map((track) => {
                  const options = available.filter((entry) => entry.track === track.id)
                  if (options.length === 0) return null
                  return (
                    <optgroup key={track.id} label={track.shortTitle}>
                      {options.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.title}
                        </option>
                      ))}
                    </optgroup>
                  )
                })}
              </select>
              <button
                type="button"
                disabled={!toAdd}
                onClick={() => {
                  change({ moduleIds: [...draft.moduleIds, toAdd] })
                  setToAdd('')
                }}
                className={linkButton.secondary}
              >
                <Plus aria-hidden className="h-4 w-4" />
                Add
              </button>
              {suggested.length > 0 ? (
                <button
                  type="button"
                  onClick={() => change({ moduleIds: [...draft.moduleIds, ...suggested] })}
                  className={linkButton.quiet}
                >
                  Add the {suggested.length} suggested for your focus
                </button>
              ) : null}
            </div>
          </Panel>

          <Panel className="space-y-5">
            <StepHeading step={3} title="Your time" />
            <fieldset>
              <legend className="text-sm font-medium text-foreground">
                Minutes on a study day
              </legend>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {minutePresets.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    aria-pressed={draft.minutesPerDay === minutes}
                    onClick={() => change({ minutesPerDay: minutes })}
                    className={cn(toggleClass(draft.minutesPerDay === minutes), 'lms-num')}
                  >
                    {minutes}
                  </button>
                ))}
                <label className="ms-1 inline-flex items-center gap-2 text-sm text-muted-foreground">
                  or
                  <input
                    type="number"
                    inputMode="numeric"
                    min={MIN_MINUTES_PER_DAY}
                    max={MAX_MINUTES_PER_DAY}
                    step={5}
                    value={draft.minutesPerDay}
                    onChange={(event) =>
                      change({ minutesPerDay: clampMinutesPerDay(Number(event.target.value)) })
                    }
                    aria-label="Minutes on a study day"
                    className={cn(fieldClass, 'lms-num w-20')}
                  />
                  min
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-medium text-foreground">Study days</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {weekdayOrder.map((day) => {
                  const selected = draft.studyDays.includes(day)
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        change({
                          studyDays: selected
                            ? draft.studyDays.filter((value) => value !== day)
                            : [...draft.studyDays, day].sort(),
                        })
                      }
                      className={cn(toggleClass(selected), 'w-14')}
                    >
                      {WEEKDAY_SHORT[day]}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-5">
              <label className="space-y-1.5 text-sm font-medium text-foreground">
                <span className="block">Start on</span>
                <input
                  type="date"
                  value={draft.startOn}
                  onChange={(event) =>
                    isIsoDate(event.target.value) && change({ startOn: event.target.value })
                  }
                  className={cn(fieldClass, 'lms-num')}
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-foreground">
                <span className="block">
                  Finish by <span className="font-normal text-muted-foreground">(optional)</span>
                </span>
                <span className="flex items-center gap-2">
                  <input
                    type="date"
                    value={draft.targetOn ?? ''}
                    min={today}
                    onChange={(event) =>
                      change({
                        targetOn: isIsoDate(event.target.value) ? event.target.value : null,
                      })
                    }
                    className={cn(fieldClass, 'lms-num')}
                  />
                  {draft.targetOn ? (
                    <button
                      type="button"
                      onClick={() => change({ targetOn: null })}
                      className={linkButton.quiet}
                    >
                      Clear
                    </button>
                  ) : null}
                </span>
              </label>
            </div>
          </Panel>

          <section aria-labelledby="plan-schedule" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="plan-schedule" className="text-lg font-semibold tracking-tight">
                The schedule
              </h2>
              {schedule.days.length > 0 ? (
                <button type="button" onClick={downloadCalendar} className={linkButton.quiet}>
                  <Download aria-hidden className="h-4 w-4" />
                  Add to my calendar (.ics)
                </button>
              ) : null}
            </div>
            {weeks.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
                {studyDaysPerWeek === 0
                  ? 'Choose at least one study day to see a schedule.'
                  : 'Nothing to schedule: add a module, or everything in the plan is done.'}
              </p>
            ) : (
              <ol className="space-y-3">
                {weeks.slice(0, 8).map((week) => (
                  <li
                    key={week.weekOf}
                    className="overflow-hidden rounded-2xl border border-border/80 bg-card"
                  >
                    <p className="lms-num flex items-center justify-between border-b border-border/70 bg-muted/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                      <span>
                        Week of{' '}
                        {formatDate(week.weekOf, locale, { day: 'numeric', month: 'short' })}
                      </span>
                      <span>{formatMinutes(week.minutes)}</span>
                    </p>
                    <ul className="divide-y divide-border/60">
                      {week.days.map((day) => (
                        <li key={day.date} className="flex gap-4 px-4 py-2.5">
                          <span
                            className={cn(
                              'lms-num w-24 shrink-0 text-sm',
                              day.date === today
                                ? 'font-semibold text-primary'
                                : 'text-muted-foreground',
                            )}
                          >
                            {day.date === today ? 'Today' : formatDate(day.date, locale)}
                          </span>
                          <span className="min-w-0 flex-1 space-y-0.5">
                            {day.blocks.map((block) => (
                              <span
                                key={block.moduleId}
                                className="flex items-center gap-2 text-sm"
                              >
                                <span
                                  aria-hidden
                                  className={cn(
                                    'h-1.5 w-1.5 shrink-0 rounded-full',
                                    trackTone[byId.get(block.moduleId)?.track ?? 'bronchoscopy']
                                      .dot,
                                  )}
                                />
                                <span className="truncate text-foreground">
                                  {byId.get(block.moduleId)?.shortTitle}
                                </span>
                                <span className="lms-num shrink-0 text-xs text-muted-foreground">
                                  {block.minutes} min{block.finishes ? ' · done' : ''}
                                </span>
                              </span>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
            {weeks.length > 8 ? (
              <p className="lms-num text-sm text-muted-foreground">
                And {weeks.length - 8} more {weeks.length - 8 === 1 ? 'week' : 'weeks'} after that.
              </p>
            ) : null}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Panel as="div" className="space-y-5">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-primary">
                <CalendarDays aria-hidden className="h-4 w-4" />
                At this pace
              </p>
              <p className="lms-num mt-2 text-2xl font-semibold tracking-tight" role="status">
                {schedule.totalMinutes === 0
                  ? 'Nothing left to do'
                  : schedule.finishOn
                    ? `Done by ${formatDate(schedule.finishOn, locale, { day: 'numeric', month: 'long' })}`
                    : studyDaysPerWeek === 0
                      ? 'No study days chosen'
                      : 'More than a year away'}
              </p>
              {schedule.truncated && studyDaysPerWeek > 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Add minutes or study days, or take a module out, to bring it within a year.
                </p>
              ) : null}
            </div>

            <dl className="lms-num grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Left to do</dt>
                <dd className="mt-0.5 font-semibold">{formatMinutes(schedule.totalMinutes)}</dd>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Each week</dt>
                <dd className="mt-0.5 font-semibold">
                  {formatMinutes(draft.minutesPerDay * studyDaysPerWeek)}
                </dd>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Modules</dt>
                <dd className="mt-0.5 font-semibold">{work.length}</dd>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Study days</dt>
                <dd className="mt-0.5 font-semibold">{schedule.days.length}</dd>
              </div>
            </dl>

            {draft.targetOn && schedule.totalMinutes > 0 ? (
              schedule.meetsTarget ? (
                <p className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200">
                  <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                  On pace to finish by {formatDate(draft.targetOn, locale)}.
                </p>
              ) : (
                <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-100">
                  <p className="flex items-start gap-2">
                    <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      This pace finishes after {formatDate(draft.targetOn, locale)}.
                      {schedule.minutesPerDayForTarget
                        ? ` About ${schedule.minutesPerDayForTarget} minutes on each study day would make it.`
                        : ' There are no study days before then.'}
                    </span>
                  </p>
                  {schedule.minutesPerDayForTarget &&
                  schedule.minutesPerDayForTarget <= MAX_MINUTES_PER_DAY ? (
                    <button
                      type="button"
                      onClick={() => change({ minutesPerDay: schedule.minutesPerDayForTarget! })}
                      className="font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Use {schedule.minutesPerDayForTarget} minutes a day
                    </button>
                  ) : null}
                </div>
              )
            ) : null}

            {schedule.lateModuleIds.length > 0 ? (
              <p className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-800 dark:text-rose-200">
                <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  At this pace, assigned work finishes after its due date:{' '}
                  {schedule.lateModuleIds
                    .map((id) => byId.get(id)?.shortTitle)
                    .filter(Boolean)
                    .join(', ')}
                  .
                </span>
              </p>
            ) : null}

            <div className="space-y-2 border-t border-border/70 pt-4">
              <button
                type="button"
                onClick={onSave}
                disabled={saving === 'saving' || (!dirty && Boolean(saved))}
                className={cn(linkButton.primary, 'w-full')}
              >
                {saving === 'saving' ? 'Saving' : saved ? 'Save changes' : 'Save my plan'}
              </button>
              <p className="min-h-5 text-center text-xs text-muted-foreground" role="status">
                {saving === 'saved'
                  ? 'Saved.'
                  : saving === 'failed'
                    ? saveError
                    : dirty
                      ? 'Not saved yet.'
                      : saved
                        ? 'Your plan is saved.'
                        : ''}
              </p>
            </div>
          </Panel>
        </aside>
      </div>
    </LmsPage>
  )
}
