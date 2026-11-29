'use client'

import type { Route } from 'next'
import { Check } from 'lucide-react'

import { LanguageSelector } from '@/components/layout/LanguageSelector'
import { ThemeChoice } from '@/components/shell/AccountMenu'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'
import {
  fellowTrainingLevelOptions,
  medicalStudentTrainingLevelOptions,
  professionalRoleOptions,
  residentTrainingLevelOptions,
} from '@/lib/site-auth/profile-options'

import { focusAreas, suggestFocusFromProfile } from '../catalog/tracks'
import type { FocusId } from '../catalog/types'
import { todayIso } from '../plan/dates'
import { defaultPlan } from '../plan/engine'
import { useStudyPlan } from '../plan/store'
import { useLmsMe } from '../sync/me'
import { useViewer } from '../viewer/useViewer'
import { LmsPage, PageHeading, Panel, linkButton } from './primitives'

const labels = new Map<string, string>(
  [
    ...professionalRoleOptions,
    ...fellowTrainingLevelOptions,
    ...residentTrainingLevelOptions,
    ...medicalStudentTrainingLevelOptions,
  ].map((option) => [option.value, option.label]),
)

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-2.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{value || '—'}</dd>
    </div>
  )
}

export function AccountView() {
  const viewer = useViewer()
  const { me } = useLmsMe()
  const { plan, save } = useStudyPlan()
  const account = viewer.account
  const suggested = suggestFocusFromProfile({
    interests: account?.profile.interests,
    learningGoals: account?.profile.learningGoals,
    professionalRole: account?.profile.professionalRole,
  })
  const focus: readonly FocusId[] = plan?.focus ?? []

  async function toggle(id: FocusId) {
    const base = plan ?? defaultPlan(todayIso())
    await save({
      ...base,
      focus: focus.includes(id) ? focus.filter((value) => value !== id) : [...focus, id],
    })
  }

  return (
    <LmsPage>
      <PageHeading eyebrow="Account" title="Account and focus" />

      <div className="mt-8 grid max-w-5xl gap-6 lg:grid-cols-2">
        <Panel className="space-y-2">
          <h2 className="text-base font-semibold">Profile</h2>
          {account ? (
            <>
              <dl className="divide-y divide-border/60">
                <Row label="Name" value={account.displayName} />
                <Row label="Email" value={account.email} />
                <Row
                  label="Role"
                  value={
                    labels.get(account.profile.professionalRole ?? '') ??
                    account.profile.professionalRole
                  }
                />
                <Row
                  label="Training level"
                  value={
                    labels.get(account.profile.trainingLevel ?? '') ?? account.profile.trainingLevel
                  }
                />
                <Row label="Institution" value={account.profile.institution} />
              </dl>
              <Link
                href={'/signup?mode=complete' as Route}
                className={cn(linkButton.quiet, 'pt-2')}
              >
                Update your profile
              </Link>
            </>
          ) : (
            <p className="text-sm leading-6 text-muted-foreground">
              {viewer.status === 'loading'
                ? 'Reading your account.'
                : 'No account on this server. Your progress and plan are kept in this browser.'}
            </p>
          )}
        </Panel>

        <Panel className="space-y-4">
          <div>
            <h2 className="text-base font-semibold">Your focus</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              What the home page recommends next, and what a new study plan starts from.
            </p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Focus areas">
            {focusAreas.map((area) => {
              const selected = focus.includes(area.id)
              return (
                <button
                  key={area.id}
                  type="button"
                  aria-pressed={selected}
                  title={area.summary}
                  onClick={() => toggle(area.id)}
                  className={cn(
                    'inline-flex items-center rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selected
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-border bg-background text-foreground hover:bg-muted',
                  )}
                >
                  {selected ? <Check aria-hidden className="me-1.5 h-3.5 w-3.5" /> : null}
                  {area.title}
                </button>
              )
            })}
          </div>
          {focus.length === 0 && suggested.length > 0 ? (
            <p className="text-xs leading-5 text-muted-foreground">
              Nothing chosen, so the home page uses the interests in your profile:{' '}
              {suggested
                .map((id) => focusAreas.find((area) => area.id === id)?.title)
                .filter(Boolean)
                .join(', ')}
              .
            </p>
          ) : null}
          <Link href={'/plan' as Route} className={linkButton.quiet}>
            Open my study plan
          </Link>
        </Panel>

        <Panel className="space-y-4">
          <h2 className="text-base font-semibold">Display</h2>
          <ThemeChoice />
          <LanguageSelector className="w-full [&_select]:w-full" />
          <p className="text-xs leading-5 text-muted-foreground">
            The new navigation and learner pages are in English for now; the modules keep the
            languages they already have.
          </p>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="text-base font-semibold">Your data</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {me && me.mode !== 'local'
              ? 'Your progress summary and study plan are saved to your account and kept in this browser.'
              : 'Your progress and study plan are kept in this browser.'}{' '}
            What is recorded, and who can see it, is set out on the progress page.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href={'/progress' as Route} className={linkButton.quiet}>
              My progress
            </Link>
            <Link href={'/programs' as Route} className={linkButton.quiet}>
              Training programs
            </Link>
            <Link href={'/privacy' as Route} className={linkButton.quiet}>
              Privacy
            </Link>
          </div>
        </Panel>
      </div>
    </LmsPage>
  )
}
