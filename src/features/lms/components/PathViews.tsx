'use client'

import type { Route } from 'next'
import { useMemo } from 'react'
import { ArrowRight, Check, ChevronRight, Clock3 } from 'lucide-react'

import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { focusById } from '../catalog/tracks'
import type { CatalogModule, LearningPath } from '../catalog/types'
import { defaultPlan } from '../plan/engine'
import { todayIso } from '../plan/dates'
import { useStudyPlan } from '../plan/store'
import { formatMinutes, progressLine } from '../progress/compute'
import type { ProgressMap } from '../progress/types'
import { useIsGuest } from '../viewer/useViewer'
import { useProgress } from '../progress/useProgress'
import { moduleTimeLabel } from './ModuleCard'
import { SignupLink } from './FreeAccount'
import { Chip, LmsPage, PageHeading, ProgressBar, linkButton } from './primitives'
import { formatMeta, trackTone } from './tones'

const NO_PROGRESS: ProgressMap = {}

function pathNumbers(path: LearningPath, byId: Map<string, CatalogModule>, progress: ProgressMap) {
  const modules = path.steps.flatMap((step) => {
    const entry = byId.get(step.moduleId)
    return entry ? [entry] : []
  })
  return {
    modules,
    minutes: modules.reduce((sum, entry) => sum + entry.planMinutes, 0),
    done: modules.filter((entry) => progress[entry.id]?.status === 'complete').length,
    started: modules.filter(
      (entry) => (progress[entry.id]?.status ?? 'not-started') !== 'not-started',
    ).length,
  }
}

export function PathsIndex({
  paths,
  modules,
}: {
  paths: readonly LearningPath[]
  modules: readonly CatalogModule[]
}) {
  const byId = useMemo(() => new Map(modules.map((entry) => [entry.id, entry])), [modules])
  const guest = useIsGuest()
  const { progress: held, ready } = useProgress(useMemo(() => modules.map((m) => m.id), [modules]))
  // A guest's page shows the path itself; what they have finished comes with an account.
  const progress = guest ? NO_PROGRESS : held

  return (
    <LmsPage>
      <PageHeading
        eyebrow="Learning paths"
        title="A recommended order, when you want one"
        lead="Each path lines up the modules that belong together and says why each comes where it does. A path locks nothing: open any module at any time."
      />
      <ul className="mt-10 grid gap-5 lg:grid-cols-2">
        {paths.map((path) => {
          const numbers = pathNumbers(path, byId, ready ? progress : {})
          return (
            <li key={path.id}>
              <Link
                href={`/paths/${path.id}` as Route}
                className="group flex h-full flex-col rounded-2xl border border-border/80 bg-card p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-xl font-semibold tracking-tight group-hover:text-primary">
                    {path.title}
                  </h2>
                  <ArrowRight
                    aria-hidden
                    className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none"
                  />
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{path.summary}</p>
                <ol className="mt-5 flex flex-wrap items-center gap-x-1.5 gap-y-2">
                  {numbers.modules.map((entry, index) => (
                    <li key={entry.id} className="flex items-center gap-1.5">
                      {index > 0 ? (
                        <ChevronRight aria-hidden className="h-3 w-3 text-muted-foreground/60" />
                      ) : null}
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
                          progress[entry.id]?.status === 'complete'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-border bg-muted/50 text-foreground',
                        )}
                      >
                        {progress[entry.id]?.status === 'complete' ? (
                          <Check aria-hidden className="h-3 w-3" />
                        ) : (
                          <span
                            aria-hidden
                            className={cn('h-1.5 w-1.5 rounded-full', trackTone[entry.track].dot)}
                          />
                        )}
                        {entry.shortTitle}
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="mt-auto pt-6">
                  <ProgressBar
                    done={numbers.done}
                    opened={numbers.started}
                    total={numbers.modules.length}
                    label={`${numbers.done} of ${numbers.modules.length} modules done`}
                  />
                  <p className="lms-num mt-2 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                    <span>{numbers.modules.length} modules</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock3 aria-hidden className="h-3.5 w-3.5" />
                      about {formatMinutes(numbers.minutes)}
                    </span>
                    {numbers.started > 0 ? (
                      <span className="font-medium text-foreground">
                        {numbers.done} of {numbers.modules.length} done
                      </span>
                    ) : null}
                  </p>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </LmsPage>
  )
}

export function PathDetail({
  path,
  modules,
}: {
  path: LearningPath
  modules: readonly CatalogModule[]
}) {
  const byId = useMemo(() => new Map(modules.map((entry) => [entry.id, entry])), [modules])
  const ids = useMemo(() => path.steps.map((step) => step.moduleId), [path])
  const guest = useIsGuest()
  const { progress: held, ready } = useProgress(ids)
  // A guest's page shows the path itself; what they have finished comes with an account.
  const progress = guest ? NO_PROGRESS : held
  const { plan, save } = useStudyPlan()
  const numbers = pathNumbers(path, byId, ready ? progress : {})
  const next = numbers.modules.find((entry) => progress[entry.id]?.status !== 'complete')
  const allInPlan = ids.every((id) => plan?.moduleIds.includes(id))

  async function addToPlan() {
    const base = plan ?? defaultPlan(todayIso(), path.focus)
    await save({ ...base, moduleIds: [...new Set([...base.moduleIds, ...ids])] })
  }

  return (
    <LmsPage>
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-sm text-muted-foreground"
      >
        <Link
          href={'/paths' as Route}
          className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Learning paths
        </Link>
        <ChevronRight aria-hidden className="h-3.5 w-3.5" />
        <span className="text-foreground">{path.title}</span>
      </nav>

      <div className="mt-4">
        <PageHeading
          title={path.title}
          lead={path.summary}
          actions={
            <>
              {next ? (
                <Link
                  href={
                    ((progress[next.id]?.status !== 'not-started' &&
                      progress[next.id]?.resumeHref) ||
                      next.path) as Route
                  }
                  className={linkButton.primary}
                >
                  {numbers.started > 0 ? 'Continue the path' : 'Start the path'}
                  <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              ) : null}
              {guest ? (
                <SignupLink
                  placement="path"
                  next={`/paths/${path.id}`}
                  className={linkButton.secondary}
                >
                  Track this path with a free account
                </SignupLink>
              ) : (
                <button
                  type="button"
                  onClick={addToPlan}
                  disabled={allInPlan}
                  className={linkButton.secondary}
                >
                  {allInPlan ? (
                    <>
                      <Check aria-hidden className="h-4 w-4 text-primary" />
                      In my plan
                    </>
                  ) : (
                    'Add the path to my plan'
                  )}
                </button>
              )}
            </>
          }
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Chip>For: {path.audience}</Chip>
        <Chip className="lms-num">
          <Clock3 aria-hidden className="h-3.5 w-3.5" />
          about {formatMinutes(numbers.minutes)}
        </Chip>
        {path.focus.map((id) => (
          <Chip key={id} tone="primary">
            {focusById(id)?.title ?? id}
          </Chip>
        ))}
      </div>

      <ol className="mt-10 max-w-4xl">
        {path.steps.map((step, index) => {
          const entry = byId.get(step.moduleId)
          if (!entry) return null
          const state = ready ? progress[entry.id] : undefined
          const complete = state?.status === 'complete'
          const FormatIcon = formatMeta[entry.format].icon
          return (
            <li key={step.moduleId} className="relative flex gap-5 pb-6 last:pb-0">
              {index < path.steps.length - 1 ? (
                <span
                  aria-hidden
                  className="absolute bottom-0 start-[17px] top-10 w-px bg-border"
                />
              ) : null}
              <span
                className={cn(
                  'lms-num relative z-10 mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                  complete
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-border bg-card text-foreground',
                )}
              >
                {complete ? <Check aria-hidden className="h-4 w-4" /> : index + 1}
                <span className="sr-only">{complete ? `Step ${index + 1}, done` : ''}</span>
              </span>
              <Link
                href={`/catalog/${entry.id}` as Route}
                className="group min-w-0 flex-1 rounded-2xl border border-border/80 bg-card p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="text-lg font-semibold tracking-tight group-hover:text-primary">
                    {entry.title}
                  </h2>
                  <span className="lms-num inline-flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <FormatIcon aria-hidden className="h-3.5 w-3.5" />
                      {formatMeta[entry.format].label}
                    </span>
                    <span>{moduleTimeLabel(entry)}</span>
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-foreground">{step.why}</p>
                {state && state.status !== 'not-started' ? (
                  <p
                    className={cn(
                      'lms-num mt-3 text-xs font-medium',
                      complete ? 'text-emerald-700 dark:text-emerald-300' : 'text-primary',
                    )}
                  >
                    {progressLine(state)}
                  </p>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ol>
    </LmsPage>
  )
}
