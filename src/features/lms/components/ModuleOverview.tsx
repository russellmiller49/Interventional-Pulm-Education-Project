'use client'

import type { Route } from 'next'
import { useLocale } from 'next-intl'
import {
  ArrowRight,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDot,
  Clock3,
  MonitorSmartphone,
} from 'lucide-react'

import type { Challenge } from '@/features/module-beta/challenges/catalog'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { trackById } from '../catalog/tracks'
import type { CatalogModule, LearningPath } from '../catalog/types'
import { defaultPlan } from '../plan/engine'
import { todayIso } from '../plan/dates'
import { useStudyPlan } from '../plan/store'
import { setModuleMarkedDone } from '../progress/activity'
import { formatMinutes, progressLine } from '../progress/compute'
import type { UnitProgress } from '../progress/types'
import { useModuleProgress } from '../progress/useProgress'
import { useLmsMe } from '../sync/me'
import { useIsGuest } from '../viewer/useViewer'
import { AssignmentNote } from './AssignmentNote'
import { ChallengeCard } from './ChallengeCard'
import { FreeAccountNote } from './FreeAccount'
import { ModuleCard, moduleTimeLabel } from './ModuleCard'
import { Chip, LmsPage, Panel, ProgressBar, ProgressRing, linkButton } from './primitives'
import { formatMeta, levelLabel, trackTone } from './tones'

function UnitMark({ state }: { state: UnitProgress['state'] }) {
  if (state === 'complete') {
    return (
      <CheckCircle2
        aria-hidden
        className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400"
      />
    )
  }
  if (state === 'done') return <Check aria-hidden className="h-[18px] w-[18px] text-primary" />
  if (state === 'opened')
    return <CircleDot aria-hidden className="h-[18px] w-[18px] text-primary/70" />
  return <Circle aria-hidden className="h-[18px] w-[18px] text-muted-foreground/40" />
}

const unitStateWords: Readonly<Record<UnitProgress['state'], string>> = {
  new: 'Not opened',
  opened: 'Opened',
  done: 'Done',
  complete: 'Every step done',
}

interface ModuleOverviewProps {
  readonly module: CatalogModule
  readonly related: readonly CatalogModule[]
  readonly paths: readonly LearningPath[]
  readonly challenges: readonly Challenge[]
}

export function ModuleOverview({ module, related, paths, challenges }: ModuleOverviewProps) {
  const locale = useLocale()
  const guest = useIsGuest()
  const { progress, ready, refresh } = useModuleProgress(module.id)
  const { me } = useLmsMe()
  const { plan, save } = useStudyPlan()
  const track = trackById(module.track)
  const tone = trackTone[module.track]
  const format = formatMeta[module.format]
  const FormatIcon = format.icon

  const assignments = (me?.assignments ?? []).filter((entry) => entry.moduleId === module.id)
  const status = progress?.status ?? 'not-started'
  const startHref = (status !== 'not-started' && progress?.resumeHref) || module.path
  const startLabel =
    status === 'complete' ? 'Open again' : status === 'in-progress' ? 'Continue' : 'Start'
  const inPlan = plan?.moduleIds.includes(module.id) ?? false

  async function togglePlan() {
    const base = plan ?? defaultPlan(todayIso())
    await save({
      ...base,
      moduleIds: inPlan
        ? base.moduleIds.filter((id) => id !== module.id)
        : [...base.moduleIds, module.id],
    })
  }

  return (
    <LmsPage>
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-sm text-muted-foreground"
      >
        <Link
          href={'/catalog' as Route}
          className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Modules
        </Link>
        <ChevronRight aria-hidden className="h-3.5 w-3.5" />
        <Link
          href={`/catalog?track=${track.id}` as Route}
          className="inline-flex items-center gap-1.5 rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
          {track.shortTitle}
        </Link>
      </nav>

      <header className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="space-y-4">
          <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-[2.5rem] md:leading-[1.1]">
            {module.title}
          </h1>
          <p className="max-w-3xl text-pretty text-lg leading-8 text-muted-foreground">
            {module.summary}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Chip>
              <FormatIcon aria-hidden className="h-3.5 w-3.5" />
              {format.label}
            </Chip>
            <Chip>{levelLabel[module.level]}</Chip>
            <Chip className="lms-num">
              <Clock3 aria-hidden className="h-3.5 w-3.5" />
              {moduleTimeLabel(module)}
            </Chip>
            {module.requirement ? (
              <Chip>
                <MonitorSmartphone aria-hidden className="h-3.5 w-3.5" />
                {module.requirement}
              </Chip>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={startHref as Route}
              className={cn(linkButton.primary, 'h-11 px-6 text-[15px]')}
            >
              {startLabel}
              <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
            {guest ? null : (
              <button
                type="button"
                onClick={togglePlan}
                aria-pressed={inPlan}
                className={cn(linkButton.secondary, 'h-11')}
              >
                {inPlan ? (
                  <Check aria-hidden className="h-4 w-4 text-primary" />
                ) : (
                  <CalendarPlus aria-hidden className="h-4 w-4" />
                )}
                {inPlan ? 'In my plan' : 'Add to my plan'}
              </button>
            )}
            {!guest && ready && progress?.kind === 'visit' ? (
              <button
                type="button"
                aria-pressed={progress.markedDone}
                onClick={() => {
                  setModuleMarkedDone(module.id, !progress.markedDone)
                  refresh()
                }}
                className={cn(linkButton.secondary, 'h-11')}
              >
                {progress.markedDone ? (
                  <CheckCircle2 aria-hidden className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Circle aria-hidden className="h-4 w-4" />
                )}
                {progress.markedDone ? 'Marked done' : 'Mark as done'}
              </button>
            ) : null}
          </div>
        </div>

        {guest ? (
          <FreeAccountNote placement="module" title="Track this module">
            You can start now without signing up. A free account keeps your place, shows what you
            have finished and adds the module to a study plan.
          </FreeAccountNote>
        ) : (
          <Panel as="aside" aria-label="Your progress" className="space-y-4">
            <div className="flex items-center gap-4">
              <ProgressRing percent={ready ? (progress?.percent ?? 0) : 0} size={64} stroke={6}>
                {ready ? `${progress?.percent ?? 0}%` : '–'}
              </ProgressRing>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Your progress</p>
                <p className="lms-num text-sm text-muted-foreground">
                  {ready && progress ? progressLine(progress) : 'Reading this browser’s record'}
                </p>
              </div>
            </div>
            {ready && progress?.kind === 'tracked' && progress.status !== 'not-started' ? (
              <dl className="lms-num grid grid-cols-3 gap-2 border-t border-border/70 pt-4 text-center">
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Opened
                  </dt>
                  <dd className="text-base font-semibold">{progress.opened}</dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Done
                  </dt>
                  <dd className="text-base font-semibold">{progress.done}</dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Every step
                  </dt>
                  <dd className="text-base font-semibold">{progress.complete}</dd>
                </div>
              </dl>
            ) : null}
            <p className="border-t border-border/70 pt-3 text-xs leading-5 text-muted-foreground">
              Kept for you: which {progress?.noun || 'parts'} you opened and finished, and whether
              every step was done. Never your answers.{' '}
              <Link
                href={'/progress' as Route}
                className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                What is recorded
              </Link>
            </p>
            {ready && progress && progress.seconds >= 60 ? (
              <p className="lms-num text-xs text-muted-foreground">
                About {formatMinutes(Math.round(progress.seconds / 60))} on screen in this browser.
              </p>
            ) : null}
          </Panel>
        )}
      </header>

      {assignments.length > 0 ? (
        <div className="mt-8 space-y-3">
          {assignments.map((assignment) => (
            <AssignmentNote
              key={assignment.id}
              assignment={assignment}
              locale={locale}
              done={status === 'complete'}
            />
          ))}
        </div>
      ) : null}

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-10">
          {ready && progress?.kind === 'tracked' && progress.units.length > 0 ? (
            <section aria-labelledby="module-outline">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 id="module-outline" className="text-xl font-semibold tracking-tight">
                  Outline
                </h2>
                <p className="lms-num text-sm text-muted-foreground">
                  {guest ? `${progress.total} ${progress.noun}` : progressLine(progress)}
                </p>
              </div>
              {guest ? null : (
                <ProgressBar
                  className="mt-3"
                  done={progress.done}
                  opened={progress.opened}
                  total={progress.total}
                  label={progressLine(progress)}
                />
              )}
              <ol className="mt-4 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card">
                {progress.units.map((unit, index) => {
                  const row = (
                    <>
                      <span className="lms-num w-6 shrink-0 text-right text-sm text-muted-foreground">
                        {index + 1}
                      </span>
                      {guest ? null : <UnitMark state={unit.state} />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium text-foreground">
                          {unit.title}
                        </span>
                        {guest ? null : (
                          <span className="block text-xs text-muted-foreground">
                            {unitStateWords[unit.state]}
                            {unit.undoneSteps
                              ? ` · ${unit.undoneSteps} ${unit.undoneSteps === 1 ? 'step' : 'steps'} left undone`
                              : ''}
                          </span>
                        )}
                      </span>
                      {unit.minutes ? (
                        <span className="lms-num shrink-0 text-xs text-muted-foreground">
                          {unit.minutes} min
                        </span>
                      ) : null}
                    </>
                  )
                  return (
                    <li key={unit.id}>
                      {unit.href ? (
                        <Link
                          href={unit.href as Route}
                          className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                        >
                          {row}
                          <ChevronRight
                            aria-hidden
                            className="h-4 w-4 shrink-0 text-muted-foreground"
                          />
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 px-4 py-3">{row}</div>
                      )}
                    </li>
                  )
                })}
              </ol>
              {!guest && progress.total > progress.units.length ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {progress.total} {progress.noun} in all; the ones you have marked are listed.
                </p>
              ) : null}
            </section>
          ) : null}

          {module.parts.length > 0 ? (
            <section aria-labelledby="module-parts">
              <h2 id="module-parts" className="text-xl font-semibold tracking-tight">
                Go straight to
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {module.parts.map((part) => (
                  <li key={part.href}>
                    <Link
                      href={part.href as Route}
                      className="group flex items-center justify-between rounded-xl border border-border/80 bg-card px-4 py-3 text-[15px] font-medium transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {part.label}
                      <ArrowRight
                        aria-hidden
                        className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {challenges.length > 0 ? (
            <section aria-labelledby="module-challenges">
              <h2 id="module-challenges" className="text-xl font-semibold tracking-tight">
                Five minutes? Try a quick challenge from this module
              </h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {challenges.map((item) => (
                  <li key={item.slug}>
                    <ChallengeCard item={item} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {related.length > 0 ? (
            <section aria-labelledby="module-related">
              <h2 id="module-related" className="text-xl font-semibold tracking-tight">
                More in {track.shortTitle}
              </h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {related.map((entry) => (
                  <li key={entry.id}>
                    <ModuleCard module={entry} showTrack={false} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="space-y-6">
          {module.audience ? (
            <Panel as="div" className="space-y-1.5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Written for
              </h2>
              <p className="text-sm leading-6 text-foreground">{module.audience}</p>
            </Panel>
          ) : null}
          <Panel as="div" className="space-y-1.5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Time
            </h2>
            <p className="lms-num text-sm leading-6 text-foreground">
              {module.minutes
                ? `${formatMinutes(module.minutes)} to go through once${module.minutesBasis ? ` (${module.minutesBasis})` : ''}.`
                : `Open-ended. A study plan sets aside ${formatMinutes(module.planMinutes)} for a session.`}
            </p>
          </Panel>
          {paths.length > 0 ? (
            <Panel as="div" className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Part of
              </h2>
              <ul className="space-y-1">
                {paths.map((path) => {
                  const step = path.steps.findIndex((entry) => entry.moduleId === module.id) + 1
                  return (
                    <li key={path.id}>
                      <Link
                        href={`/paths/${path.id}` as Route}
                        className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {path.title}
                        <span className="lms-num shrink-0 text-xs font-normal text-muted-foreground">
                          Step {step} of {path.steps.length}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          ) : null}
        </aside>
      </div>
    </LmsPage>
  )
}
