'use client'

import type { Route } from 'next'
import type { ReactNode } from 'react'
import { ArrowRight, BarChart3, CalendarCheck, Headphones, MonitorSmartphone } from 'lucide-react'

import { Link, usePathname } from '@/i18n/navigation'
import { recordGuestEvent, type SignupPlacement } from '@/lib/guest-metrics/events'
import { cn } from '@/lib/cn'

import { Panel, linkButton } from './primitives'

/*
 * What a free account adds, said the same way everywhere. Reading, simulators and challenges need
 * no account; a study plan and saved progress do. Nothing here may promise more than the account
 * does (`docs/site-rebuild.md`, "What an account keeps").
 */

/** Registration and sign-in come back to the page the reader was on. */
function withReturn(path: '/signup' | '/login', next: string) {
  return `${path}?next=${encodeURIComponent(next === '/' ? '/dashboard' : next)}` as Route
}

export function SignupLink({
  placement,
  next,
  children = 'Create a free account',
  className,
  onClick,
}: {
  placement: SignupPlacement
  /** Where to land afterwards. The page the link is on, unless told otherwise. */
  next?: string
  children?: ReactNode
  className?: string
  onClick?: () => void
}) {
  const pathname = usePathname()
  return (
    <Link
      href={withReturn('/signup', next ?? pathname)}
      prefetch={false}
      onClick={() => {
        recordGuestEvent('signup_select', placement)
        onClick?.()
      }}
      className={className ?? linkButton.primary}
    >
      {children}
    </Link>
  )
}

export function SignInLink({
  next,
  children = 'Sign in',
  className,
  onClick,
}: {
  next?: string
  children?: ReactNode
  className?: string
  onClick?: () => void
}) {
  const pathname = usePathname()
  return (
    <Link
      href={withReturn('/login', next ?? pathname)}
      prefetch={false}
      onClick={onClick}
      className={className ?? linkButton.quiet}
    >
      {children}
    </Link>
  )
}

export const accountBenefits = [
  {
    icon: CalendarCheck,
    title: 'A study plan that fits your week',
    detail:
      'Choose what you want to learn and how many minutes you have on which days. The plan sets the order and tells you when you will finish.',
  },
  {
    icon: BarChart3,
    title: 'Your progress, kept',
    detail:
      'See which sections you have finished in each module, pick up where you stopped, and print a completion record.',
  },
  {
    icon: MonitorSmartphone,
    title: 'The same place on every device',
    detail: 'Start on your phone and carry on at a workstation, with your plan and progress there.',
  },
  {
    icon: Headphones,
    title: 'The audio, too',
    detail: 'Listen to the board review chapters and the journal club podcasts.',
  },
] as const

/** The wide panel: what the account adds, and that nothing else needs one. */
export function FreeAccountPanel({
  placement,
  next,
  title = 'Track your progress and build a study plan',
  headingLevel: Heading = 'h2',
  className,
}: {
  placement: SignupPlacement
  next?: string
  title?: string
  headingLevel?: 'h1' | 'h2'
  className?: string
}) {
  return (
    <Panel
      aria-label="Free account"
      className={cn('border-primary/25 bg-primary/5 p-6 sm:p-8', className)}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
            Free account
          </p>
          <Heading className="mt-2 text-balance text-2xl font-semibold tracking-tight md:text-[1.75rem]">
            {title}
          </Heading>
          <p className="mt-2 text-[15px] leading-7 text-muted-foreground">
            Every course and simulator here is open without signing up. To track what you have done
            and follow a learning plan, create an account. It is free.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3">
          <SignupLink
            placement={placement}
            next={next}
            className={cn(linkButton.primary, 'h-11 px-6 text-[15px]')}
          >
            Create a free account
            <ArrowRight aria-hidden className="h-4 w-4" />
          </SignupLink>
          <SignInLink next={next}>I already have one</SignInLink>
        </div>
      </div>
      <ul className="mt-7 grid gap-5 border-t border-primary/15 pt-6 sm:grid-cols-2 xl:grid-cols-4">
        {accountBenefits.map((benefit) => {
          const Icon = benefit.icon
          return (
            <li key={benefit.title} className="flex gap-3">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-background text-primary shadow-sm">
                <Icon aria-hidden className="h-[18px] w-[18px]" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-foreground">{benefit.title}</span>
                <span className="mt-0.5 block text-sm leading-6 text-muted-foreground">
                  {benefit.detail}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

/** The small form, for a side column or under a list. */
export function FreeAccountNote({
  placement,
  next,
  title,
  children,
  className,
}: {
  placement: SignupPlacement
  next?: string
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <Panel
      as="aside"
      aria-label="Free account"
      className={cn('space-y-3 border-primary/25 bg-primary/5', className)}
    >
      <p className="text-base font-semibold text-foreground">{title}</p>
      <p className="text-sm leading-6 text-muted-foreground">{children}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
        <SignupLink placement={placement} next={next} />
        <SignInLink next={next} />
      </div>
    </Panel>
  )
}
