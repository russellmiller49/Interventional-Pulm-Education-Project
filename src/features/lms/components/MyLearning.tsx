'use client'

import type { Route } from 'next'
import { ArrowRight, CalendarCheck } from 'lucide-react'

import { Link, usePathname } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { FreeAccountPanel } from './FreeAccount'
import { Chip, LmsPage, ProgressBar, linkButton } from './primitives'

const tabs = [
  { label: 'Study plan', href: '/plan' },
  { label: 'Progress', href: '/progress' },
] as const

/** The two halves of "My learning", at the top of both. */
export function MyLearningTabs() {
  const pathname = usePathname()
  return (
    <nav aria-label="My learning" className="mb-8 border-b border-border/80 print:hidden">
      <ul className="-mb-px flex gap-6">
        {tabs.map((tab) => {
          const active = pathname === tab.href
          return (
            <li key={tab.href}>
              <Link
                href={tab.href as Route}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex h-11 items-center border-b-2 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  active
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {tab.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

const exampleWeek = [
  { day: 'Mon', minutes: 30, module: 'Bronchoscopy Foundations' },
  { day: 'Wed', minutes: 30, module: 'Bronchoscopy Foundations' },
  { day: 'Sat', minutes: 45, module: 'Synchronized Bronchoscopy' },
] as const

const exampleProgress = [
  { module: 'Bronchoscopy Foundations', done: 9, total: 14 },
  { module: '3D Anatomy', done: 1, total: 1 },
  { module: 'EBUS Guided Course', done: 2, total: 15 },
] as const

/** "My learning" for someone without an account: what it would hold, and how to get it. */
export function GuestMyLearning({ view }: { view: 'plan' | 'progress' }) {
  const isPlan = view === 'plan'
  return (
    <LmsPage>
      <MyLearningTabs />
      <FreeAccountPanel
        placement={view}
        next={isPlan ? '/plan' : '/progress'}
        headingLevel="h1"
        title={
          isPlan
            ? 'Build a study plan with a free account'
            : 'Track your progress with a free account'
        }
      />

      <div className="mt-10 grid gap-8 lg:grid-cols-2 lg:items-start">
        <figure className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
          <figcaption className="flex items-center justify-between gap-3 text-sm font-semibold">
            {isPlan ? 'A week in a study plan' : 'Progress across modules'}
            <Chip>Example</Chip>
          </figcaption>
          {isPlan ? (
            <ul className="mt-4 space-y-2">
              {exampleWeek.map((entry) => (
                <li
                  key={entry.day}
                  className="flex items-center gap-4 rounded-xl border border-border/80 bg-background px-4 py-3"
                >
                  <span className="w-9 text-sm font-semibold">{entry.day}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{entry.module}</span>
                  <span className="lms-num text-xs text-muted-foreground">{entry.minutes} min</span>
                </li>
              ))}
              <li className="inline-flex items-center gap-2 pt-2 text-xs text-muted-foreground">
                <CalendarCheck aria-hidden className="h-4 w-4" />
                Exports to your calendar.
              </li>
            </ul>
          ) : (
            <ul className="mt-4 space-y-4">
              {exampleProgress.map((entry) => (
                <li key={entry.module} className="space-y-1.5">
                  <span className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium">{entry.module}</span>
                    <span className="lms-num text-xs text-muted-foreground">
                      {entry.done} of {entry.total}
                    </span>
                  </span>
                  <ProgressBar
                    done={entry.done}
                    total={entry.total}
                    label={`${entry.module}: ${entry.done} of ${entry.total}`}
                    barClassName={entry.done === entry.total ? 'bg-emerald-500' : 'bg-primary'}
                  />
                </li>
              ))}
            </ul>
          )}
        </figure>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">Just looking around?</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Every course, simulator and quick challenge works without an account. A learning path
            gives you an order to follow.
          </p>
          <ul className="space-y-2 pt-1">
            {[
              { href: '/paths', label: 'Follow a learning path' },
              { href: '/catalog', label: 'Browse the modules' },
            ].map((link) => (
              <li key={link.href}>
                <Link href={link.href as Route} className={linkButton.quiet}>
                  {link.label}
                  <ArrowRight aria-hidden className="h-3.5 w-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </LmsPage>
  )
}
