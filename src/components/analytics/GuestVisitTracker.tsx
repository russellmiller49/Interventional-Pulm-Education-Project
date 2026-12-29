'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { stripLocalePrefix } from '@/i18n/path'
import { defaultLocale } from '@/i18n/locale'
import { GUEST_EVENT, type GuestEventDetail } from '@/lib/guest-metrics/events'
import { guestOrigin, type GuestOrigin } from '@/lib/guest-metrics/origin'
import { guestPage } from '@/lib/guest-metrics/pages'
import {
  GUEST_VISIT_ENDPOINT,
  GUEST_VISIT_STORAGE_KEY,
  MAX_GUEST_ACTIVE_SECONDS,
  MAX_GUEST_EVENTS_PER_REPORT,
  MAX_GUEST_VIEWS,
  OLD_GUEST_VISIT_STORAGE_KEY,
} from '@/lib/guest-visits'
import { browserHasSession } from '@/lib/site-auth/session-cookie'

/** How often the clock is looked at. A report goes out only when enough has been added. */
const TICK_MS = 5_000

interface StoredVisit {
  readonly id: string
  readonly landing: string
  readonly origin: GuestOrigin
  /** Pages opened in this tab so far. */
  views: number
  /** Events already counted, as `event subject`. Each counts once in a visit. */
  events: string[]
}

let memoryVisit: StoredVisit | null = null

/**
 * Seconds on screen that must be added before the next report. Reading time is worth most early:
 * reports at 5, 30 and 60 seconds, then each minute, then every five minutes after ten.
 */
export function secondsToNextReport(reported: number | null) {
  if (reported === null) return 5
  if (reported < 30) return 30 - reported
  if (reported < 60) return 60 - reported
  return reported < 600 ? 60 : 300
}

/**
 * Counts a visit by someone without an account: which of the listed pages they opened, how long
 * each was on screen, whether they used it, and a short list of actions (`guest-metrics/events`).
 * The visit id is random and lives in session storage, so it ends with the tab.
 *
 * Every report carries the page's totals so far, so one that is repeated or arrives late changes
 * nothing, and one that is lost is made good by the next.
 */
export function GuestVisitTracker() {
  const pathname = usePathname()

  useEffect(() => {
    const page = pathname ? guestPage(pathname) : null
    if (!page || !mayCountVisit()) return
    const visit = currentVisit(page.page)
    const view = randomId()
    if (!visit || !view || visit.views >= MAX_GUEST_VIEWS) return

    visit.views += 1
    const position = visit.views
    keep(visit)

    const locale = stripLocalePrefix(pathname).locale ?? defaultLocale
    let visibleSince = document.visibilityState === 'visible' ? Date.now() : null
    let activeMs = 0
    let interacted = false
    let reported: { seconds: number; interacted: boolean } | null = null
    let waiting: GuestEventDetail[] = []

    function activeSeconds() {
      const visibleMs = visibleSince === null ? 0 : Date.now() - visibleSince
      return Math.min(Math.floor((activeMs + visibleMs) / 1000), MAX_GUEST_ACTIVE_SECONDS)
    }

    function pauseClock() {
      if (visibleSince !== null) activeMs += Date.now() - visibleSince
      visibleSince = null
    }

    function report() {
      const seconds = activeSeconds()
      const changed = !reported || seconds > reported.seconds || interacted !== reported.interacted
      // Never on screen, or left at once with nothing done: not a visit.
      if (waiting.length === 0 && (seconds < 1 || !changed)) return
      // Asked again every time: they may have signed in, or switched the signal on, since.
      if (!mayCountVisit()) return

      send(
        JSON.stringify({
          visit: visit!.id,
          view,
          position,
          ...page,
          landing: visit!.landing,
          locale,
          interface:
            document.documentElement.getAttribute('data-interface') === 'next' ? 'next' : 'current',
          seconds,
          interacted,
          origin: visit!.origin,
          events: waiting.slice(0, MAX_GUEST_EVENTS_PER_REPORT),
        }),
      )
      waiting = waiting.slice(MAX_GUEST_EVENTS_PER_REPORT)
      reported = { seconds, interacted }
    }

    function handleTick() {
      const since = activeSeconds() - (reported?.seconds ?? 0)
      if (visibleSince !== null && since >= secondsToNextReport(reported?.seconds ?? null)) report()
    }

    function handleVisibility() {
      if (document.visibilityState === 'hidden') {
        pauseClock()
        report()
      } else {
        visibleSince ??= Date.now()
      }
    }

    // A link leads away from the page, and moving the focus only looks at it. Neither is using it.
    function handleUse(event: Event) {
      if (!(event.target instanceof Element) || event.target.closest('a[href]')) return
      if (event instanceof KeyboardEvent && NOT_USE_KEYS.has(event.key)) return
      if (event.target.closest('#main-content')) interacted = true
    }

    // A click inside a framed simulator reaches this page only as the window losing focus to it.
    function handleBlur() {
      if (document.activeElement instanceof HTMLIFrameElement) interacted = true
    }

    function handleEvent(event: Event) {
      const detail = (event as CustomEvent<GuestEventDetail>).detail
      const name = `${detail.event} ${detail.subject}`
      if (visit!.events.includes(name)) return
      visit!.events.push(name)
      keep(visit!)
      waiting.push({ event: detail.event, subject: detail.subject })
      // The press that is counted often opens another page, so it does not wait.
      report()
    }

    const tick = window.setInterval(handleTick, TICK_MS)
    window.addEventListener('pagehide', report)
    window.addEventListener('blur', handleBlur)
    window.addEventListener(GUEST_EVENT, handleEvent)
    document.addEventListener('visibilitychange', handleVisibility)
    document.addEventListener('pointerdown', handleUse, { capture: true, passive: true })
    document.addEventListener('keydown', handleUse, true)

    return () => {
      window.clearInterval(tick)
      window.removeEventListener('pagehide', report)
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener(GUEST_EVENT, handleEvent)
      document.removeEventListener('visibilitychange', handleVisibility)
      document.removeEventListener('pointerdown', handleUse, true)
      document.removeEventListener('keydown', handleUse, true)
      pauseClock()
      report()
    }
  }, [pathname])

  return null
}

const NOT_USE_KEYS = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'])

function mayCountVisit() {
  const { doNotTrack, globalPrivacyControl } = navigator as Navigator & {
    globalPrivacyControl?: boolean
  }
  return doNotTrack !== '1' && !globalPrivacyControl && !browserHasSession()
}

/** Null in old browsers, and on pages served without https. */
function randomId() {
  return typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : null
}

/** This tab's visit, started on its first counted page with where the visitor came from. */
function currentVisit(page: string): StoredVisit | null {
  try {
    window.sessionStorage.removeItem(OLD_GUEST_VISIT_STORAGE_KEY)
    const stored = JSON.parse(
      window.sessionStorage.getItem(GUEST_VISIT_STORAGE_KEY) ?? 'null',
    ) as StoredVisit | null
    if (stored?.id && stored.origin && Array.isArray(stored.events)) return stored
  } catch {
    // Storage is refused or unreadable: keep the visit in memory instead.
  }
  if (memoryVisit) return memoryVisit
  const id = randomId()
  if (!id) return null

  const query = new URLSearchParams(window.location.search)
  memoryVisit = {
    id,
    landing: page,
    // Reduced to the lists in `guest-metrics/origin` before it is kept or sent.
    origin: guestOrigin({
      source: query.get('utm_source'),
      medium: query.get('utm_medium'),
      campaign: query.get('utm_campaign'),
      referrerHost: externalReferrer(),
    }),
    views: 0,
    events: [],
  }
  return memoryVisit
}

function keep(visit: StoredVisit) {
  try {
    window.sessionStorage.setItem(GUEST_VISIT_STORAGE_KEY, JSON.stringify(visit))
  } catch {
    // The copy in memory lasts until the page is reloaded.
  }
}

function externalReferrer() {
  try {
    const { hostname } = new URL(document.referrer)
    return hostname === window.location.hostname ? null : hostname
  } catch {
    return null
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
