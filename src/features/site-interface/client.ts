'use client'

import { useLayoutEffect, useSyncExternalStore } from 'react'
import { useLocale } from 'next-intl'

import {
  SITE_INTERFACE_ATTRIBUTE,
  SITE_INTERFACE_COOKIE,
  SITE_INTERFACE_COOKIE_ON,
  SITE_INTERFACE_STAGE,
  interfaceServesLocale,
} from './stage'

/*
 * Which interface this browser is showing, for client components.
 *
 * The site's pages are prerendered, so during `preview` the server cannot know who is asking and
 * always sends the current interface. The switch therefore happens in the browser: an inline
 * script (`InterfaceBootScript`) marks the document before first paint, the stylesheet hides the
 * current header and footer on a marked document, and this store tells the shell to mount the new
 * ones. In production the cookie alone is not enough: the server confirms once per tab that the
 * account may preview. At `live` the server renders the new interface directly and none of this
 * runs.
 */

const CONFIRMED_KEY = 'ip-interface:confirmed'
const CHANGE_EVENT = 'ip-interface:change'
const previewOpenToAll = process.env.NODE_ENV !== 'production'

let confirmation: 'unknown' | 'pending' | 'yes' | 'no' = 'unknown'

function previewCookieOn() {
  return document.cookie
    .split('; ')
    .some((entry) => entry === `${SITE_INTERFACE_COOKIE}=${SITE_INTERFACE_COOKIE_ON}`)
}

function markDocument(active: boolean) {
  const root = document.documentElement
  if (active) root.setAttribute(SITE_INTERFACE_ATTRIBUTE, 'next')
  else root.removeAttribute(SITE_INTERFACE_ATTRIBUTE)
}

function notify() {
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function readConfirmation() {
  if (confirmation !== 'unknown') return confirmation
  try {
    const stored = window.sessionStorage.getItem(CONFIRMED_KEY)
    if (stored === 'yes' || stored === 'no') confirmation = stored
  } catch {
    // storage refused: ask the server instead
  }
  return confirmation
}

function confirmWithServer() {
  confirmation = 'pending'
  void fetch('/api/site-interface', { cache: 'no-store', credentials: 'same-origin' })
    .then((response) => (response.ok ? response.json() : { active: false }))
    .then((body: { active?: boolean }) => {
      confirmation = body.active ? 'yes' : 'no'
    })
    .catch(() => {
      confirmation = 'no'
    })
    .finally(() => {
      try {
        window.sessionStorage.setItem(CONFIRMED_KEY, confirmation)
      } catch {
        // storage refused: the answer holds for this page only
      }
      // A yes is marked by the shell, which knows whether this page's language has the interface.
      if (confirmation === 'no') markDocument(false)
      notify()
    })
}

function getSnapshot() {
  if (SITE_INTERFACE_STAGE === 'live') return true
  if (SITE_INTERFACE_STAGE === 'off' || !previewCookieOn()) return false
  if (previewOpenToAll) return true

  const state = readConfirmation()
  if (state === 'unknown') confirmWithServer()
  return state === 'yes'
}

function getServerSnapshot() {
  return SITE_INTERFACE_STAGE === 'live'
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => window.removeEventListener(CHANGE_EVENT, onChange)
}

/** True when this browser is showing the new interface. False on the server until `live`. */
export function useNewInterface() {
  const served = interfaceServesLocale(useLocale())
  const switchedOn = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  return served && switchedOn
}

/**
 * Keep the mark on the document true to what is on screen. The boot script sets it once, before
 * paint; changing language inside the site can move a reader between the two interfaces.
 */
export function useInterfaceMark(active: boolean) {
  const served = interfaceServesLocale(useLocale())
  useLayoutEffect(() => {
    // Served but not yet active is a preview still being confirmed: leave the boot script's mark.
    if (!served) markDocument(false)
    else if (active) markDocument(true)
  }, [active, served])
}

/** Switch the preview for this browser, then reload so every page agrees. */
export async function setInterfacePreview(enabled: boolean) {
  const response = await fetch('/api/site-interface', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  })
  if (!response.ok) return false

  try {
    window.sessionStorage.removeItem(CONFIRMED_KEY)
  } catch {
    // nothing stored
  }
  confirmation = 'unknown'
  return true
}
