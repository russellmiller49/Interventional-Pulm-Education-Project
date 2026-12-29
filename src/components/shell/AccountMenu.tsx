'use client'

import type { Route } from 'next'
import { useCallback, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  LogOut,
  Monitor,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserRound,
  Users,
} from 'lucide-react'

import { LanguageSelector } from '@/components/layout/LanguageSelector'
import { useTheme } from '@/components/layout/theme-provider'
import { setInterfacePreview } from '@/features/site-interface/client'
import { SITE_INTERFACE_STAGE } from '@/features/site-interface/stage'
import type { ViewerState } from '@/features/lms/viewer/useViewer'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/cn'

import { useDismiss } from './useDismiss'
import { useSignOut } from './useSignOut'

const themes = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

const itemClass =
  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function ThemeChoice() {
  const { theme, setTheme } = useTheme()
  return (
    <div
      role="radiogroup"
      aria-label="Appearance"
      className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1"
    >
      {themes.map((option) => {
        const Icon = option.icon
        const selected = theme === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setTheme(option.value)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              selected
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon aria-hidden className="h-3.5 w-3.5" />
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/** Leave the preview: back to the current site in this browser. */
export function ExitPreviewButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false)
  if (SITE_INTERFACE_STAGE !== 'preview') return null
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        if (await setInterfacePreview(false)) window.location.assign('/')
        else setBusy(false)
      }}
      className={cn(itemClass, className)}
    >
      <ArrowLeftRight aria-hidden className="h-4 w-4 text-muted-foreground" />
      Return to the current site
    </button>
  )
}

/** The learner's account; for a guest, the display settings, beside the sign-up buttons. */
export function AccountMenu({ viewer, guest }: { viewer: ViewerState; guest: boolean }) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const { signOut, signingOut } = useSignOut()
  useDismiss(open, [buttonRef, panelRef], close)

  const account = viewer.account
  const label = account
    ? `Account: ${account.displayName}`
    : guest
      ? 'Display and language'
      : 'Account'

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold ring-offset-background transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          guest
            ? 'text-muted-foreground hover:bg-muted hover:text-foreground'
            : 'bg-primary/10 text-primary hover:bg-primary/15',
        )}
      >
        {account ? (
          account.initials
        ) : guest ? (
          <SlidersHorizontal aria-hidden className="h-4 w-4" />
        ) : (
          <UserRound aria-hidden className="h-4 w-4" />
        )}
      </button>

      {open ? (
        <div
          ref={panelRef}
          role="menu"
          aria-label={label}
          className="absolute end-0 top-[calc(100%+0.5rem)] z-50 w-72 rounded-2xl border border-border/80 bg-popover p-2 shadow-xl"
        >
          {guest ? null : (
            <>
              <div className="px-2.5 pb-2 pt-1.5">
                <p className="truncate text-sm font-semibold text-foreground">
                  {account ? account.displayName : 'This device'}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {account
                    ? account.email
                    : 'No account on this server: progress stays in this browser.'}
                </p>
              </div>
              <div className="border-t border-border/70 py-1">
                <Link
                  href={'/account' as Route}
                  role="menuitem"
                  onClick={close}
                  className={itemClass}
                >
                  <UserRound aria-hidden className="h-4 w-4 text-muted-foreground" />
                  Account and focus
                </Link>
                <Link
                  href={'/programs' as Route}
                  role="menuitem"
                  onClick={close}
                  className={itemClass}
                >
                  <Users aria-hidden className="h-4 w-4 text-muted-foreground" />
                  Training program
                </Link>
                {account?.isAdmin ? (
                  <Link
                    href={'/admin' as Route}
                    role="menuitem"
                    onClick={close}
                    className={itemClass}
                  >
                    <ShieldCheck aria-hidden className="h-4 w-4 text-muted-foreground" />
                    Site administration
                  </Link>
                ) : null}
              </div>
            </>
          )}
          <div className={cn('space-y-2 px-2.5 py-3', !guest && 'border-t border-border/70')}>
            <ThemeChoice />
            <LanguageSelector className="w-full [&_select]:w-full" />
          </div>
          <div className="border-t border-border/70 pt-1">
            <ExitPreviewButton />
            {account ? (
              <button
                type="button"
                role="menuitem"
                onClick={signOut}
                disabled={signingOut}
                className={itemClass}
              >
                <LogOut aria-hidden className="h-4 w-4 text-muted-foreground" />
                {signingOut ? 'Signing out' : 'Sign out'}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
