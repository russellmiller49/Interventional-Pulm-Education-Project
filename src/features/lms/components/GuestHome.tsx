'use client'

import type { Route } from 'next'
import { useMemo, useSyncExternalStore } from 'react'
import { ArrowRight, Zap } from 'lucide-react'

import type { Challenge } from '@/features/module-beta/challenges/catalog'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import type { CatalogModule, LearningPath } from '../catalog/types'
import { ACTIVITY_CHANGED_EVENT, readActivity } from '../progress/activity'
import { FreeAccountPanel } from './FreeAccount'
import { PathSection, TrackSection } from './HomeSections'
import { LmsPage, linkButton } from './primitives'
import { TimePicker } from './TimePicker'

function subscribeActivity(onChange: () => void) {
  window.addEventListener(ACTIVITY_CHANGED_EVENT, onChange)
  return () => window.removeEventListener(ACTIVITY_CHANGED_EVENT, onChange)
}

/** `moduleId href` of what was last open in this browser, as one comparable value. */
function lastOpened() {
  const latest = Object.entries(readActivity()).sort((a, b) =>
    b[1].lastOpenedAt.localeCompare(a[1].lastOpenedAt),
  )[0]
  return latest ? `${latest[0]} ${latest[1].lastHref}` : ''
}

interface GuestHomeProps {
  readonly modules: readonly CatalogModule[]
  readonly paths: readonly LearningPath[]
  readonly challenges: readonly Challenge[]
}

/** The home page for someone without an account: what is here, and something to start now. */
export function GuestHome({ modules, paths, challenges }: GuestHomeProps) {
  const last = useSyncExternalStore(subscribeActivity, lastOpened, () => '')
  const resume = useMemo(() => {
    const [moduleId, href] = last.split(' ')
    const entry = modules.find((item) => item.id === moduleId)
    return entry ? { entry, href: href || entry.path } : null
  }, [last, modules])

  return (
    <LmsPage className="space-y-14">
      <header className="max-w-4xl pt-2 md:pt-4">
        <h1 className="text-balance text-4xl font-semibold tracking-tight md:text-5xl md:leading-[1.08]">
          Learn interventional pulmonology and critical care by doing it
        </h1>
        <p className="mt-4 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
          Guided courses, simulators and board review for fellows and practicing clinicians. Start
          any course or simulator now, no account needed.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {challenges.length > 0 ? (
            <Link
              href={'/challenges' as Route}
              className={cn(linkButton.primary, 'h-11 px-6 text-[15px]')}
            >
              <Zap aria-hidden className="h-4 w-4" />
              Try a quick challenge
            </Link>
          ) : null}
          <Link
            href={'/catalog' as Route}
            className={cn(
              challenges.length > 0 ? linkButton.secondary : linkButton.primary,
              'h-11 px-6 text-[15px]',
            )}
          >
            Browse the modules
          </Link>
        </div>
        {resume ? (
          <p className="mt-6 text-sm text-muted-foreground">
            Last open in this browser:{' '}
            <Link href={resume.href as Route} className={linkButton.quiet}>
              {resume.entry.title}
              <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </Link>
          </p>
        ) : null}
      </header>

      <TimePicker modules={modules} challenges={challenges} />
      <TrackSection modules={modules} />
      <FreeAccountPanel placement="home" next="/plan" />
      <PathSection paths={paths} modules={modules} />
    </LmsPage>
  )
}
