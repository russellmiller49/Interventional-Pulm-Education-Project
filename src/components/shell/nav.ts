import type { LucideIcon } from 'lucide-react'
import { BarChart3, CalendarCheck, Home, LibraryBig, Route as RouteIcon, Users } from 'lucide-react'

export interface ShellNavItem {
  readonly id: string
  readonly label: string
  readonly href: string
  readonly icon: LucideIcon
  readonly description: string
  /** Other addresses that belong to this item. */
  readonly matches?: readonly string[]
}

export const shellNavItems: readonly ShellNavItem[] = [
  {
    id: 'home',
    label: 'Home',
    href: '/',
    icon: Home,
    description: 'Where you left off, today’s plan and what is assigned to you',
    matches: ['/dashboard'],
  },
  {
    id: 'catalog',
    label: 'Catalog',
    href: '/catalog',
    icon: LibraryBig,
    description: 'Every module, by track',
  },
  {
    id: 'paths',
    label: 'Paths',
    href: '/paths',
    icon: RouteIcon,
    description: 'Recommended orders through modules that belong together',
  },
  {
    id: 'plan',
    label: 'My plan',
    href: '/plan',
    icon: CalendarCheck,
    description: 'Your study plan: what, by when, and how much each day',
  },
  {
    id: 'progress',
    label: 'Progress',
    href: '/progress',
    icon: BarChart3,
    description: 'What you have opened and reviewed, and your completion record',
  },
  {
    id: 'programs',
    label: 'Program',
    href: '/programs',
    icon: Users,
    description: 'Your training program, its assignments, and director tools',
  },
]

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
