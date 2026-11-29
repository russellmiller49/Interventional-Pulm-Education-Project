'use client'

import { Suspense } from 'react'

import { ModuleActivityTracker } from '@/features/lms/progress/ModuleActivityTracker'
import { AccountSync } from '@/features/lms/sync/AccountSync'

/** Background pieces that run only while the new interface is showing. */
export function NextShellServices() {
  return (
    // The tracker reads the query string, which needs a boundary on prerendered pages.
    <Suspense fallback={null}>
      <ModuleActivityTracker />
      <AccountSync />
    </Suspense>
  )
}
