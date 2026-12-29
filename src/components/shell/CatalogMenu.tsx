'use client'

import type { Route } from 'next'
import { ArrowRight } from 'lucide-react'

import { catalogTracks, entriesInTrack, learningPaths } from '@/features/lms/catalog'
import { Link } from '@/i18n/navigation'
import { recordGuestEvent } from '@/lib/guest-metrics/events'
import { cn } from '@/lib/cn'

interface CatalogMenuProps {
  readonly activeModuleId?: string
  readonly onNavigate: () => void
}

/** The catalog, opened from the header: every module under its track, and the paths beside them. */
export function CatalogMenu({ activeModuleId, onNavigate }: CatalogMenuProps) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2 xl:grid-cols-3">
        {catalogTracks.map((track) => (
          <section key={track.id} aria-labelledby={`menu-track-${track.id}`}>
            <Link
              id={`menu-track-${track.id}`}
              href={`/catalog?track=${track.id}` as Route}
              onClick={onNavigate}
              className="group inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {track.shortTitle}
              <ArrowRight
                aria-hidden
                className="h-3 w-3 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
              />
            </Link>
            <ul className="mt-2 space-y-0.5">
              {entriesInTrack(track.id).map((entry) => (
                <li key={entry.id}>
                  <Link
                    href={`/catalog/${entry.id}` as Route}
                    onClick={() => {
                      recordGuestEvent('card_select', entry.id)
                      onNavigate()
                    }}
                    aria-current={entry.id === activeModuleId ? 'page' : undefined}
                    className={cn(
                      '-mx-2 block rounded-md px-2 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      entry.id === activeModuleId
                        ? 'bg-primary/10 font-medium text-primary'
                        : 'text-foreground hover:bg-muted',
                    )}
                  >
                    {entry.shortTitle}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <aside className="rounded-xl border border-border/70 bg-muted/40 p-4">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Learning paths
        </h2>
        <ul className="mt-2 space-y-0.5">
          {learningPaths.map((path) => (
            <li key={path.id}>
              <Link
                href={`/paths/${path.id}` as Route}
                onClick={onNavigate}
                className="-mx-2 block rounded-md px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {path.title}
                <span className="ms-1.5 text-xs text-muted-foreground">
                  {path.steps.length} modules
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href={'/catalog' as Route}
          onClick={onNavigate}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          See and filter all modules
          <ArrowRight aria-hidden className="h-3.5 w-3.5" />
        </Link>
      </aside>
    </div>
  )
}
