'use client'

import type { Route } from 'next'
import { useMemo, useState } from 'react'
import { useLocale } from 'next-intl'
import {
  Check,
  CheckCheck,
  Copy,
  Download,
  ListChecks,
  Minus,
  Plus,
  RefreshCw,
  SkipForward,
  Trash2,
  UserMinus,
} from 'lucide-react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'
import { fellowTrainingLevelOptions } from '@/lib/site-auth/profile-options'

import type { CatalogModule } from '../catalog/types'
import { formatDate, todayIso } from '../plan/dates'
import { formatMinutes } from '../progress/compute'
import { cellFor, cellWords, progressCsv, totalsFor, type MatrixCell } from '../programs/matrix'
import type { ProgramAssignment, ProgramDetail, SharedStepPolicy } from '../shared'
import { lmsFetch } from '../sync/api'
import { AssignForm, StepPolicyChoice } from './AssignForm'
import { DueChip } from './AssignmentNote'
import { FormError, fieldClass } from './ProgramsHome'
import { Chip, EmptyNote, Panel, linkButton } from './primitives'
import { trackTone } from './tones'

const levelLabels = new Map<string, string>(
  fellowTrainingLevelOptions.map((option) => [option.value, option.label]),
)

/** The shared tab panel is a card; these panels lay out their own cards. */
const tabPanel =
  'mt-6 rounded-none border-0 bg-transparent p-0 shadow-none data-[state=inactive]:hidden'

function PolicyMark({ policy }: { policy: SharedStepPolicy }) {
  return policy === 'required' ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
      <ListChecks aria-hidden className="h-3.5 w-3.5" />
      Every step
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <SkipForward aria-hidden className="h-3.5 w-3.5" />
      Skipping allowed
    </span>
  )
}

function Cell({ cell }: { cell: MatrixCell }) {
  if (cell.state === 'not-assigned') {
    return (
      <span className="text-muted-foreground/60">
        <Minus aria-hidden className="h-4 w-4" />
        <span className="sr-only">Not assigned</span>
      </span>
    )
  }
  const tone =
    cell.state === 'met'
      ? 'text-emerald-700 dark:text-emerald-300'
      : cell.overdue
        ? 'text-rose-700 dark:text-rose-300'
        : cell.state === 'not-started'
          ? 'text-muted-foreground'
          : 'text-foreground'
  const bar = cell.state === 'met' ? 'bg-emerald-500' : cell.overdue ? 'bg-rose-500' : 'bg-primary'
  const fraction =
    cell.total > 0 ? Math.min(1, cell.done / cell.total) : cell.state === 'met' ? 1 : 0

  return (
    <span className="block min-w-[7.5rem]">
      <span className={cn('lms-num flex items-center gap-1.5 text-sm font-medium', tone)}>
        {cell.state === 'met' ? <CheckCheck aria-hidden className="h-4 w-4" /> : null}
        {cell.state === 'met'
          ? 'Complete'
          : cell.state === 'not-started'
            ? 'Not started'
            : cell.total > 0
              ? `${cell.done} of ${cell.total}`
              : 'Opened'}
      </span>
      <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted">
        <span
          className={cn('block h-full rounded-full', bar)}
          style={{ width: `${fraction * 100}%` }}
        />
      </span>
      <span className="lms-num mt-1 block text-[11px] text-muted-foreground">
        {cell.state === 'steps-outstanding'
          ? `${cell.done - cell.complete} with steps skipped`
          : cell.overdue
            ? 'Overdue'
            : cell.seconds >= 60
              ? formatMinutes(Math.round(cell.seconds / 60))
              : ' '}
      </span>
      <span className="sr-only">{cellWords[cell.state]}</span>
    </span>
  )
}

interface DirectorConsoleProps {
  readonly detail: ProgramDetail
  readonly modules: readonly CatalogModule[]
  readonly reload: () => Promise<void>
}

export function DirectorConsole({ detail, modules, reload }: DirectorConsoleProps) {
  const locale = useLocale()
  const today = todayIso()
  const director = detail.director!
  const { program, assignments } = detail
  const byId = useMemo(() => new Map(modules.map((entry) => [entry.id, entry])), [modules])
  const [assigning, setAssigning] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState(program.name)
  const [institution, setInstitution] = useState(program.institution ?? '')

  const base = `/programs/${program.id}`
  const assignedIds = useMemo(
    () => new Set(assignments.map((entry) => entry.moduleId)),
    [assignments],
  )
  const titleFor = (moduleId: string) => byId.get(moduleId)?.title ?? moduleId

  async function act(key: string, path: string, method: 'PATCH' | 'DELETE', body?: unknown) {
    setBusy(key)
    setError(null)
    const result = await lmsFetch(path, { method, body })
    if (!result.ok) setError(result.error)
    else await reload()
    setBusy(null)
    return result.ok
  }

  function downloadCsv() {
    const csv = progressCsv({
      trainees: director.trainees,
      assignments,
      progress: director.progress,
      titleFor,
      today,
    })
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${program.name.replace(/[^\w]+/g, '-').toLowerCase()}-progress.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(director.joinCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const joinPanel = (
    <Panel as="div" className="space-y-3">
      <h3 className="text-sm font-semibold">Program code</h3>
      <p className="text-sm leading-6 text-muted-foreground">
        Give this code to your trainees. They enter it under Program, agree to share their progress
        on what you assign, and appear here.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <code className="lms-num rounded-xl border border-border bg-muted/50 px-4 py-2.5 font-mono text-xl font-semibold tracking-[0.2em] text-foreground">
          {director.joinCode}
        </code>
        <button type="button" onClick={copyCode} className={linkButton.secondary}>
          {copied ? (
            <Check aria-hidden className="h-4 w-4 text-primary" />
          ) : (
            <Copy aria-hidden className="h-4 w-4" />
          )}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          disabled={busy === 'rotate'}
          onClick={() => {
            if (
              window.confirm(
                'Replace the code? The current one stops working. Trainees who already joined are not affected.',
              )
            ) {
              void act('rotate', base, 'PATCH', { rotateJoinCode: true })
            }
          }}
          className={linkButton.quiet}
        >
          <RefreshCw aria-hidden className="h-3.5 w-3.5" />
          New code
        </button>
      </div>
    </Panel>
  )

  return (
    <Tabs defaultValue="progress" className="mt-8">
      <TabsList>
        <TabsTrigger value="progress">Progress</TabsTrigger>
        <TabsTrigger value="assignments">
          Assignments{' '}
          <span className="lms-num ms-1.5 text-muted-foreground">{assignments.length}</span>
        </TabsTrigger>
        <TabsTrigger value="trainees">
          Trainees{' '}
          <span className="lms-num ms-1.5 text-muted-foreground">{director.trainees.length}</span>
        </TabsTrigger>
        <TabsTrigger value="settings">Settings</TabsTrigger>
      </TabsList>

      <div className="mt-2">
        <FormError message={error} />
      </div>

      {/* ── Progress ─────────────────────────────────────────────────────────────────── */}
      <TabsContent value="progress" className={cn(tabPanel, 'space-y-6')}>
        {director.trainees.length === 0 ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <EmptyNote title="No trainees yet">
              Share the program code. Each trainee who joins appears here with their progress on the
              modules you assign.
            </EmptyNote>
            {joinPanel}
          </div>
        ) : assignments.length === 0 ? (
          <EmptyNote
            title="Nothing assigned yet"
            action={
              <button
                type="button"
                onClick={() => setAssigning(true)}
                className={linkButton.primary}
              >
                <Plus aria-hidden className="h-4 w-4" />
                Assign modules
              </button>
            }
          >
            You see a trainee’s progress only on the modules this program assigns to them.
          </EmptyNote>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Sections done on each assigned module. You see how far each trainee has got and the
                time spent, never their answers.
              </p>
              <button type="button" onClick={downloadCsv} className={linkButton.secondary}>
                <Download aria-hidden className="h-4 w-4" />
                Export CSV
              </button>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-border/80 bg-card">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border/70 align-bottom">
                    <th
                      scope="col"
                      className="sticky start-0 z-10 bg-card px-4 py-3 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground"
                    >
                      Trainee
                    </th>
                    {assignments.map((assignment) => {
                      const entry = byId.get(assignment.moduleId)
                      const totals = totalsFor(
                        assignment,
                        director.trainees,
                        director.progress,
                        today,
                      )
                      return (
                        <th
                          key={assignment.id}
                          scope="col"
                          className="min-w-[10rem] px-4 py-3 font-normal"
                        >
                          <Link
                            href={`/catalog/${assignment.moduleId}` as Route}
                            className="flex items-center gap-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {entry ? (
                              <span
                                aria-hidden
                                className={cn(
                                  'h-1.5 w-1.5 shrink-0 rounded-full',
                                  trackTone[entry.track].dot,
                                )}
                              />
                            ) : null}
                            {entry?.shortTitle ?? assignment.moduleId}
                          </Link>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <PolicyMark policy={assignment.stepPolicy} />
                          </span>
                          <span className="lms-num mt-1 block text-xs text-muted-foreground">
                            {totals.met} of {totals.assigned} complete
                            {assignment.dueOn
                              ? ` · due ${formatDate(assignment.dueOn, locale, { day: 'numeric', month: 'short' })}`
                              : ''}
                          </span>
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {director.trainees.map((trainee) => (
                    <tr key={trainee.userId} className="align-top">
                      <th scope="row" className="sticky start-0 z-10 bg-card px-4 py-3 font-normal">
                        <span className="block whitespace-nowrap text-sm font-semibold text-foreground">
                          {trainee.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {levelLabels.get(trainee.trainingLevel ?? '') ??
                            trainee.trainingLevel ??
                            ''}
                        </span>
                      </th>
                      {assignments.map((assignment) => (
                        <td key={assignment.id} className="px-4 py-3">
                          <Cell
                            cell={cellFor(assignment, trainee.userId, director.progress, today)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              “Complete” means every section done; for a module assigned with every step required,
              it means every step of every section was done. Progress is reported from each
              trainee’s browser when they are signed in, so a figure can be a few minutes behind.
            </p>
          </>
        )}
      </TabsContent>

      {/* ── Assignments ──────────────────────────────────────────────────────────────── */}
      <TabsContent value="assignments" className={cn(tabPanel, 'space-y-6')}>
        {assigning ? (
          <Panel className="space-y-5">
            <h3 className="text-lg font-semibold tracking-tight">Assign modules</h3>
            <AssignForm
              programId={program.id}
              modules={modules}
              trainees={director.trainees}
              assignedModuleIds={assignedIds}
              defaultStepPolicy={program.defaultStepPolicy}
              today={today}
              onCancel={() => setAssigning(false)}
              onDone={async () => {
                setAssigning(false)
                await reload()
              }}
            />
          </Panel>
        ) : (
          <button type="button" onClick={() => setAssigning(true)} className={linkButton.primary}>
            <Plus aria-hidden className="h-4 w-4" />
            Assign modules
          </button>
        )}

        {assignments.length > 0 ? (
          <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card">
            {assignments.map((assignment) => (
              <AssignmentRow
                key={assignment.id}
                assignment={assignment}
                title={titleFor(assignment.moduleId)}
                supportsSteps={Boolean(byId.get(assignment.moduleId)?.stepPolicy)}
                audience={
                  assignment.traineeIds === null
                    ? 'Every trainee'
                    : `${assignment.traineeIds.length} chosen ${assignment.traineeIds.length === 1 ? 'trainee' : 'trainees'}`
                }
                locale={locale}
                today={today}
                busy={busy === assignment.id}
                onPatch={(patch) =>
                  act(assignment.id, `${base}/assignments/${assignment.id}`, 'PATCH', patch)
                }
                onRemove={() =>
                  act(assignment.id, `${base}/assignments/${assignment.id}`, 'DELETE')
                }
              />
            ))}
          </ul>
        ) : null}
      </TabsContent>

      {/* ── Trainees ─────────────────────────────────────────────────────────────────── */}
      <TabsContent value="trainees" className={tabPanel}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div>
            {director.trainees.length === 0 ? (
              <EmptyNote title="No trainees yet">Share the program code to get started.</EmptyNote>
            ) : (
              <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card">
                {director.trainees.map((trainee) => (
                  <li
                    key={trainee.userId}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground">
                        {trainee.name}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[
                          levelLabels.get(trainee.trainingLevel ?? '') ?? trainee.trainingLevel,
                          trainee.email,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <span className="lms-num text-xs text-muted-foreground">
                      Joined{' '}
                      {formatDate(trainee.joinedAt.slice(0, 10), locale, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      disabled={busy === trainee.userId}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove ${trainee.name} from the program? You will stop seeing their progress.`,
                          )
                        ) {
                          void act(trainee.userId, `${base}/members/${trainee.userId}`, 'DELETE')
                        }
                      }}
                      aria-label={`Remove ${trainee.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <UserMinus aria-hidden className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {joinPanel}
        </div>
      </TabsContent>

      {/* ── Settings ─────────────────────────────────────────────────────────────────── */}
      <TabsContent value="settings" className={cn(tabPanel, 'max-w-2xl space-y-6')}>
        <Panel className="space-y-4">
          <h3 className="text-base font-semibold">Program</h3>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>Name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              className={fieldClass}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>Institution</span>
            <input
              value={institution}
              onChange={(event) => setInstitution(event.target.value)}
              maxLength={160}
              className={fieldClass}
            />
          </label>
          <button
            type="button"
            disabled={busy === 'details' || name.trim().length < 2}
            onClick={() =>
              act('details', base, 'PATCH', { name, institution: institution.trim() || null })
            }
            className={linkButton.secondary}
          >
            Save
          </button>
        </Panel>
        <Panel className="space-y-4">
          <div>
            <h3 className="text-base font-semibold">Steps, by default</h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              What a new assignment starts with. You can still choose for each assignment.
            </p>
          </div>
          <StepPolicyChoice
            name="default-step-policy"
            value={program.defaultStepPolicy}
            onChange={(value) => void act('policy', base, 'PATCH', { defaultStepPolicy: value })}
          />
        </Panel>
        <Panel className="space-y-3">
          <h3 className="text-base font-semibold">Directors</h3>
          <ul className="text-sm text-muted-foreground">
            {director.directors.map((entry) => (
              <li key={entry.userId}>{entry.name}</li>
            ))}
          </ul>
        </Panel>
        <Panel className="space-y-3">
          <h3 className="text-base font-semibold">
            {program.archived ? 'Archived' : 'Archive the program'}
          </h3>
          <p className="text-sm leading-6 text-muted-foreground">
            {program.archived
              ? 'Trainees no longer see this program or its assignments. Restoring it brings them back.'
              : 'Trainees stop seeing the program and its assignments, and the code stops working. Nothing is deleted, and you can restore it.'}
          </p>
          <button
            type="button"
            disabled={busy === 'archive'}
            onClick={() => act('archive', base, 'PATCH', { archived: !program.archived })}
            className={linkButton.secondary}
          >
            {program.archived ? 'Restore the program' : 'Archive'}
          </button>
        </Panel>
      </TabsContent>
    </Tabs>
  )
}

function AssignmentRow({
  assignment,
  title,
  supportsSteps,
  audience,
  locale,
  today,
  busy,
  onPatch,
  onRemove,
}: {
  assignment: ProgramAssignment
  title: string
  supportsSteps: boolean
  audience: string
  locale: string
  today: string
  busy: boolean
  onPatch: (patch: { stepPolicy?: SharedStepPolicy; dueOn?: string | null }) => Promise<boolean>
  onRemove: () => Promise<boolean>
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3.5">
      <span className="min-w-0 flex-1 basis-56">
        <Link
          href={`/catalog/${assignment.moduleId}` as Route}
          className="block truncate text-[15px] font-semibold text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {title}
        </Link>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {audience}
          {assignment.note ? <span>“{assignment.note}”</span> : null}
        </span>
      </span>

      {supportsSteps ? (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="sr-only">Steps for {title}</span>
          <select
            value={assignment.stepPolicy}
            disabled={busy}
            onChange={(event) =>
              void onPatch({ stepPolicy: event.target.value as SharedStepPolicy })
            }
            className={cn(fieldClass, 'h-9 w-44')}
          >
            <option value="open">Skipping allowed</option>
            <option value="required">Every step required</option>
          </select>
        </label>
      ) : (
        <Chip>No steps to require</Chip>
      )}

      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>Due</span>
        <input
          type="date"
          value={assignment.dueOn ?? ''}
          disabled={busy}
          onChange={(event) => void onPatch({ dueOn: event.target.value || null })}
          className={cn(fieldClass, 'lms-num h-9 w-40')}
        />
      </label>
      {assignment.dueOn && assignment.dueOn < today ? (
        <DueChip dueOn={assignment.dueOn} locale={locale} />
      ) : null}

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (
            window.confirm(`Remove the assignment of ${title}? Trainees keep their own progress.`)
          ) {
            void onRemove()
          }
        }}
        aria-label={`Remove the assignment of ${title}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Trash2 aria-hidden className="h-4 w-4" />
      </button>
    </li>
  )
}
