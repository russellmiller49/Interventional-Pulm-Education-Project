'use client'

import type { Route } from 'next'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocale } from 'next-intl'
import { Building2, ChevronRight, ShieldCheck } from 'lucide-react'

import { Link, useRouter } from '@/i18n/navigation'

import type { CatalogModule } from '../catalog/types'
import { progressLine } from '../progress/compute'
import { useProgress } from '../progress/useProgress'
import { PROGRAM_CONSENT_TEXT, type ProgramDetail } from '../shared'
import { lmsFetch } from '../sync/api'
import { refreshMe, useLmsMe } from '../sync/me'
import { DueChip } from './AssignmentNote'
import { DirectorConsole } from './DirectorConsole'
import { Chip, EmptyNote, LmsPage, Panel, ProgressBar, linkButton } from './primitives'

type Load =
  | { status: 'loading' }
  | { status: 'ready'; detail: ProgramDetail }
  | { status: 'failed'; message: string }

export function ProgramView({
  programId,
  modules,
}: {
  programId: string
  modules: readonly CatalogModule[]
}) {
  const locale = useLocale()
  const router = useRouter()
  const { me } = useLmsMe()
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [leaving, setLeaving] = useState(false)
  const byId = useMemo(() => new Map(modules.map((entry) => [entry.id, entry])), [modules])

  const reload = useCallback(async () => {
    const result = await lmsFetch<ProgramDetail>(`/programs/${programId}`)
    setLoad(
      result.ok
        ? { status: 'ready', detail: result.data }
        : { status: 'failed', message: result.error },
    )
    if (result.ok) void refreshMe()
  }, [programId])

  useEffect(() => {
    void reload()
  }, [reload])

  const assignedIds = useMemo(
    () => (load.status === 'ready' ? load.detail.assignments.map((entry) => entry.moduleId) : []),
    [load],
  )
  const { progress } = useProgress(assignedIds)

  const crumb = (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1.5 text-sm text-muted-foreground"
    >
      <Link
        href={'/programs' as Route}
        className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Programs
      </Link>
      <ChevronRight aria-hidden className="h-3.5 w-3.5" />
      <span className="text-foreground">
        {load.status === 'ready' ? load.detail.program.name : 'Program'}
      </span>
    </nav>
  )

  if (load.status !== 'ready') {
    return (
      <LmsPage>
        {crumb}
        <div className="mt-8 max-w-xl">
          {load.status === 'loading' ? (
            <p className="text-sm text-muted-foreground">Opening the program.</p>
          ) : (
            <EmptyNote
              title="This program could not be opened"
              action={
                <Link href={'/programs' as Route} className={linkButton.secondary}>
                  Back to programs
                </Link>
              }
            >
              {load.message}
            </EmptyNote>
          )}
        </div>
      </LmsPage>
    )
  }

  const { detail } = load
  const { program } = detail
  const isDirector = program.role === 'director' && detail.director

  async function leave() {
    if (
      !window.confirm(
        `Leave ${program.name}? Its directors will stop seeing your progress, and its assignments will leave your home page.`,
      )
    ) {
      return
    }
    setLeaving(true)
    const result = await lmsFetch(`/programs/${program.id}/members/me`, { method: 'DELETE' })
    setLeaving(false)
    if (result.ok) {
      await refreshMe()
      router.push('/programs' as Route)
    }
  }

  return (
    <LmsPage>
      {crumb}
      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={isDirector ? 'primary' : 'neutral'}>
              {isDirector ? <ShieldCheck aria-hidden className="h-3.5 w-3.5" /> : null}
              {isDirector ? 'You direct this program' : 'You are a trainee'}
            </Chip>
            {program.archived ? <Chip tone="warning">Archived</Chip> : null}
            {me?.mode === 'demo' ? <Chip tone="warning">Sample data</Chip> : null}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight md:text-[2.25rem]">
            {program.name}
          </h1>
          {program.institution ? (
            <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Building2 aria-hidden className="h-4 w-4" />
              {program.institution}
            </p>
          ) : null}
        </div>
      </header>

      {isDirector ? (
        <DirectorConsole detail={detail} modules={modules} reload={reload} />
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section aria-labelledby="program-assigned">
            <h2 id="program-assigned" className="text-lg font-semibold tracking-tight">
              Assigned to you
            </h2>
            {detail.assignments.length === 0 ? (
              <div className="mt-4">
                <EmptyNote title="Nothing assigned yet">
                  When your director assigns a module it appears here and on your home page.
                </EmptyNote>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card">
                {detail.assignments.map((assignment) => {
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
                        <span className="min-w-0 flex-1 basis-56">
                          <span className="block text-[15px] font-semibold text-foreground">
                            {entry.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {assignment.stepPolicy === 'required'
                              ? 'Every step required'
                              : 'Skipping allowed'}
                            {assignment.note ? ` · “${assignment.note}”` : ''}
                          </span>
                        </span>
                        <span className="w-40">
                          {state?.kind === 'tracked' ? (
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
            )}
          </section>

          <aside className="space-y-4">
            <Panel as="div" className="space-y-2">
              <h2 className="text-sm font-semibold">What this program can see</h2>
              <p className="text-sm leading-6 text-muted-foreground">{PROGRAM_CONSENT_TEXT}</p>
            </Panel>
            <button
              type="button"
              onClick={leave}
              disabled={leaving}
              className={linkButton.secondary}
            >
              {leaving ? 'Leaving' : 'Leave this program'}
            </button>
          </aside>
        </div>
      )}
    </LmsPage>
  )
}
