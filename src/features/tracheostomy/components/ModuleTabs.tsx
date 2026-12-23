import type { Route } from 'next'
import Link from 'next/link'

import { cn } from '@/lib/cn'

const tabs = [
  { href: '/tracheostomy', label: 'Lessons' },
  { href: '/tracheostomy/practice', label: 'Practice' },
  { href: '/tracheostomy/assessment', label: 'Assessment' },
  { href: '/tracheostomy/references', label: 'Numbers and sources' },
]

/** Module title with its four sections, on every page outside a lesson. */
export function ModuleTabs({ active, title }: { active: string; title: string }) {
  return (
    <header className="container flex flex-wrap items-end justify-between gap-x-8 gap-y-3 pt-6">
      <div>
        {active !== '/tracheostomy' && (
          <Link
            href={'/tracheostomy' as Route}
            className="text-sm font-medium text-primary hover:underline"
          >
            Tracheostomy
          </Link>
        )}
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
      </div>
      <nav aria-label="Tracheostomy module sections" className="flex flex-wrap gap-1">
        {tabs.map(({ href, label }) => (
          <Link
            key={href}
            href={href as Route}
            aria-current={href === active ? 'page' : undefined}
            className={cn(
              'rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              href === active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  )
}
