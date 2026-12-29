import type { Route } from 'next'
import { ArrowRight, Clock3, Monitor, Smartphone } from 'lucide-react'

import type { Challenge } from '@/features/module-beta/challenges/catalog'
import { screenWords } from '@/features/module-beta/challenges/kit/screen'
import { isChallengeReleased, publicChallengePath } from '@/features/module-beta/challenges/release'
import { SITE_INTERFACE_STAGE } from '@/features/site-interface/stage'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { catalogEntryById } from '../catalog/modules'
import { Chip } from './primitives'
import { trackTone } from './tones'

/** One quick challenge as a card: the question, how long, and what screen it needs. */
export function ChallengeCard({ item, className }: { item: Challenge; className?: string }) {
  const track = catalogEntryById(item.moduleId)?.track
  const ScreenIcon = item.screen === 'phone' ? Smartphone : Monitor
  return (
    <Link
      href={publicChallengePath(item) as Route}
      prefetch={false}
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {track ? (
            <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', trackTone[track].dot)} />
          ) : null}
          {item.topic}
        </span>
        {SITE_INTERFACE_STAGE !== 'live' && !isChallengeReleased(item.slug) ? (
          <Chip tone="warning">Not released</Chip>
        ) : null}
      </span>
      <h3 className="mt-3 text-[17px] font-semibold leading-snug tracking-tight text-foreground group-hover:text-primary">
        {item.title}
      </h3>
      <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{item.question}</p>
      <span className="mt-auto flex items-center justify-between gap-3 pt-5 text-xs text-muted-foreground">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="lms-num inline-flex items-center gap-1">
            <Clock3 aria-hidden className="h-3.5 w-3.5" />
            {item.minutes}
          </span>
          <span className="inline-flex items-center gap-1">
            <ScreenIcon aria-hidden className="h-3.5 w-3.5" />
            {screenWords[item.screen]}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary">
          Start
          <ArrowRight
            aria-hidden
            className="h-4 w-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </span>
      </span>
    </Link>
  )
}
