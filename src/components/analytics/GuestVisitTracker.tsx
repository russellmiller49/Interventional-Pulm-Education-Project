'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import {
  GUEST_VISIT_ENDPOINT,
  GUEST_VISIT_STORAGE_KEY,
  guestPageKey,
  MAX_GUEST_ACTIVE_SECONDS,
} from '@/lib/guest-visits'
import { hasSessionCookie } from '@/lib/site-auth/session-cookie'

const FIRST_REPORT_MS = 5_000

interface StoredVisit {
  campaign?: string
  id: string
  referrer?: string
  source?: string
}

let memoryVisit: StoredVisit | null = null

/**
 * Reports that a visitor without an account opened a page, how long it was on screen and whether
 * they used it. The visit id is random and lives in session storage, so it ends with the tab.
 */
export function GuestVisitTracker() {
  const pathname = usePathname()

  useEffect(() => {
    if (!pathname || !guestPageKey(pathname) || !mayCountVisit()) return

    const path = pathname
    const visit = currentVisit()
    if (!visit) return

    let visibleSince = document.visibilityState === 'visible' ? Date.now() : null
    let activeMs = 0
    let interacted = false
    let lastReport = ''

    function pauseClock() {
      if (visibleSince !== null) activeMs += Date.now() - visibleSince
      visibleSince = null
    }

    function report() {
      const visibleMs = visibleSince === null ? 0 : Date.now() - visibleSince
      const activeSeconds = Math.round((activeMs + visibleMs) / 1000)
      // Never on screen, or left at once: not a visit.
      if (activeSeconds < 1 || hasSessionCookie(cookieNames())) return

      const { id: visitId, ...origin } = visit as StoredVisit
      const body = JSON.stringify({
        ...origin,
        activeSeconds: Math.min(activeSeconds, MAX_GUEST_ACTIVE_SECONDS),
        interacted,
        path,
        visitId,
      })
      if (body === lastReport) return
      lastReport = body
      send(body)
    }

    function handleVisibility() {
      if (document.visibilityState === 'hidden') {
        pauseClock()
        report()
      } else {
        visibleSince ??= Date.now()
      }
    }

    function handleUse(event: Event) {
      if (event.target instanceof Element && event.target.closest('#main-content')) {
        interacted = true
      }
    }

    // A click inside a framed simulator reaches this page only as the window losing focus to it.
    function handleBlur() {
      if (document.activeElement instanceof HTMLIFrameElement) interacted = true
    }

    const firstReport = window.setTimeout(report, FIRST_REPORT_MS)
    window.addEventListener('pagehide', report)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('visibilitychange', handleVisibility)
    document.addEventListener('pointerdown', handleUse, { capture: true, passive: true })
    document.addEventListener('keydown', handleUse, true)

    return () => {
      window.clearTimeout(firstReport)
      window.removeEventListener('pagehide', report)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('visibilitychange', handleVisibility)
      document.removeEventListener('pointerdown', handleUse, true)
      document.removeEventListener('keydown', handleUse, true)
      pauseClock()
      report()
    }
  }, [pathname])

  return null
}

function cookieNames() {
  return document.cookie.split(';').map((cookie) => cookie.split('=')[0].trim())
}

function mayCountVisit() {
  const { doNotTrack, globalPrivacyControl } = navigator as Navigator & {
    globalPrivacyControl?: boolean
  }
  return doNotTrack !== '1' && !globalPrivacyControl && !hasSessionCookie(cookieNames())
}

/** This tab's visit, started on its first page with where the visitor came from. */
function currentVisit(): StoredVisit | null {
  try {
    const stored = JSON.parse(
      window.sessionStorage.getItem(GUEST_VISIT_STORAGE_KEY) ?? 'null',
    ) as StoredVisit | null
    if (stored?.id) return stored
  } catch {
    // Storage is refused or unreadable: keep the visit in memory instead.
  }
  if (memoryVisit) return memoryVisit
  // Old browsers, and pages served without https.
  if (typeof crypto?.randomUUID !== 'function') return null

  const query = new URLSearchParams(window.location.search)
  memoryVisit = {
    campaign: query.get('utm_campaign') ?? undefined,
    id: crypto.randomUUID(),
    referrer: externalReferrer(),
    source: query.get('utm_source') ?? undefined,
  }
  try {
    window.sessionStorage.setItem(GUEST_VISIT_STORAGE_KEY, JSON.stringify(memoryVisit))
  } catch {
    // The copy in memory lasts until the page is reloaded.
  }
  return memoryVisit
}

function externalReferrer() {
  try {
    const { hostname } = new URL(document.referrer)
    return hostname === window.location.hostname ? undefined : hostname
  } catch {
    return undefined
  }
}

function send(body: string) {
  if (
    navigator.sendBeacon?.(GUEST_VISIT_ENDPOINT, new Blob([body], { type: 'application/json' }))
  ) {
    return
  }
  void fetch(GUEST_VISIT_ENDPOINT, {
    body,
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    method: 'POST',
  }).catch(() => {
    // Counting never interrupts the page.
  })
}
