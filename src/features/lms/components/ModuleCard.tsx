'use client'

import type { Route } from 'next'
import { CheckCircle2, Clock3 } from 'lucide-react'

import { Link } from '@/i18n/navigation'
import { recordGuestEvent } from '@/lib/guest-metrics/events'
import { cn } from '@/lib/cn'

import { trackById } from '../catalog/tracks'
import type { CatalogModule } from '../catalog/types'
import { formatMinutes, progressLine } from '../progress/compute'
import type { ModuleProgress } from '../progress/types'
import { ProgressBar } from './primitives'
import { formatMeta, levelLabel, trackTone } from './tones'

/** How long a module takes, in the words the catalog can stand behind. */
export function moduleTimeLabel(entry: CatalogModule): string {
  return entry.minutes
    ? formatMinutes(entry.minutes)
    : `${formatMinutes(entry.planMinutes)} sessions`
}

interface ModuleCardProps {
  readonly module: CatalogModule
  readonly progress?: ModuleProgress
  /** Shown above the title: "Due 12 Dec", "Step 2". */
  readonly flag?: React.ReactNode
  readonly showTrack?: boolean
  readonly className?: string
}

export function ModuleCard({
  module,
  progress,
  flag,
  showTrack = true,
  className,
}: ModuleCardProps) {
  const tone = trackTone[module.track]
  const format = formatMeta[module.format]
  const FormatIcon = format.icon
  const started = progress && progress.status !== 'not-started'
  const complete = progress?.status === 'complete'

  return (
    <Link
      href={`/catalog/${module.id}` as Route}
      onClick={() => recordGuestEvent('card_select', module.id)}
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <span aria-hidden className={cn('absolute inset-x-0 top-0 h-0.5', tone.bar)} />
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {showTrack ? (
            <>
              <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
              {trackById(module.track).shortTitle}
            </>
          ) : (
            <>
              <FormatIcon aria-hidden className="h-3.5 w-3.5" />
              {format.label}
            </>
          )}
        </span>
        {flag ? <span className="text-xs font-medium text-muted-foreground">{flag}</span> : null}
      </div>

      <h3 className="mt-3 text-[17px] font-semibold leading-snug tracking-tight text-foreground group-hover:text-primary">
        {module.title}
      </h3>
      <p className="mt-1.5 line-clamp-3 text-sm leading-6 text-muted-foreground">
        {module.summary}
      </p>

      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {showTrack ? (
            <span className="inline-flex items-center gap-1">
              <FormatIcon aria-hidden className="h-3.5 w-3.5" />
              {format.label}
            </span>
          ) : null}
          <span>{levelLabel[module.level]}</span>
          <span className="lms-num inline-flex items-center gap-1">
            <Clock3 aria-hidden className="h-3.5 w-3.5" />
            {moduleTimeLabel(module)}
          </span>
        </div>

        {started ? (
          <div className="mt-3 space-y-1.5">
            {progress.kind === 'tracked' ? (
              <ProgressBar
                done={progress.done}
                opened={progress.opened}
                total={progress.total}
                label={progressLine(progress)}
                barClassName={complete ? 'bg-emerald-500' : 'bg-primary'}
              />
            ) : null}
            <p
              className={cn(
                'lms-num inline-flex items-center gap-1 text-xs font-medium',
                complete ? 'text-emerald-700 dark:text-emerald-300' : 'text-foreground',
              )}
            >
              {complete ? <CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> : null}
              {complete && progress.kind === 'tracked' ? 'All done' : progressLine(progress)}
            </p>
          </div>
        ) : null}
      </div>
    </Link>
  )
}
