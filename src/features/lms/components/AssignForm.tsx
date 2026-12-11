'use client'

import { useMemo, useState } from 'react'
import { ListChecks, SkipForward } from 'lucide-react'

import { cn } from '@/lib/cn'

import { learningPaths } from '../catalog/paths'
import { catalogTracks } from '../catalog/tracks'
import type { CatalogModule } from '../catalog/types'
import type { RosterTrainee, SharedStepPolicy } from '../shared'
import { lmsFetch } from '../sync/api'
import { FormError, fieldClass } from './ProgramsHome'
import { linkButton } from './primitives'
import { trackTone } from './tones'

/** The skip-or-require choice, in the director's words. */
export function StepPolicyChoice({
  value,
  onChange,
  name,
}: {
  value: SharedStepPolicy
  onChange: (value: SharedStepPolicy) => void
  name: string
}) {
  const options = [
    {
      value: 'open' as const,
      icon: SkipForward,
      title: 'Allow skipping',
      detail:
        'How the modules work for everyone else: a trainee may continue past a question or task without doing it.',
    },
    {
      value: 'required' as const,
      icon: ListChecks,
      title: 'Require every step',
      detail:
        'A trainee must attempt each question and task before continuing. A wrong answer never blocks them, and answers are never shown to you.',
    },
  ]
  return (
    <div role="radiogroup" aria-label="Steps" className="grid gap-3 sm:grid-cols-2">
      {options.map((option) => {
        const Icon = option.icon
        const selected = value === option.value
        return (
          <label
            key={option.value}
            className={cn(
              'flex cursor-pointer gap-3 rounded-xl border p-3.5 transition-colors focus-within:ring-2 focus-within:ring-ring',
              selected ? 'border-primary/50 bg-primary/5' : 'border-border hover:bg-muted/50',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            <Icon
              aria-hidden
              className={cn(
                'mt-0.5 h-5 w-5 shrink-0',
                selected ? 'text-primary' : 'text-muted-foreground',
              )}
            />
            <span>
              <span className="block text-sm font-semibold text-foreground">{option.title}</span>
              <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                {option.detail}
              </span>
            </span>
          </label>
        )
      })}
    </div>
  )
}

interface AssignFormProps {
  readonly programId: string
  readonly modules: readonly CatalogModule[]
  readonly trainees: readonly RosterTrainee[]
  readonly assignedModuleIds: ReadonlySet<string>
  readonly defaultStepPolicy: SharedStepPolicy
  readonly today: string
  readonly onDone: () => void
  readonly onCancel: () => void
}

export function AssignForm({
  programId,
  modules,
  trainees,
  assignedModuleIds,
  defaultStepPolicy,
  today,
  onDone,
  onCancel,
}: AssignFormProps) {
  const [picked, setPicked] = useState<readonly string[]>([])
  const [stepPolicy, setStepPolicy] = useState<SharedStepPolicy>(defaultStepPolicy)
  const [dueOn, setDueOn] = useState('')
  const [note, setNote] = useState('')
  const [everyone, setEveryone] = useState(true)
  const [who, setWho] = useState<readonly string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const byId = useMemo(() => new Map(modules.map((entry) => [entry.id, entry])), [modules])
  const noSteps = picked.filter((id) => !byId.get(id)?.stepPolicy)

  function toggle(id: string) {
    setPicked((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    )
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const result = await lmsFetch(`/programs/${programId}/assignments`, {
      method: 'POST',
      body: {
        moduleIds: picked,
        stepPolicy,
        dueOn: dueOn || null,
        ...(note.trim() ? { note } : {}),
        traineeIds: everyone ? null : who,
      },
    })
    setBusy(false)
    if (!result.ok) return setError(result.error)
    onDone()
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-foreground">1. Modules</legend>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Add a whole path:</span>
          {learningPaths.map((path) => (
            <button
              key={path.id}
              type="button"
              onClick={() =>
                setPicked((current) => [
                  ...new Set([
                    ...current,
                    ...path.steps
                      .map((step) => step.moduleId)
                      .filter((id) => !assignedModuleIds.has(id)),
                  ]),
                ])
              }
              className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {path.title}
            </button>
          ))}
        </div>
        <div className="grid max-h-80 gap-x-6 gap-y-4 overflow-y-auto rounded-xl border border-border/80 bg-background p-4 sm:grid-cols-2">
          {catalogTracks.map((track) => (
            <div key={track.id}>
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                <span
                  aria-hidden
                  className={cn('h-1.5 w-1.5 rounded-full', trackTone[track.id].dot)}
                />
                {track.shortTitle}
              </p>
              <ul className="mt-1.5 space-y-0.5">
                {modules
                  .filter((entry) => entry.track === track.id)
                  .map((entry) => {
                    const already = assignedModuleIds.has(entry.id)
                    return (
                      <li key={entry.id}>
                        <label
                          className={cn(
                            '-mx-1.5 flex items-center gap-2.5 rounded-md px-1.5 py-1 text-sm',
                            already ? 'text-muted-foreground' : 'cursor-pointer hover:bg-muted',
                          )}
                        >
                          <input
                            type="checkbox"
                            disabled={already}
                            checked={already || picked.includes(entry.id)}
                            onChange={() => toggle(entry.id)}
                            className="h-4 w-4 shrink-0 rounded border-border accent-[hsl(var(--primary))]"
                          />
                          <span className="min-w-0 flex-1 truncate">{entry.shortTitle}</span>
                          {already ? <span className="shrink-0 text-xs">assigned</span> : null}
                        </label>
                      </li>
                    )
                  })}
              </ul>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-foreground">2. Steps</legend>
        <StepPolicyChoice value={stepPolicy} onChange={setStepPolicy} name="assign-step-policy" />
        {stepPolicy === 'required' && noSteps.length > 0 ? (
          <p className="text-xs leading-5 text-muted-foreground">
            {noSteps.map((id) => byId.get(id)?.shortTitle).join(', ')}{' '}
            {noSteps.length === 1 ? 'has' : 'have'} no steps to require (a simulator or a
            reference), and will be assigned with skipping allowed.
          </p>
        ) : null}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-foreground">3. Who and when</legend>
        <div className="flex flex-wrap gap-2">
          {[
            { value: true, label: `Every trainee (${trainees.length}), and any who join later` },
            { value: false, label: 'Chosen trainees' },
          ].map((option) => (
            <button
              key={String(option.value)}
              type="button"
              aria-pressed={everyone === option.value}
              onClick={() => setEveryone(option.value)}
              className={cn(
                'rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                everyone === option.value
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border text-foreground hover:bg-muted',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        {!everyone ? (
          <ul className="grid gap-1 rounded-xl border border-border/80 bg-background p-3 sm:grid-cols-2">
            {trainees.length === 0 ? (
              <li className="text-sm text-muted-foreground">No trainees have joined yet.</li>
            ) : (
              trainees.map((trainee) => (
                <li key={trainee.userId}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1 text-sm hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={who.includes(trainee.userId)}
                      onChange={() =>
                        setWho((current) =>
                          current.includes(trainee.userId)
                            ? current.filter((id) => id !== trainee.userId)
                            : [...current, trainee.userId],
                        )
                      }
                      className="h-4 w-4 rounded border-border accent-[hsl(var(--primary))]"
                    />
                    {trainee.name}
                  </label>
                </li>
              ))
            )}
          </ul>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
          <label className="block space-y-1.5 text-sm font-medium">
            <span>
              Due <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <input
              type="date"
              min={today}
              value={dueOn}
              onChange={(event) => setDueOn(event.target.value)}
              className={cn(fieldClass, 'lms-num')}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>
              Note to trainees <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              placeholder="Before the first ICU block."
              className={fieldClass}
            />
          </label>
        </div>
      </fieldset>

      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || picked.length === 0 || (!everyone && who.length === 0)}
          className={linkButton.primary}
        >
          {busy
            ? 'Assigning'
            : `Assign ${picked.length || ''} ${picked.length === 1 ? 'module' : 'modules'}`.replace(
                '  ',
                ' ',
              )}
        </button>
        <button type="button" onClick={onCancel} className={linkButton.secondary}>
          Cancel
        </button>
      </div>
    </form>
  )
}
