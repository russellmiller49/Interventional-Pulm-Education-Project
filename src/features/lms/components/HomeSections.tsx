import type { Route } from 'next'
import { ArrowRight, Clock3 } from 'lucide-react'

import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { catalogTracks } from '../catalog/tracks'
import type { CatalogModule, LearningPath } from '../catalog/types'
import { formatMinutes } from '../progress/compute'
import type { ProgressMap } from '../progress/types'
import { SectionHeading, linkButton } from './primitives'
import { trackTone } from './tones'

/** The six subjects, on the home page of a guest and of a learner alike. */
export function TrackSection({
  modules,
  progress = {},
}: {
  modules: readonly CatalogModule[]
  progress?: ProgressMap
}) {
  return (
    <section aria-labelledby="home-tracks">
      <SectionHeading
        id="home-tracks"
        title="Browse by subject"
        action={
          <Link href={'/catalog' as Route} className={linkButton.quiet}>
            All {modules.length} modules
            <ArrowRight aria-hidden className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {catalogTracks.map((track) => {
          const inTrack = modules.filter((entry) => entry.track === track.id)
          const done = inTrack.filter((entry) => progress[entry.id]?.status === 'complete').length
          return (
            <li key={track.id}>
              <Link
                href={`/catalog?track=${track.id}` as Route}
                className="group flex h-full flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <h3 className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight group-hover:text-primary">
                  <span
                    aria-hidden
                    className={cn('h-2.5 w-2.5 rounded-full', trackTone[track.id].dot)}
                  />
                  {track.title}
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{track.summary}</p>
                <p className="lms-num mt-auto pt-4 text-xs text-muted-foreground">
                  {inTrack.length} modules{done > 0 ? ` · ${done} done` : ''}
                </p>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function PathSection({
  paths,
  modules,
}: {
  paths: readonly LearningPath[]
  modules: readonly CatalogModule[]
}) {
  const byId = new Map(modules.map((entry) => [entry.id, entry]))
  return (
    <section aria-labelledby="home-paths">
      <SectionHeading
        id="home-paths"
        title="Learning paths"
        detail="A recommended order through modules that belong together."
        action={
          <Link href={'/paths' as Route} className={linkButton.quiet}>
            All paths
          </Link>
        }
      />
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {paths.map((path) => {
          const minutes = path.steps.reduce(
            (sum, step) => sum + (byId.get(step.moduleId)?.planMinutes ?? 0),
            0,
          )
          return (
            <li key={path.id}>
              <Link
                href={`/paths/${path.id}` as Route}
                className="group flex items-center justify-between gap-4 rounded-xl border border-border/80 bg-card px-4 py-3.5 transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium text-foreground">
                    {path.title}
                  </span>
                  <span className="lms-num inline-flex items-center gap-1 text-xs text-muted-foreground">
                    {path.steps.length} modules ·
                    <Clock3 aria-hidden className="h-3 w-3" />
                    about {formatMinutes(minutes)}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden
                  className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none"
                />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
