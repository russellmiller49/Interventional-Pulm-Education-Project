import { betaRollout } from '@/features/module-beta/rollout'

import { catalogEntries } from './modules'
import type { CatalogEntry, CatalogModule } from './types'

/*
 * The catalog with each module's time resolved. Server-side: it reads the beta hub's rollout file,
 * whose reviewer notes (what is unfinished, what is not yet signed off) must not ship to the
 * browser. Pages call `getCatalogModules()` and hand the result to their client components.
 */

/** Used only if a module states no minutes and no allowance; the test keeps that from happening. */
const FALLBACK_PLAN_MINUTES = 30

function hubEstimate(entry: CatalogEntry) {
  if (!entry.betaId) return undefined
  return betaRollout[entry.betaId as keyof typeof betaRollout]?.note?.estimate
}

function resolve(entry: CatalogEntry): CatalogModule {
  const estimate = hubEstimate(entry)
  const minutes = entry.minutes ?? estimate?.minutes
  return {
    ...entry,
    minutes,
    planMinutes: minutes ?? entry.planMinutes ?? FALLBACK_PLAN_MINUTES,
  }
}

let resolved: readonly CatalogModule[] | undefined

export function getCatalogModules(): readonly CatalogModule[] {
  resolved ??= catalogEntries.map(resolve)
  return resolved
}

export function getCatalogModule(id: string): CatalogModule | undefined {
  return getCatalogModules().find((entry) => entry.id === id)
}
