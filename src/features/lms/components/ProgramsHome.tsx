'use client'

import type { Route } from 'next'
import { useState } from 'react'
import { ArrowRight, Building2, GraduationCap, ShieldCheck, Users } from 'lucide-react'

import { Link, useRouter } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import {
  PROGRAM_CONSENT_TEXT,
  PROGRAM_CONSENT_VERSION,
  type DirectorAccess,
  type ProgramSummary,
} from '../shared'
import { lmsFetch } from '../sync/api'
import { refreshMe, useLmsMe } from '../sync/me'
import { Chip, EmptyNote, LmsPage, PageHeading, Panel, linkButton } from './primitives'

export const fieldClass =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/40'

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
      {message}
    </p>
  )
}

function JoinForm() {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const result = await lmsFetch<{ program: ProgramSummary }>('/programs/join', {
      method: 'POST',
      body: { code, consentVersion: PROGRAM_CONSENT_VERSION },
    })
    setBusy(false)
    if (!result.ok) return setError(result.error)
    await refreshMe()
    router.push(`/programs/${result.data.program.id}` as Route)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-medium">
        <span>Program code</span>
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          placeholder="ABCD-EFGH"
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          className={cn(fieldClass, 'lms-num max-w-56 font-mono uppercase tracking-[0.15em]')}
        />
      </label>
      <label className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/40 p-3.5 text-sm leading-6">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(event) => setAgreed(event.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-[hsl(var(--primary))]"
        />
        <span>{PROGRAM_CONSENT_TEXT}</span>
      </label>
      <FormError message={error} />
      <button
        type="submit"
        disabled={busy || !agreed || code.replace(/[^A-Z0-9]/g, '').length < 8}
        className={linkButton.primary}
      >
        {busy ? 'Joining' : 'Join the program'}
      </button>
    </form>
  )
}

function CreateForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [institution, setInstitution] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const result = await lmsFetch<{ program: ProgramSummary }>('/programs', {
      method: 'POST',
      body: { name, ...(institution.trim() ? { institution } : {}) },
    })
    setBusy(false)
    if (!result.ok) return setError(result.error)
    await refreshMe()
    router.push(`/programs/${result.data.program.id}` as Route)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-medium">
        <span>Program name</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="PCCM Fellowship"
          maxLength={120}
          className={fieldClass}
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        <span>
          Institution <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <input
          value={institution}
          onChange={(event) => setInstitution(event.target.value)}
          maxLength={160}
          className={fieldClass}
        />
      </label>
      <FormError message={error} />
      <button
        type="submit"
        disabled={busy || name.trim().length < 2}
        className={linkButton.primary}
      >
        {busy ? 'Creating' : 'Create the program'}
      </button>
    </form>
  )
}

function DirectorRequest({ access }: { access: DirectorAccess }) {
  const [form, setForm] = useState({ programName: '', institution: '', roleTitle: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set =
    (key: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }))

  if (access.request?.status === 'pending') {
    return (
      <p className="rounded-xl border border-border/80 bg-muted/40 p-4 text-sm leading-6 text-muted-foreground">
        Your request for director access is with the site team. You will be able to create your
        program here once it is approved.
      </p>
    )
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const { message, ...rest } = form
    const result = await lmsFetch('/director-requests', {
      method: 'POST',
      body: { ...rest, ...(message.trim() ? { message } : {}) },
    })
    setBusy(false)
    if (!result.ok) return setError(result.error)
    await refreshMe()
  }

  const complete =
    form.programName.trim().length >= 2 &&
    form.institution.trim().length >= 2 &&
    form.roleTitle.trim().length >= 2

  return (
    <form onSubmit={submit} className="space-y-4">
      {access.request?.status === 'declined' ? (
        <p className="text-sm text-muted-foreground">
          An earlier request was not approved. You can send another with more detail.
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Program name</span>
          <input
            value={form.programName}
            onChange={set('programName')}
            maxLength={120}
            className={fieldClass}
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Institution</span>
          <input
            value={form.institution}
            onChange={set('institution')}
            maxLength={160}
            className={fieldClass}
          />
        </label>
      </div>
      <label className="block space-y-1.5 text-sm font-medium">
        <span>Your role in the program</span>
        <input
          value={form.roleTitle}
          onChange={set('roleTitle')}
          placeholder="Program director, associate program director, course director…"
          maxLength={120}
          className={fieldClass}
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        <span>
          Anything else <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <textarea
          value={form.message}
          onChange={set('message')}
          maxLength={1000}
          rows={3}
          className={cn(fieldClass, 'h-auto py-2')}
        />
      </label>
      <FormError message={error} />
      <button type="submit" disabled={busy || !complete} className={linkButton.secondary}>
        {busy ? 'Sending' : 'Request director access'}
      </button>
    </form>
  )
}

export function ProgramsHome() {
  const { status, me } = useLmsMe()

  if (status === 'loading' || !me) {
    return (
      <LmsPage>
        <PageHeading eyebrow="Program" title="Training programs" />
        <p className="mt-8 text-sm text-muted-foreground">Reading your programs.</p>
      </LmsPage>
    )
  }

  if (me.mode === 'local') {
    return (
      <LmsPage>
        <PageHeading eyebrow="Program" title="Training programs" />
        <div className="mt-8 max-w-2xl">
          <EmptyNote
            title={
              me.storage === 'unavailable'
                ? 'Programs are not set up on this server yet'
                : 'Sign in to use programs'
            }
          >
            {me.storage === 'unavailable'
              ? 'Your own progress and study plan still work, and are kept in this browser.'
              : 'A program connects trainees with their directors, so it needs an account.'}
          </EmptyNote>
        </div>
      </LmsPage>
    )
  }

  const directing = me.programs.filter((program) => program.role === 'director')
  const joined = me.programs.filter((program) => program.role === 'trainee')

  return (
    <LmsPage>
      <PageHeading
        eyebrow="Program"
        title="Training programs"
        lead="A program lets a director assign modules to their trainees and see how far each has got. Trainees join with a code from their director."
        actions={
          me.mode === 'demo' ? <Chip tone="warning">Sample data · development server</Chip> : null
        }
      />

      {me.programs.length > 0 ? (
        <section aria-labelledby="my-programs" className="mt-10">
          <h2 id="my-programs" className="text-lg font-semibold tracking-tight">
            Your programs
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[...directing, ...joined].map((program) => {
              const assigned = me.assignments.filter(
                (entry) => entry.programId === program.id,
              ).length
              return (
                <li key={program.id}>
                  <Link
                    href={`/programs/${program.id}` as Route}
                    className="group flex h-full flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <Chip tone={program.role === 'director' ? 'primary' : 'neutral'}>
                        {program.role === 'director' ? (
                          <ShieldCheck aria-hidden className="h-3.5 w-3.5" />
                        ) : (
                          <GraduationCap aria-hidden className="h-3.5 w-3.5" />
                        )}
                        {program.role === 'director' ? 'Director' : 'Trainee'}
                      </Chip>
                      {program.archived ? <Chip>Archived</Chip> : null}
                    </div>
                    <h3 className="mt-3 text-lg font-semibold tracking-tight group-hover:text-primary">
                      {program.name}
                    </h3>
                    {program.institution ? (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Building2 aria-hidden className="h-3.5 w-3.5" />
                        {program.institution}
                      </p>
                    ) : null}
                    <p className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-primary">
                      {program.role === 'director'
                        ? 'Open the director view'
                        : `${assigned} assigned ${assigned === 1 ? 'module' : 'modules'}`}
                      <ArrowRight
                        aria-hidden
                        className="h-4 w-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none"
                      />
                    </p>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <Panel className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <GraduationCap aria-hidden className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Join a program</h2>
              <p className="text-sm text-muted-foreground">With the code your director gave you.</p>
            </div>
          </div>
          <JoinForm />
        </Panel>

        <Panel className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users aria-hidden className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Run a program</h2>
              <p className="text-sm text-muted-foreground">
                {me.director.granted
                  ? 'Create a program, then share its code with your trainees.'
                  : 'For program and course directors. Access is approved by the site team.'}
              </p>
            </div>
          </div>
          {me.director.granted ? <CreateForm /> : <DirectorRequest access={me.director} />}
          {me.isAdmin ? (
            <p className="border-t border-border/70 pt-3 text-sm">
              <Link href={'/admin/programs' as Route} className={linkButton.quiet}>
                Review requests for director access
              </Link>
            </p>
          ) : null}
        </Panel>
      </div>
    </LmsPage>
  )
}
