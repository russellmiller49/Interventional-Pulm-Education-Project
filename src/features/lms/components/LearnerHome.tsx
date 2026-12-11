'use client'

import type { Route } from 'next'
import { useMemo, useSyncExternalStore } from 'react'
import { useLocale } from 'next-intl'
import { ArrowRight, CalendarCheck, CheckCircle2, Clock3, Compass, Sparkles } from 'lucide-react'

import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { catalogTracks, focusAreas, suggestFocusFromProfile, trackById } from '../catalog/tracks'
import type { CatalogModule, FocusId, LearningPath } from '../catalog/types'
import { formatDate } from '../plan/dates'
import { nextStudyDay, suggestModuleIds } from '../plan/engine'
import { usePlanSchedule } from '../plan/usePlanSchedule'
import { formatMinutes, progressLine } from '../progress/compute'
import type { ModuleProgress } from '../progress/types'
import { useViewer } from '../viewer/useViewer'
import { DueChip } from './AssignmentNote'
import { ModuleCard } from './ModuleCard'
import { EmptyNote, LmsPage, Panel, ProgressBar, SectionHeading, linkButton } from './primitives'
import { trackTone } from './tones'

function greetingFor(hour: number) {
  if (hour < 5) return 'Working late'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

const subscribeNever = () => () => undefined

function byRecent(a: ModuleProgress, b: ModuleProgress) {
  return (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? '')
}

interface LearnerHomeProps {
  readonly modules: readonly CatalogModule[]
  readonly paths: readonly LearningPath[]
  /** A notice carried over from a redirect: a closed course, or an area that needs access. */
  readonly notice?: string | null
}

export function LearnerHome({ modules, paths, notice }: LearnerHomeProps) {
  const locale = useLocale()
  const viewer = useViewer()
  const { plan, schedule, today, progress, assignments, ready } = usePlanSchedule(modules)
  const byId = useMemo(() => new Map(modules.map((entry) => [entry.id, entry])), [modules])
  // The time of day is the browser's; the server renders a neutral greeting.
  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  )
  const now = useMemo(() => (hydrated ? new Date() : null), [hydrated])

  const firstName = viewer.account?.firstName
  const started = Object.values(progress)
    .filter((entry) => entry.status === 'in-progress')
    .sort(byRecent)
  const current = started[0] ? byId.get(started[0].moduleId) : undefined
  const currentProgress = started[0]
  const doneCount = Object.values(progress).filter((entry) => entry.status === 'complete').length

  const profileFocus = useMemo(
    () =>
      suggestFocusFromProfile({
        interests: viewer.account?.profile.interests,
        learningGoals: viewer.account?.profile.learningGoals,
        professionalRole: viewer.account?.profile.professionalRole,
      }),
    [viewer.account],
  )
  const focus: readonly FocusId[] = plan?.focus.length ? plan.focus : profileFocus
  const recommended = useMemo(() => {
    const ids = suggestModuleIds(focus, modules)
    return ids
      .map((id) => byId.get(id))
      .filter((entry): entry is CatalogModule => Boolean(entry))
      .filter((entry) => (progress[entry.id]?.status ?? 'not-started') === 'not-started')
      .slice(0, 3)
  }, [focus, modules, byId, progress])

  const studyDay = schedule ? nextStudyDay(schedule, today) : null
  const isToday = studyDay?.date === today
  const openAssignments = assignments
    .filter((entry) => byId.has(entry.moduleId))
    .sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999'))
  const fresh = ready && started.length === 0 && doneCount === 0 && !plan

  return (
    <LmsPage>
      <header className="flex flex-col gap-2">
        <p className="lms-num text-sm text-muted-foreground" suppressHydrationWarning>
          {now
            ? formatDate(today, locale, { weekday: 'long', day: 'numeric', month: 'long' })
            : ' '}
        </p>
        <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-[2.5rem] md:leading-[1.1]">
          {now ? greetingFor(now.getHours()) : 'Welcome'}
          {firstName ? `, ${firstName}` : ''}
        </h1>
      </header>

      {notice ? (
        <p
          role="status"
          className="mt-6 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100"
        >
          {notice}
        </p>
      ) : null}

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* Continue, or the first step for someone new. */}
        {current && currentProgress ? (
          <Panel
            aria-label="Pick up where you left off"
            className="relative overflow-hidden p-6 sm:p-7"
          >
            <span
              aria-hidden
              className={cn('absolute inset-x-0 top-0 h-1', trackTone[current.track].bar)}
            />
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
              Pick up where you left off
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">{current.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {trackById(current.track).shortTitle}
            </p>
            {currentProgress.kind === 'tracked' ? (
              <div className="mt-5 max-w-lg space-y-2">
                <ProgressBar
                  className="h-2"
                  done={currentProgress.done}
                  opened={currentProgress.opened}
                  total={currentProgress.total}
                  label={progressLine(currentProgress)}
                />
                <p className="lms-num text-sm text-muted-foreground">
                  {progressLine(currentProgress)}
                </p>
              </div>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={(currentProgress.resumeHref || current.path) as Route}
                className={cn(linkButton.primary, 'h-11 px-6 text-[15px]')}
              >
                Continue
                <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
              <Link href={`/catalog/${current.id}` as Route} className={linkButton.quiet}>
                Module outline
              </Link>
            </div>
          </Panel>
        ) : (
          <Panel aria-label="Start here" className="p-6 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
              Start here
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              What are you here to learn?
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted-foreground">
              Choose a focus and the site lines up the modules for it, in an order that builds. You
              can change it at any time.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {focusAreas.map((area) => (
                <li key={area.id}>
                  <Link
                    href={`/plan?focus=${area.id}` as Route}
                    className={cn(
                      'inline-flex items-center rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      profileFocus.includes(area.id)
                        ? 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15'
                        : 'border-border bg-background text-foreground hover:bg-muted',
                    )}
                  >
                    {area.title}
                  </Link>
                </li>
              ))}
            </ul>
            {profileFocus.length > 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Highlighted from the interests in your profile.
              </p>
            ) : null}
          </Panel>
        )}

        {/* Today */}
        <Panel aria-label="Your study plan" className="flex flex-col p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-primary">
              <CalendarCheck aria-hidden className="h-4 w-4" />
              {studyDay && !isToday ? 'Next study day' : 'Today'}
            </p>
            {plan ? (
              <Link href={'/plan' as Route} className={linkButton.quiet}>
                My plan
              </Link>
            ) : null}
          </div>

          {!ready ? (
            <p className="mt-4 text-sm text-muted-foreground">Reading your plan.</p>
          ) : !plan ? (
            <div className="mt-3 flex flex-1 flex-col">
              <h2 className="text-xl font-semibold tracking-tight">No study plan yet</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Say how many minutes you have on which days, and the site lays the modules out and
                tells you when you will finish.
              </p>
              <div className="mt-auto pt-5">
                <Link href={'/plan' as Route} className={linkButton.secondary}>
                  Build a study plan
                </Link>
              </div>
            </div>
          ) : !studyDay ? (
            <div className="mt-3">
              <h2 className="text-xl font-semibold tracking-tight">Nothing left to schedule</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Everything in your plan is done. Add modules to keep going.
              </p>
            </div>
          ) : (
            <div className="mt-3 flex flex-1 flex-col">
              <h2 className="lms-num text-xl font-semibold tracking-tight">
                {isToday
                  ? `${formatMinutes(studyDay.minutes)} planned`
                  : formatDate(studyDay.date, locale)}
              </h2>
              <ul className="mt-3 space-y-2">
                {studyDay.blocks.map((block) => {
                  const entry = byId.get(block.moduleId)
                  if (!entry) return null
                  const state = progress[entry.id]
                  return (
                    <li key={block.moduleId}>
                      <Link
                        href={
                          ((state?.status !== 'not-started' && state?.resumeHref) ||
                            entry.path) as Route
                        }
                        className="group flex items-center gap-3 rounded-xl border border-border/80 bg-background px-3.5 py-2.5 transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'h-8 w-1 shrink-0 rounded-full',
                            trackTone[entry.track].bar,
                          )}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">
                            {entry.shortTitle}
                          </span>
                          <span className="lms-num block text-xs text-muted-foreground">
                            {block.minutes} min{block.finishes ? ' · finishes the module' : ''}
                          </span>
                        </span>
                        <ArrowRight
                          aria-hidden
                          className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none"
                        />
                      </Link>
                    </li>
                  )
                })}
              </ul>
              {schedule?.finishOn ? (
                <p className="lms-num mt-auto pt-4 text-xs text-muted-foreground">
                  At this pace the plan finishes on {formatDate(schedule.finishOn, locale)}.
                </p>
              ) : null}
            </div>
          )}
        </Panel>
      </div>

      {openAssignments.length > 0 ? (
        <section aria-labelledby="home-assigned" className="mt-12">
          <SectionHeading
            id="home-assigned"
            title="Assigned to you"
            detail="From your training program. Your director sees how far you have got, never your answers."
            action={
              <Link href={'/programs' as Route} className={linkButton.quiet}>
                Program
              </Link>
            }
          />
          <ul className="mt-4 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card">
            {openAssignments.map((assignment) => {
              const entry = byId.get(assignment.moduleId)
              if (!entry) return null
              const state = progress[entry.id]
              const complete = state?.status === 'complete'
              return (
                <li key={assignment.id}>
                  <Link
                    href={`/catalog/${entry.id}` as Route}
                    className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span className="min-w-0 flex-1 basis-64">
                      <span className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
                        {complete ? (
                          <CheckCircle2
                            aria-hidden
                            className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                          />
                        ) : null}
                        {entry.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {assignment.programName}
                        {assignment.stepPolicy === 'required' ? ' · every step required' : ''}
                      </span>
                    </span>
                    <span className="w-40">
                      {state && state.kind === 'tracked' ? (
                        <ProgressBar
                          done={state.done}
                          opened={state.opened}
                          total={state.total}
                          label={progressLine(state)}
                          barClassName={complete ? 'bg-emerald-500' : 'bg-primary'}
                        />
                      ) : null}
                      <span className="lms-num mt-1 block text-xs text-muted-foreground">
                        {state ? progressLine(state) : 'Not started'}
                      </span>
                    </span>
                    <DueChip dueOn={assignment.dueOn} locale={locale} done={complete} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {started.length > 1 ? (
        <section aria-labelledby="home-started" className="mt-12">
          <SectionHeading
            id="home-started"
            title="Also in progress"
            action={
              <Link href={'/progress' as Route} className={linkButton.quiet}>
                All progress
              </Link>
            }
          />
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {started.slice(1, 4).map((entry) => {
              const item = byId.get(entry.moduleId)
              return item ? (
                <li key={item.id}>
                  <ModuleCard module={item} progress={entry} />
                </li>
              ) : null
            })}
          </ul>
        </section>
      ) : null}

      {recommended.length > 0 ? (
        <section aria-labelledby="home-recommended" className="mt-12">
          <SectionHeading
            id="home-recommended"
            title={
              <span className="inline-flex items-center gap-2">
                <Sparkles aria-hidden className="h-5 w-5 text-primary" />
                Next for your focus
              </span>
            }
            detail={focus
              .map((id) => focusAreas.find((area) => area.id === id)?.title)
              .filter(Boolean)
              .join(' · ')}
            action={
              <Link href={'/account' as Route} className={linkButton.quiet}>
                Change focus
              </Link>
            }
          />
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recommended.map((entry) => (
              <li key={entry.id}>
                <ModuleCard module={entry} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="home-tracks" className="mt-12">
        <SectionHeading
          id="home-tracks"
          title="Browse by track"
          action={
            <Link href={'/catalog' as Route} className={linkButton.quiet}>
              Whole catalog
              <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {catalogTracks.map((track) => {
            const inTrack = modules.filter((entry) => entry.track === track.id)
            const done = inTrack.filter((entry) => progress[entry.id]?.status === 'complete').length
            return (
              <li key={track.id}>
                <Link
                  href={`/catalog?track=${track.id}` as Route}
                  className="group flex h-full flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      'inline-flex h-9 w-9 items-center justify-center rounded-xl',
                      trackTone[track.id].tint,
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn('h-2.5 w-2.5 rounded-full', trackTone[track.id].dot)}
                    />
                  </span>
                  <h3 className="mt-3 text-[17px] font-semibold tracking-tight group-hover:text-primary">
                    {track.title}
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{track.summary}</p>
                  <p className="lms-num mt-auto pt-4 text-xs text-muted-foreground">
                    {inTrack.length} modules{done > 0 ? ` · ${done} done` : ''}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="home-paths" className="mt-12">
        <SectionHeading
          id="home-paths"
          title={
            <span className="inline-flex items-center gap-2">
              <Compass aria-hidden className="h-5 w-5 text-primary" />
              Learning paths
            </span>
          }
          detail="A recommended order through modules that belong together."
          action={
            <Link href={'/paths' as Route} className={linkButton.quiet}>
              All paths
            </Link>
          }
        />
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {paths.map((path) => {
            const minutes = path.steps.reduce(
              (sum, step) => sum + (byId.get(step.moduleId)?.planMinutes ?? 0),
              0,
            )
            return (
              <li key={path.id}>
                <Link
                  href={`/paths/${path.id}` as Route}
                  className="group flex items-center justify-between gap-4 rounded-xl border border-border/80 bg-card px-4 py-3.5 transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-foreground">
                      {path.title}
                    </span>
                    <span className="lms-num inline-flex items-center gap-1 text-xs text-muted-foreground">
                      {path.steps.length} modules ·
                      <Clock3 aria-hidden className="h-3 w-3" />
                      about {formatMinutes(minutes)}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden
                    className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none"
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {fresh ? (
        <div className="mt-12">
          <EmptyNote title="Your progress will collect here">
            Open any module and this page starts keeping your place: what you were last on, what is
            planned for today, and what your program has assigned.
          </EmptyNote>
        </div>
      ) : null}
    </LmsPage>
  )
}
