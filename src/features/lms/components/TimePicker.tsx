'use client'

import type { Route } from 'next'
import { useMemo, useState } from 'react'
import { ArrowRight, Clock3, Layers, Zap } from 'lucide-react'

import type { Challenge } from '@/features/module-beta/challenges/catalog'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { oneOfEachTopic, sessionCourses, sessionSimulators } from '../catalog/sessions'
import type { CatalogModule, FocusId } from '../catalog/types'
import type { ProgressMap } from '../progress/types'
import { ChallengeCard } from './ChallengeCard'
import { ModuleCard } from './ModuleCard'
import { SectionHeading, linkButton } from './primitives'
import { useChallengesForScreen } from './useChallengesForScreen'

const options = [
  {
    id: 'short',
    label: 'About 5 minutes',
    detail: 'A quick challenge',
    icon: Zap,
    more: { href: '/challenges', label: 'All quick challenges' },
  },
  {
    id: 'sitting',
    label: '15 to 30 minutes',
    detail: 'One sitting on a simulator',
    icon: Clock3,
    more: { href: '/catalog?format=simulator', label: 'All simulators' },
  },
  {
    id: 'course',
    label: 'An hour or more',
    detail: 'Start a guided course',
    icon: Layers,
    more: { href: '/catalog?format=course', label: 'All guided courses' },
  },
] as const

type OptionId = (typeof options)[number]['id']

interface TimePickerProps {
  readonly modules: readonly CatalogModule[]
  readonly challenges: readonly Challenge[]
  readonly focus?: readonly FocusId[]
  readonly progress?: ProgressMap
}

/** "How much time do you have?", answered with three things that fit it. */
export function TimePicker({ modules, focus, progress, ...props }: TimePickerProps) {
  const challenges = useChallengesForScreen(props.challenges)
  const available = options.filter((option) => option.id !== 'short' || challenges.length > 0)
  const [chosen, setChosen] = useState<OptionId>(available[0].id)
  const option = available.find((entry) => entry.id === chosen) ?? available[0]

  const picks = useMemo(() => {
    const focusModules = new Set(
      modules
        .filter((entry) => entry.focus.some((id) => focus?.includes(id)))
        .map((entry) => entry.id),
    )
    return {
      short: oneOfEachTopic(challenges, focusModules),
      sitting: sessionSimulators(modules, focus),
      course: sessionCourses(modules, focus),
    }
  }, [modules, challenges, focus])

  return (
    <section aria-labelledby="home-time">
      <SectionHeading
        id="home-time"
        title="How much time do you have?"
        action={
          <Link href={option.more.href as Route} className={linkButton.quiet}>
            {option.more.label}
            <ArrowRight aria-hidden className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <div
        role="group"
        aria-label="Time available"
        className={cn(
          'mt-4 grid gap-2',
          available.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2',
        )}
      >
        {available.map((entry) => {
          const Icon = entry.icon
          const selected = entry.id === option.id
          return (
            <button
              key={entry.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setChosen(entry.id)}
              className={cn(
                'flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                selected
                  ? 'border-primary/50 bg-primary/10'
                  : 'border-border/80 bg-card hover:bg-muted/60',
              )}
            >
              <Icon
                aria-hidden
                className={cn(
                  'h-5 w-5 shrink-0',
                  selected ? 'text-primary' : 'text-muted-foreground',
                )}
              />
              <span>
                <span className="block text-[15px] font-semibold text-foreground">
                  {entry.label}
                </span>
                <span className="block text-xs text-muted-foreground">{entry.detail}</span>
              </span>
            </button>
          )
        })}
      </div>
      {/* Two columns have no room for the third card without leaving a gap beside it. */}
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:max-lg:[&>li:nth-child(3)]:hidden">
        {option.id === 'short'
          ? picks.short.map((item) => (
              <li key={item.slug}>
                <ChallengeCard item={item} />
              </li>
            ))
          : picks[option.id].map((entry) => (
              <li key={entry.id}>
                <ModuleCard module={entry} progress={progress?.[entry.id]} />
              </li>
            ))}
      </ul>
    </section>
  )
}
