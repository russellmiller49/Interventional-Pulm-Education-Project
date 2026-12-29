import type { LucideIcon } from 'lucide-react'
import { CalendarCheck, Home, LibraryBig, Users, Zap } from 'lucide-react'

import { areChallengesListed } from '@/features/module-beta/challenges/release'
import { PROGRAM_TOOLS_STAGE } from '@/features/site-interface/stage'

export interface ShellNavItem {
  readonly id: 'home' | 'catalog' | 'challenges' | 'learning' | 'programs'
  readonly label: string
  readonly href: string
  readonly icon: LucideIcon
  readonly description: string
  /** Other addresses that belong to this item. */
  readonly matches?: readonly string[]
  /** Shown but not usable yet. */
  readonly soon?: boolean
}

const items: readonly ShellNavItem[] = [
  {
    id: 'home',
    label: 'Home',
    href: '/',
    icon: Home,
    description: 'Where you left off, and what to do with the time you have',
    matches: ['/dashboard'],
  },
  {
    id: 'catalog',
    label: 'Modules',
    href: '/catalog',
    icon: LibraryBig,
    description: 'Every module by subject, and the paths through them',
    matches: ['/paths'],
  },
  {
    id: 'challenges',
    label: 'Quick challenges',
    href: '/challenges',
    icon: Zap,
    description: 'One problem on a live simulator, in about five minutes',
  },
  {
    id: 'learning',
    label: 'My learning',
    href: '/plan',
    icon: CalendarCheck,
    description: 'Your study plan and your progress',
    matches: ['/progress'],
  },
  {
    id: 'programs',
    label: 'Programs',
    href: '/programs',
    icon: Users,
    description: 'For fellowship programs and their directors',
    soon: PROGRAM_TOOLS_STAGE === 'coming-soon',
  },
]

export const shellNavItems: readonly ShellNavItem[] = items.filter(
  (item) => item.id !== 'challenges' || areChallengesListed,
)

export function normalizePath(pathname: string | null | undefined) {
  if (!pathname) return '/'
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

export function isNavItemActive(item: ShellNavItem, pathname: string, inCatalogModule: boolean) {
  if (item.id === 'catalog' && inCatalogModule) return true
  const targets = [item.href, ...(item.matches ?? [])]
  return targets.some((target) =>
    target === '/' ? pathname === '/' : pathname === target || pathname.startsWith(`${target}/`),
  )
}
