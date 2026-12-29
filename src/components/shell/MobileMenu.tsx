'use client'

import type { Route } from 'next'
import { useState } from 'react'
import { LogOut, Menu, Search, ShieldCheck, UserRound } from 'lucide-react'

import { LanguageSelector } from '@/components/layout/LanguageSelector'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { SignInLink, SignupLink } from '@/features/lms/components/FreeAccount'
import { catalogTracks, entriesInTrack } from '@/features/lms/catalog'
import type { ViewerState } from '@/features/lms/viewer/useViewer'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { ExitPreviewButton, ThemeChoice } from './AccountMenu'
import { BrandMark, BrandWordmark } from './BrandMark'
import { isNavItemActive, shellNavItems } from './nav'
import { SoonTag } from './SoonTag'
import { useSignOut } from './useSignOut'

interface MobileMenuProps {
  readonly pathname: string
  readonly activeModuleId?: string
  readonly viewer: ViewerState
  readonly guest: boolean
  readonly onSearch: () => void
}

const rowClass =
  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function MobileMenu({ pathname, activeModuleId, viewer, guest, onSearch }: MobileMenuProps) {
  const [open, setOpen] = useState(false)
  const { signOut, signingOut } = useSignOut()
  const close = () => setOpen(false)
  const account = viewer.account

  return (
    <div className="ms-auto hidden items-center gap-1" data-site-nav="mobile">
      <button
        type="button"
        onClick={onSearch}
        aria-label="Search"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search aria-hidden className="h-5 w-5" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            aria-label="Open menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Menu aria-hidden className="h-5 w-5" />
          </button>
        </SheetTrigger>
        <SheetContent
          side="left"
          aria-label="Menu"
          className="lms-surface flex h-full w-[min(22rem,90vw)] flex-col gap-0 bg-background p-0"
        >
          <SheetHeader className="mb-0 border-b border-border/70 px-5 py-4">
            <SheetTitle className="flex items-center gap-2.5">
              <BrandMark />
              <BrandWordmark />
            </SheetTitle>
            <SheetDescription className="sr-only">Site navigation</SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-3 py-4">
            {guest ? (
              <div className="mb-4 space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
                <p className="text-sm leading-6 text-foreground">
                  A free account tracks your progress and builds you a study plan.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <SignupLink placement="menu" onClick={close} />
                  <SignInLink onClick={close} />
                </div>
              </div>
            ) : null}
            <nav aria-label="Primary" className="space-y-0.5">
              {shellNavItems.map((item) => {
                const Icon = item.icon
                const active = isNavItemActive(item, pathname, Boolean(activeModuleId))
                return (
                  <Link
                    key={item.id}
                    href={item.href as Route}
                    onClick={close}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      rowClass,
                      active ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted',
                    )}
                  >
                    <Icon aria-hidden className="h-[18px] w-[18px]" />
                    {item.label}
                    {item.soon ? <SoonTag /> : null}
                  </Link>
                )
              })}
            </nav>

            <div className="mt-6 space-y-5 px-3">
              {catalogTracks.map((track) => (
                <section key={track.id}>
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {track.shortTitle}
                  </h2>
                  <ul className="mt-1.5 space-y-0.5">
                    {entriesInTrack(track.id).map((entry) => (
                      <li key={entry.id}>
                        <Link
                          href={`/catalog/${entry.id}` as Route}
                          onClick={close}
                          className={cn(
                            '-mx-2 block rounded-md px-2 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            entry.id === activeModuleId
                              ? 'font-medium text-primary'
                              : 'text-foreground hover:bg-muted',
                          )}
                        >
                          {entry.shortTitle}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-border/70 px-5 py-4">
            {guest ? null : (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {account ? account.displayName : 'This device'}
                </p>
                {account?.email ? (
                  <p className="truncate text-xs text-muted-foreground">{account.email}</p>
                ) : null}
              </div>
            )}
            <ThemeChoice />
            <LanguageSelector className="w-full [&_select]:w-full" />
            <div className="-mx-2.5">
              {guest ? null : (
                <Link
                  href={'/account' as Route}
                  onClick={close}
                  className={cn(rowClass, 'px-2.5 py-2 text-sm font-normal hover:bg-muted')}
                >
                  <UserRound aria-hidden className="h-4 w-4 text-muted-foreground" />
                  Account and focus
                </Link>
              )}
              {account?.isAdmin ? (
                <Link
                  href={'/admin' as Route}
                  onClick={close}
                  className={cn(rowClass, 'px-2.5 py-2 text-sm font-normal hover:bg-muted')}
                >
                  <ShieldCheck aria-hidden className="h-4 w-4 text-muted-foreground" />
                  Site administration
                </Link>
              ) : null}
              <ExitPreviewButton />
              {account ? (
                <button
                  type="button"
                  onClick={signOut}
                  disabled={signingOut}
                  className={cn(rowClass, 'w-full px-2.5 py-2 text-sm font-normal hover:bg-muted')}
                >
                  <LogOut aria-hidden className="h-4 w-4 text-muted-foreground" />
                  {signingOut ? 'Signing out' : 'Sign out'}
                </button>
              ) : null}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
