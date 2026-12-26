'use client'

import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'

import { feedbackPagePath } from '@/features/module-beta/catalog'
import { usePathname } from '@/i18n/navigation'

import { catalogEntryForPath } from '../catalog/modules'
import { addModuleSeconds, recordModuleOpened } from './activity'

const TICK_SECONDS = 15

/**
 * Records, in this browser, which catalog module is open, the page to return to, and the time it
 * stays on screen. Mounted by the new shell only. The address kept is the module page with its
 * audited lesson and section selectors (`feedbackPagePath`), never an arbitrary query string.
 */
export function ModuleActivityTracker() {
  const pathname = usePathname()
  const search = useSearchParams()?.toString() ?? ''

  useEffect(() => {
    const entry = catalogEntryForPath(pathname)
    if (!entry) return undefined

    const url = new URL(`${pathname}${search ? `?${search}` : ''}`, window.location.origin)
    recordModuleOpened(entry.id, feedbackPagePath(url))

    let visibleSince = document.visibilityState === 'visible' ? Date.now() : null
    const flush = () => {
      if (visibleSince === null) return
      const seconds = Math.round((Date.now() - visibleSince) / 1000)
      visibleSince = document.visibilityState === 'visible' ? Date.now() : null
      // A tab left open is not study time: no single stretch counts for more than two ticks.
      addModuleSeconds(entry.id, Math.min(seconds, TICK_SECONDS * 2))
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
      else visibleSince = Date.now()
    }

    const timer = window.setInterval(flush, TICK_SECONDS * 1000)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flush)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [pathname, search])

  return null
}
