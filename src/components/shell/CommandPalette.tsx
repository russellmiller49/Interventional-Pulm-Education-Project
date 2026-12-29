'use client'

import type { Route } from 'next'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowRight, CornerDownLeft, Search } from 'lucide-react'

import { catalogEntries, learningPaths, trackById } from '@/features/lms/catalog'
import { listedChallenges, publicChallengePath } from '@/features/module-beta/challenges/release'
import { useRouter } from '@/i18n/navigation'
import { recordGuestEvent } from '@/lib/guest-metrics/events'
import { cn } from '@/lib/cn'

import { shellNavItems } from './nav'

interface PaletteItem {
  readonly id: string
  readonly title: string
  readonly detail: string
  readonly group: 'Modules' | 'Quick challenges' | 'Paths' | 'Pages' | 'Search'
  /** The module or challenge, for counting which results guests choose. */
  readonly subject?: string
  readonly href: string
  readonly haystack: string
}

const staticItems: readonly PaletteItem[] = [
  ...catalogEntries.map((entry) => ({
    id: `module:${entry.id}`,
    subject: entry.id,
    title: entry.title,
    detail: trackById(entry.track).shortTitle,
    group: 'Modules' as const,
    href: `/catalog/${entry.id}`,
    haystack: [entry.title, entry.shortTitle, entry.summary, ...entry.keywords]
      .join(' ')
      .toLowerCase(),
  })),
  ...listedChallenges.map((item) => ({
    id: `challenge:${item.slug}`,
    subject: item.slug,
    title: item.title,
    detail: `Quick challenge · ${item.topic} · ${item.minutes}`,
    group: 'Quick challenges' as const,
    href: publicChallengePath(item),
    haystack: ['challenge', item.title, item.question, item.topic, ...item.skills]
      .join(' ')
      .toLowerCase(),
  })),
  ...learningPaths.map((path) => ({
    id: `path:${path.id}`,
    title: path.title,
    detail: `Path · ${path.steps.length} modules`,
    group: 'Paths' as const,
    href: `/paths/${path.id}`,
    haystack: [path.title, path.summary, path.audience].join(' ').toLowerCase(),
  })),
  ...shellNavItems.map((item) => ({
    id: `page:${item.id}`,
    title: item.label,
    detail: item.description,
    group: 'Pages' as const,
    href: item.href,
    haystack: [item.label, item.description].join(' ').toLowerCase(),
  })),
]

function rank(item: PaletteItem, terms: readonly string[]) {
  const title = item.title.toLowerCase()
  let score = 0
  for (const term of terms) {
    if (!item.haystack.includes(term)) return 0
    score += title.startsWith(term) ? 6 : title.includes(term) ? 4 : 1
  }
  return score
}

export function searchPalette(query: string): PaletteItem[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) {
    return staticItems.filter((item) => item.group === 'Pages')
  }
  const matches = staticItems
    .map((item) => ({ item, score: rank(item, terms) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((entry) => entry.item)
  return [
    ...matches,
    {
      id: 'search:site',
      title: `Search the whole site for “${query.trim()}”`,
      detail: 'Board review chapters, images and guides',
      group: 'Search',
      href: `/search?q=${encodeURIComponent(query.trim())}`,
      haystack: '',
    },
  ]
}

interface CommandPaletteProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const results = useMemo(() => searchPalette(query), [query])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setCursor(0)
    }
  }, [open])

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  function go(item: PaletteItem | undefined) {
    if (!item) return
    if (item.subject) recordGuestEvent('search_select', item.subject)
    onOpenChange(false)
    router.push(item.href as Route)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setCursor((value) => Math.min(value + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setCursor((value) => Math.max(value - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      go(results[cursor])
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="lms-surface fixed left-1/2 top-[12vh] z-50 w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-border/80 bg-popover shadow-2xl outline-none data-[state=open]:animate-fade-in"
          onKeyDown={onKeyDown}
        >
          <DialogPrimitive.Title className="sr-only">
            Search modules and pages
          </DialogPrimitive.Title>
          <div className="flex items-center gap-3 border-b border-border/70 px-4">
            <Search aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setCursor(0)
              }}
              placeholder="Search modules, challenges and pages"
              aria-label="Search modules, challenges and pages"
              role="combobox"
              aria-expanded
              aria-controls="command-palette-results"
              aria-activedescendant={results[cursor] ? `palette-${results[cursor].id}` : undefined}
              className="h-12 w-full bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:block">
              Esc
            </kbd>
          </div>
          <ul
            ref={listRef}
            id="command-palette-results"
            role="listbox"
            aria-label="Results"
            className="max-h-[min(24rem,60vh)] overflow-y-auto p-2"
          >
            {results.map((item, index) => {
              const heading = results[index - 1]?.group !== item.group ? item.group : null
              return (
                <li key={item.id} role="presentation">
                  {heading ? (
                    <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      {heading}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    id={`palette-${item.id}`}
                    role="option"
                    aria-selected={index === cursor}
                    data-index={index}
                    onMouseMove={() => setCursor(index)}
                    onClick={() => go(item)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left',
                      index === cursor ? 'bg-primary/10' : 'hover:bg-muted',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {item.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {item.detail}
                      </span>
                    </span>
                    {index === cursor ? (
                      <CornerDownLeft aria-hidden className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                      <ArrowRight aria-hidden className="h-3.5 w-3.5 text-transparent" />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
