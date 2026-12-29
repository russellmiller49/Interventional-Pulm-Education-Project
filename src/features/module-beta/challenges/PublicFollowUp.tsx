'use client'

import type { Route } from 'next'
import { ArrowRight, BookOpen, GraduationCap, Zap } from 'lucide-react'

import { catalogEntryById } from '@/features/lms/catalog'
import { SignupLink } from '@/features/lms/components/FreeAccount'
import { useIsGuest } from '@/features/lms/viewer/useViewer'
import { Link } from '@/i18n/navigation'
import { recordGuestEvent } from '@/lib/guest-metrics/events'

import { challengeLesson } from './catalog'
import { challengeFollowUps, followUpEmphasis } from './followUps'
import type { FollowUpProps } from './kit/followUp'
import { listedChallenges, publicChallengePath } from './release'

function Suggestion({
  href,
  icon: Icon,
  kind,
  title,
  why,
  onClick,
}: {
  href: string
  icon: typeof BookOpen
  kind: string
  title: string
  why?: string
  onClick: () => void
}) {
  return (
    <li>
      <Link
        href={href as Route}
        prefetch={false}
        onClick={onClick}
        className="group flex min-h-11 gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-teal-500 hover:bg-teal-50"
      >
        <Icon aria-hidden size={18} className="mt-0.5 shrink-0 text-teal-700" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-slate-600">{kind}</span>
          <span className="block font-semibold text-slate-950">{title}</span>
          {why ? <span className="block text-sm leading-snug text-slate-700">{why}</span> : null}
        </span>
        <ArrowRight
          aria-hidden
          size={17}
          className="mt-0.5 shrink-0 text-slate-400 group-hover:text-teal-700"
        />
      </Link>
    </li>
  )
}

/**
 * Where to go after a challenge. When something in the run differed from the expert path the lesson
 * behind it comes first; when it all matched, the next module does. Nothing about the run is kept
 * or sent: the order is worked out from what is on screen.
 */
export function PublicFollowUp({ challenge, rows }: FollowUpProps) {
  const guest = useIsGuest()
  const { item, variant, track } = challenge
  const follow = challengeFollowUps[item.slug]
  const emphasis = followUpEmphasis(rows)
  const source = catalogEntryById(item.moduleId)
  const next = listedChallenges.find((entry) => entry.slug === follow.next)

  const lesson = (
    <Suggestion
      key="lesson"
      href={challengeLesson(item, variant)}
      icon={BookOpen}
      kind="The lesson behind this challenge"
      title={source?.title ?? item.topic}
      onClick={() => {
        track('lesson')
        recordGuestEvent('challenge_followup', item.moduleId)
      }}
    />
  )
  const modules = follow.modules.map((step) => {
    const entry = catalogEntryById(step.id)
    return entry ? (
      <Suggestion
        key={step.id}
        href={`/catalog/${entry.id}`}
        icon={GraduationCap}
        kind="Module to follow up with"
        title={entry.title}
        why={step.why}
        onClick={() => recordGuestEvent('challenge_followup', entry.id)}
      />
    ) : null
  })

  return (
    <div className="space-y-3 border-t border-slate-200 pt-4" data-challenge-follow-up={emphasis}>
      <div>
        <h3 className="text-lg font-bold text-slate-950">
          {emphasis === 'review' ? 'Go over it, then build on it' : 'Where to go next'}
        </h3>
      </div>
      <ul className="space-y-2">
        {emphasis === 'review' ? [lesson, ...modules] : [...modules, lesson]}
        {next ? (
          <Suggestion
            href={publicChallengePath(next)}
            icon={Zap}
            kind={`Another challenge · ${next.minutes}`}
            title={next.title}
            onClick={() => recordGuestEvent('challenge_another', next.slug)}
          />
        ) : null}
      </ul>
      {guest ? (
        <p className="text-sm leading-relaxed text-slate-700">
          Want these in a study plan, with your progress tracked?{' '}
          <SignupLink
            placement="challenge"
            className="font-semibold text-blue-900 underline underline-offset-4 hover:text-blue-700"
          >
            Create a free account
          </SignupLink>
        </p>
      ) : null}
    </div>
  )
}
