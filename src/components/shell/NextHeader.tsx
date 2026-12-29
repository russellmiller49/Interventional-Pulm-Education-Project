'use client'

import type { Route } from 'next'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'

import { catalogEntryForPath } from '@/features/lms/catalog'
import { SITE_INTERFACE_STAGE } from '@/features/site-interface/stage'
import { SignInLink, SignupLink } from '@/features/lms/components/FreeAccount'
import { useIsGuest, useViewer } from '@/features/lms/viewer/useViewer'
import { Link, usePathname } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { AccountMenu } from './AccountMenu'
import { BrandMark, BrandWordmark } from './BrandMark'
import { CatalogMenu } from './CatalogMenu'
import { CommandPalette } from './CommandPalette'
import { MobileMenu } from './MobileMenu'
import { isNavItemActive, normalizePath, shellNavItems } from './nav'
import { SoonTag } from './SoonTag'
import { useDismiss } from './useDismiss'

const linkClass =
  'relative inline-flex h-14 items-center gap-1 whitespace-nowrap px-2.5 text-sm xl:px-3 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'

function activeBar(active: boolean) {
  return cn(
    'after:absolute after:inset-x-2.5 xl:after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors',
    active
      ? 'text-foreground after:bg-primary'
      : 'text-muted-foreground after:bg-transparent hover:text-foreground',
  )
}

/** The header of the rebuilt interface. Rendered inside `<header id="site-header">`. */
export function NextHeader() {
  const pathname = normalizePath(usePathname())
  const viewer = useViewer()
  const guest = useIsGuest()
  const activeModule = catalogEntryForPath(pathname)
  // The menu belongs to the page it was opened on, so any navigation closes it.
  const [catalogOpenOn, setCatalogOpenOn] = useState<string | null>(null)
  const catalogOpen = catalogOpenOn === pathname
  const [searchOpen, setSearchOpen] = useState(false)
  const catalogButtonRef = useRef<HTMLButtonElement>(null)
  const catalogPanelRef = useRef<HTMLDivElement>(null)
  const closeCatalog = useCallback(() => setCatalogOpenOn(null), [])
  useDismiss(catalogOpen, [catalogButtonRef, catalogPanelRef], closeCatalog)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((value) => !value)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="lms-surface relative" data-shell="next">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-2 px-4 sm:px-6">
        <Link
          href={'/' as Route}
          aria-label="interventionalpulm home"
          className="me-1 flex shrink-0 xl:me-3 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <BrandMark />
          <BrandWordmark className="hidden sm:inline" />
        </Link>

        <nav aria-label="Primary" className="flex items-center" data-site-nav="desktop">
          {shellNavItems.map((item) => {
            const active = isNavItemActive(item, pathname, Boolean(activeModule))
            if (item.id === 'catalog') {
              return (
                <button
                  key={item.id}
                  ref={catalogButtonRef}
                  type="button"
                  aria-expanded={catalogOpen}
                  aria-controls="shell-catalog-menu"
                  onClick={() => setCatalogOpenOn(catalogOpen ? null : pathname)}
                  className={cn(linkClass, activeBar(active || catalogOpen))}
                >
                  {item.label}
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      'h-3.5 w-3.5 transition-transform motion-reduce:transition-none',
                      catalogOpen && 'rotate-180',
                    )}
                  />
                </button>
              )
            }
            return (
              <Link
                key={item.id}
                href={item.href as Route}
                aria-current={active ? 'page' : undefined}
                className={cn(linkClass, activeBar(active))}
              >
                {item.label}
                {item.soon ? <SoonTag /> : null}
              </Link>
            )
          })}
        </nav>

        <div className="ms-auto flex items-center gap-2" data-site-nav="desktop">
          {SITE_INTERFACE_STAGE === 'preview' ? (
            <span
              title="You are previewing the rebuilt interface. Other visitors still see the current site."
              className="hidden rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-300 2xl:inline-block"
            >
              Preview
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-full border border-border/80 bg-muted/50 text-sm text-muted-foreground transition-colors hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring 2xl:w-52 2xl:justify-start 2xl:px-3"
          >
            <Search aria-hidden className="h-4 w-4" />
            <span className="hidden flex-1 text-left 2xl:block">Search</span>
            <kbd className="hidden rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium 2xl:block">
              ⌘K
            </kbd>
          </button>
          {guest ? (
            <>
              <SignInLink className="inline-flex shrink-0 whitespace-nowrap h-9 items-center rounded-full px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              <SignupLink
                placement="header"
                className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/25 transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span className="xl:hidden">Sign up free</span>
                <span className="hidden xl:inline">Create a free account</span>
              </SignupLink>
            </>
          ) : null}
          <AccountMenu viewer={viewer} guest={guest} />
        </div>

        <MobileMenu
          pathname={pathname}
          activeModuleId={activeModule?.id}
          viewer={viewer}
          guest={guest}
          onSearch={() => setSearchOpen(true)}
        />
      </div>

      {catalogOpen ? (
        <div
          ref={catalogPanelRef}
          id="shell-catalog-menu"
          className="absolute inset-x-0 top-full z-40 border-b border-border/80 bg-popover shadow-xl"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6">
            <CatalogMenu activeModuleId={activeModule?.id} onNavigate={closeCatalog} />
          </div>
        </div>
      ) : null}

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}
