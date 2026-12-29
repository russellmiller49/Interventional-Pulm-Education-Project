'use client'

import { useState } from 'react'

import type { Challenge } from '@/features/module-beta/challenges/catalog'
import { cn } from '@/lib/cn'

import { useIsGuest } from '../viewer/useViewer'
import { ChallengeCard } from './ChallengeCard'
import { FreeAccountPanel } from './FreeAccount'
import { EmptyNote, LmsPage, PageHeading } from './primitives'
import { useChallengesForScreen } from './useChallengesForScreen'

/** Every quick challenge, by subject. */
export function ChallengesView(props: { challenges: readonly Challenge[] }) {
  const challenges = useChallengesForScreen(props.challenges)
  const guest = useIsGuest()
  const [topic, setTopic] = useState<string | null>(null)
  const topics = [...new Set(challenges.map((item) => item.topic))]
  const visible = topic ? challenges.filter((item) => item.topic === topic) : challenges
  const groups = (['Bronchoscopy', 'Critical care'] as const)
    .map((group) => ({ group, items: visible.filter((item) => item.group === group) }))
    .filter(({ items }) => items.length > 0)

  return (
    <LmsPage>
      <PageHeading
        eyebrow="Quick challenges"
        title="One problem, about five minutes"
        lead="Work a single problem on the real console, scope or monitor from one of the modules. At the end you see your moves beside an expert’s, and which modules to follow up with."
      />

      {topics.length > 1 ? (
        <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Subject">
          {[null, ...topics].map((value) => (
            <button
              key={value ?? 'all'}
              type="button"
              aria-pressed={topic === value}
              onClick={() => setTopic(value)}
              className={cn(
                'inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                topic === value
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border bg-background text-foreground hover:bg-muted',
              )}
            >
              {value ?? 'All subjects'}
            </button>
          ))}
        </div>
      ) : null}

      {groups.length === 0 ? (
        <div className="mt-10">
          <EmptyNote title="No challenges are open right now">
            The modules they come from are all available.
          </EmptyNote>
        </div>
      ) : (
        groups.map(({ group, items }) => (
          <section key={group} aria-labelledby={`challenges-${group}`} className="mt-9">
            <h2 id={`challenges-${group}`} className="text-xl font-semibold tracking-tight">
              {group}
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <li key={item.slug}>
                  <ChallengeCard item={item} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {guest ? <FreeAccountPanel placement="challenges" next="/plan" className="mt-14" /> : null}
    </LmsPage>
  )
}
