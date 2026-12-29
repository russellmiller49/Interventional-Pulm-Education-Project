'use client'

import type { Route } from 'next'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Search, X } from 'lucide-react'

import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { catalogTracks, focusAreas } from '../catalog/tracks'
import type { CatalogModule, FocusId, ModuleFormat, ModuleLevel, TrackId } from '../catalog/types'
import { useProgress } from '../progress/useProgress'
import { useIsGuest } from '../viewer/useViewer'
import { FreeAccountNote } from './FreeAccount'
import { ModuleCard } from './ModuleCard'
import { EmptyNote, LmsPage, PageHeading, linkButton } from './primitives'
import { formatMeta, formatOrder, levelLabel, levelOrder, trackTone } from './tones'

type StatusFilter = 'any' | 'not-started' | 'in-progress' | 'complete'

const statusOptions: readonly { value: StatusFilter; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'not-started', label: 'Not started' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'complete', label: 'Done' },
]

function isOneOf<T extends string>(value: string | null, options: readonly T[]): value is T {
  return value !== null && (options as readonly string[]).includes(value)
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {title}
      </legend>
      <div className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-0.5">{children}</div>
    </fieldset>
  )
}

function FilterOption({
  selected,
  onSelect,
  children,
  count,
}: {
  selected: boolean
  onSelect: () => void
  children: React.ReactNode
  count?: number
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'inline-flex items-center justify-between gap-3 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full lg:rounded-lg lg:border-transparent lg:px-2.5',
        selected
          ? 'border-primary/30 bg-primary/10 font-medium text-primary lg:border-transparent'
          : 'border-border text-foreground hover:bg-muted',
      )}
    >
      <span className="inline-flex items-center gap-2">{children}</span>
      {count !== undefined ? (
        <span className="lms-num text-xs text-muted-foreground">{count}</span>
      ) : null}
    </button>
  )
}

export function CatalogView({ modules }: { modules: readonly CatalogModule[] }) {
  const guest = useIsGuest()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [query, setQuery] = useState('')
  // On a phone the less-used filters fold away, so the modules are not five groups down.
  const [moreFilters, setMoreFilters] = useState(false)
  const { progress, ready } = useProgress(useMemo(() => modules.map((m) => m.id), [modules]))

  const trackIds = catalogTracks.map((track) => track.id)
  const focusIds = focusAreas.map((area) => area.id)
  const track = isOneOf<TrackId>(params.get('track'), trackIds) ? params.get('track') : null
  const format = isOneOf<ModuleFormat>(params.get('format'), formatOrder)
    ? params.get('format')
    : null
  const level = isOneOf<ModuleLevel>(params.get('level'), levelOrder) ? params.get('level') : null
  const focus = isOneOf<FocusId>(params.get('focus'), focusIds) ? params.get('focus') : null
  const status: StatusFilter =
    !guest &&
    isOneOf<StatusFilter>(
      params.get('status'),
      statusOptions.map((option) => option.value),
    )
      ? (params.get('status') as StatusFilter)
      : 'any'

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString())
    if (value === null) next.delete(key)
    else next.set(key, value)
    const search = next.toString()
    router.replace(`${pathname}${search ? `?${search}` : ''}` as Route, { scroll: false })
  }

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  const visible = modules.filter((entry) => {
    if (track && entry.track !== track) return false
    if (format && entry.format !== format) return false
    if (level && entry.level !== level) return false
    if (focus && !entry.focus.includes(focus as FocusId)) return false
    if (status !== 'any' && (progress[entry.id]?.status ?? 'not-started') !== status) return false
    if (terms.length > 0) {
      const haystack = [entry.title, entry.summary, ...entry.keywords].join(' ').toLowerCase()
      if (!terms.every((term) => haystack.includes(term))) return false
    }
    return true
  })

  const filtered = Boolean(track || format || level || focus || status !== 'any' || terms.length)
  const grouped = catalogTracks
    .map((entry) => ({ track: entry, modules: visible.filter((m) => m.track === entry.id) }))
    .filter((group) => group.modules.length > 0)

  return (
    <LmsPage>
      <PageHeading
        eyebrow="Modules"
        title="Every module, by subject"
        lead={`${modules.length} modules in ${catalogTracks.length} subjects. Not sure where to begin? A learning path gives you an order to follow.`}
        actions={
          <Link href={'/paths' as Route} className={linkButton.secondary}>
            Learning paths
          </Link>
        }
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside aria-label="Filters" className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <label className="relative block">
            <span className="sr-only">Filter by name or topic</span>
            <Search
              aria-hidden
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter by name or topic"
              className="h-10 w-full rounded-full border border-border bg-background pe-3 ps-9 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/40"
            />
          </label>

          <FilterGroup title="Subject">
            <FilterOption selected={!track} onSelect={() => setParam('track', null)}>
              All subjects
            </FilterOption>
            {catalogTracks.map((entry) => (
              <FilterOption
                key={entry.id}
                selected={track === entry.id}
                onSelect={() => setParam('track', track === entry.id ? null : entry.id)}
                count={modules.filter((m) => m.track === entry.id).length}
              >
                <span
                  aria-hidden
                  className={cn('h-1.5 w-1.5 rounded-full', trackTone[entry.id].dot)}
                />
                {entry.shortTitle}
              </FilterOption>
            ))}
          </FilterGroup>

          <button
            type="button"
            aria-expanded={moreFilters}
            aria-controls="catalog-more-filters"
            onClick={() => setMoreFilters((value) => !value)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            {moreFilters
              ? 'Fewer filters'
              : guest
                ? 'Format, level and focus'
                : 'Format, level, focus and progress'}
          </button>
          <div
            id="catalog-more-filters"
            className={cn('space-y-6 lg:block', moreFilters ? 'block' : 'hidden')}
          >
            <FilterGroup title="Format">
              {formatOrder.map((value) => {
                const Icon = formatMeta[value].icon
                return (
                  <FilterOption
                    key={value}
                    selected={format === value}
                    onSelect={() => setParam('format', format === value ? null : value)}
                  >
                    <Icon aria-hidden className="h-3.5 w-3.5 text-muted-foreground" />
                    {formatMeta[value].label}
                  </FilterOption>
                )
              })}
            </FilterGroup>

            <FilterGroup title="Level">
              {levelOrder.map((value) => (
                <FilterOption
                  key={value}
                  selected={level === value}
                  onSelect={() => setParam('level', level === value ? null : value)}
                >
                  {levelLabel[value]}
                </FilterOption>
              ))}
            </FilterGroup>

            <FilterGroup title="Focus">
              {focusAreas.map((area) => (
                <FilterOption
                  key={area.id}
                  selected={focus === area.id}
                  onSelect={() => setParam('focus', focus === area.id ? null : area.id)}
                >
                  {area.title}
                </FilterOption>
              ))}
            </FilterGroup>

            {guest ? null : (
              <FilterGroup title="My progress">
                {statusOptions.map((option) => (
                  <FilterOption
                    key={option.value}
                    selected={status === option.value}
                    onSelect={() =>
                      setParam('status', option.value === 'any' ? null : option.value)
                    }
                  >
                    {option.label}
                  </FilterOption>
                ))}
              </FilterGroup>
            )}
          </div>
        </aside>

        <div className="min-w-0 space-y-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="lms-num text-sm text-muted-foreground" role="status">
              {visible.length === modules.length
                ? `${modules.length} modules`
                : `${visible.length} of ${modules.length} modules`}
            </p>
            {filtered ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  router.replace(pathname as Route, { scroll: false })
                }}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden className="h-3.5 w-3.5" />
                Clear filters
              </button>
            ) : null}
          </div>

          {grouped.length === 0 ? (
            <EmptyNote title="No module matches those filters">
              Try clearing a filter, or search the whole site from the header.
            </EmptyNote>
          ) : (
            grouped.map((group) => (
              <section key={group.track.id} aria-labelledby={`track-${group.track.id}`}>
                <div className="mb-4 max-w-3xl">
                  <h2
                    id={`track-${group.track.id}`}
                    className="flex items-center gap-2.5 text-xl font-semibold tracking-tight"
                  >
                    <span
                      aria-hidden
                      className={cn('h-2 w-2 rounded-full', trackTone[group.track.id].dot)}
                    />
                    {group.track.title}
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {group.track.summary}
                  </p>
                </div>
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {group.modules.map((entry) => (
                    <li key={entry.id}>
                      <ModuleCard
                        module={entry}
                        progress={ready && !guest ? progress[entry.id] : undefined}
                        showTrack={false}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
          {guest ? (
            <FreeAccountNote placement="module" next="/plan" title="Keep track as you go">
              A free account records which sections you have finished and turns the modules you
              choose into a study plan.
            </FreeAccountNote>
          ) : null}
        </div>
      </div>
    </LmsPage>
  )
}
