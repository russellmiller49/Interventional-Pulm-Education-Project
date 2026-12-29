'use client'

import type { Route } from 'next'
import { useMemo } from 'react'
import { useLocale } from 'next-intl'
import { CheckCircle2, Printer } from 'lucide-react'

import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { catalogTracks } from '../catalog/tracks'
import type { CatalogModule } from '../catalog/types'
import { formatMinutes, progressLine } from '../progress/compute'
import type { ModuleProgress } from '../progress/types'
import { useProgress } from '../progress/useProgress'
import { useLmsMe } from '../sync/me'
import { useIsGuest, useViewer } from '../viewer/useViewer'
import { GuestMyLearning, MyLearningTabs } from './MyLearning'
import { EmptyNote, LmsPage, PageHeading, Panel, ProgressBar, linkButton } from './primitives'
import { trackTone } from './tones'

function formatWhen(iso: string | null, locale: string) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <p className="lms-num mt-2 text-3xl font-semibold tracking-tight text-foreground">{value}</p>
      {detail ? <p className="lms-num mt-1 text-xs text-muted-foreground">{detail}</p> : null}
    </div>
  )
}

const statusWords: Readonly<Record<ModuleProgress['status'], string>> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  complete: 'Done',
}

export function ProgressView({ modules }: { modules: readonly CatalogModule[] }) {
  return useIsGuest() ? <GuestMyLearning view="progress" /> : <LearnerProgress modules={modules} />
}

function LearnerProgress({ modules }: { modules: readonly CatalogModule[] }) {
  const locale = useLocale()
  const viewer = useViewer()
  const { me } = useLmsMe()
  const { progress, ready } = useProgress(useMemo(() => modules.map((m) => m.id), [modules]))

  const touched = modules.filter(
    (entry) => (progress[entry.id]?.status ?? 'not-started') !== 'not-started',
  )
  const done = touched.filter((entry) => progress[entry.id]?.status === 'complete')
  const unitsDone = touched.reduce((sum, entry) => sum + (progress[entry.id]?.done ?? 0), 0)
  const unitsComplete = touched.reduce((sum, entry) => sum + (progress[entry.id]?.complete ?? 0), 0)
  const seconds = touched.reduce((sum, entry) => sum + (progress[entry.id]?.seconds ?? 0), 0)
  const saved = me && me.mode !== 'local'

  return (
    <LmsPage>
      <div className="print:hidden">
        <MyLearningTabs />
        <PageHeading
          title="What you have worked through"
          lead="Sections opened and finished, module by module. Nothing here is a score: the modules are for learning, and your answers are not kept."
          actions={
            touched.length > 0 ? (
              <button type="button" onClick={() => window.print()} className={linkButton.secondary}>
                <Printer aria-hidden className="h-4 w-4" />
                Print completion record
              </button>
            ) : null
          }
        />
      </div>

      {/* The printed record: a plain statement of what was completed. */}
      <header className="hidden print:block">
        <p className="text-sm">interventionalpulm.com</p>
        <h1 className="mt-1 text-2xl font-semibold">Completion record</h1>
        <p className="mt-1 text-sm">
          {viewer.account?.displayName ?? 'Learner'}
          {viewer.account?.email ? ` · ${viewer.account.email}` : ''} · printed{' '}
          {formatWhen(new Date().toISOString(), locale)}
        </p>
        <p className="mt-3 text-xs">
          A record of self-directed study on interactive educational modules: which sections were
          worked through, and when. It records completion of study, not procedural competence,
          supervised experience or assessment.
        </p>
      </header>

      {!ready ? (
        <p className="mt-10 text-sm text-muted-foreground">Reading this browser’s records.</p>
      ) : touched.length === 0 ? (
        <div className="mt-10">
          <EmptyNote
            title="Nothing started yet"
            action={
              <Link href={'/catalog' as Route} className={linkButton.primary}>
                Browse the modules
              </Link>
            }
          >
            Open a module and your place in it is kept here.
          </EmptyNote>
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
            <Stat
              label="Modules started"
              value={String(touched.length)}
              detail={`of ${modules.length} in the catalog`}
            />
            <Stat label="Modules done" value={String(done.length)} />
            <Stat
              label="Sections done"
              value={String(unitsDone)}
              detail={unitsComplete > 0 ? `${unitsComplete} with every step done` : undefined}
            />
            <Stat
              label="Time on screen"
              value={seconds >= 60 ? formatMinutes(Math.round(seconds / 60)) : '< 1 min'}
              detail="Counted while a module is visible"
            />
          </div>

          <div className="mt-10 space-y-10">
            {catalogTracks.map((track) => {
              const rows = touched.filter((entry) => entry.track === track.id)
              if (rows.length === 0) return null
              return (
                <section key={track.id} aria-labelledby={`progress-${track.id}`}>
                  <h2
                    id={`progress-${track.id}`}
                    className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"
                  >
                    <span
                      aria-hidden
                      className={cn('h-2 w-2 rounded-full print:hidden', trackTone[track.id].dot)}
                    />
                    {track.title}
                  </h2>
                  <div className="mt-3 overflow-x-auto rounded-2xl border border-border/80 bg-card print:rounded-none print:border-0">
                    <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border/70 text-xs uppercase tracking-[0.06em] text-muted-foreground">
                          <th scope="col" className="px-4 py-3 font-semibold">
                            Module
                          </th>
                          <th scope="col" className="px-4 py-3 font-semibold">
                            Progress
                          </th>
                          <th scope="col" className="px-4 py-3 font-semibold">
                            Every step done
                          </th>
                          <th scope="col" className="px-4 py-3 font-semibold">
                            Time
                          </th>
                          <th scope="col" className="px-4 py-3 font-semibold">
                            Last worked on
                          </th>
                        </tr>
                      </thead>
                      <tbody className="lms-num divide-y divide-border/60">
                        {rows.map((entry) => {
                          const state = progress[entry.id]
                          const complete = state.status === 'complete'
                          return (
                            <tr key={entry.id}>
                              <th scope="row" className="px-4 py-3 font-medium">
                                <Link
                                  href={`/catalog/${entry.id}` as Route}
                                  className="inline-flex items-center gap-2 text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {complete ? (
                                    <CheckCircle2
                                      aria-hidden
                                      className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                                    />
                                  ) : null}
                                  {entry.title}
                                </Link>
                                <span className="sr-only"> — {statusWords[state.status]}</span>
                              </th>
                              <td className="px-4 py-3">
                                {state.kind === 'tracked' ? (
                                  <ProgressBar
                                    className="mb-1.5 w-40 print:hidden"
                                    done={state.done}
                                    opened={state.opened}
                                    total={state.total}
                                    label={progressLine(state)}
                                    barClassName={complete ? 'bg-emerald-500' : 'bg-primary'}
                                  />
                                ) : null}
                                <span className="text-muted-foreground">{progressLine(state)}</span>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {state.kind === 'tracked'
                                  ? `${state.complete} of ${state.total}`
                                  : '—'}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {state.seconds >= 60
                                  ? formatMinutes(Math.round(state.seconds / 60))
                                  : '—'}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {formatWhen(state.lastActivityAt, locale)}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )
            })}
          </div>
        </>
      )}

      <Panel as="aside" className="mt-12 max-w-3xl space-y-3 print:hidden">
        <h2 className="text-base font-semibold">What is recorded, and who can see it</h2>
        <ul className="list-disc space-y-1.5 ps-5 text-sm leading-6 text-muted-foreground">
          <li>
            For each module: which sections you opened and finished, whether every step in a section
            was done, the time the module was on screen, and the dates.
          </li>
          <li>Never your answers, choices or how you did on a question. There are no scores.</li>
          <li>
            {saved
              ? 'It is kept in this browser and saved to your account, so it follows you to another device.'
              : 'It is kept in this browser. Sign in with an account to carry it to another device.'}
          </li>
          <li>
            If you join a training program, its directors see this summary for the modules the
            program assigns to you, and for nothing else. Leaving the program stops that.
          </li>
        </ul>
      </Panel>
    </LmsPage>
  )
}
