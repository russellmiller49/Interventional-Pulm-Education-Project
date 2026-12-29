'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { readAllUnitOutcomes, UNIT_OUTCOMES_CHANGED_EVENT } from '../step-policy/outcomes'
import { ACTIVITY_CHANGED_EVENT, readActivity } from './activity'
import { readModuleRecord } from './adapters'
import { useLmsMe } from '../sync/me'
import { computeModuleProgress, withAccountProgress } from './compute'
import type { ModuleProgress, ProgressMap } from './types'

export async function loadProgress(moduleIds: readonly string[]): Promise<ProgressMap> {
  const outcomes = readAllUnitOutcomes()
  const activity = readActivity()
  const entries = await Promise.all(
    moduleIds.map(async (moduleId) => {
      const reading = await readModuleRecord(moduleId)
      return [
        moduleId,
        computeModuleProgress({
          moduleId,
          reading,
          outcomes: outcomes[moduleId] ?? {},
          activity: activity[moduleId],
        }),
      ] as const
    }),
  )
  return Object.fromEntries(entries)
}

export interface ProgressState {
  readonly progress: ProgressMap
  /** False until this browser's records have been read; render placeholders, not zeros. */
  readonly ready: boolean
  readonly refresh: () => void
}

/**
 * Progress for a set of catalog modules, read from this browser. Re-read when the tab regains
 * focus, when another tab changes a record, and when the LMS stores change.
 */
export function useProgress(moduleIds: readonly string[]): ProgressState {
  const key = moduleIds.join('|')
  const ids = useMemo(() => (key ? key.split('|') : []), [key])
  const [state, setState] = useState<{ progress: ProgressMap; ready: boolean }>({
    progress: {},
    ready: false,
  })
  const [tick, setTick] = useState(0)
  const refresh = useCallback(() => setTick((value) => value + 1), [])

  useEffect(() => {
    let alive = true
    void loadProgress(ids).then((progress) => {
      if (alive) setState({ progress, ready: true })
    })
    return () => {
      alive = false
    }
  }, [ids, tick])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    window.addEventListener(ACTIVITY_CHANGED_EVENT, refresh)
    window.addEventListener(UNIT_OUTCOMES_CHANGED_EVENT, refresh)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', refresh)
      window.removeEventListener(ACTIVITY_CHANGED_EVENT, refresh)
      window.removeEventListener(UNIT_OUTCOMES_CHANGED_EVENT, refresh)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  // What the account already holds is added on top, so a second device is not a blank slate.
  const account = useLmsMe().me?.progress
  const progress = useMemo(() => {
    if (!account || account.length === 0) return state.progress
    const held = new Map(account.map((entry) => [entry.moduleId, entry]))
    return Object.fromEntries(
      Object.entries(state.progress).map(([moduleId, local]) => [
        moduleId,
        withAccountProgress(local, held.get(moduleId)),
      ]),
    )
  }, [state.progress, account])

  return { progress, ready: state.ready, refresh }
}

export function useModuleProgress(moduleId: string): {
  progress: ModuleProgress | undefined
  ready: boolean
  refresh: () => void
} {
  const ids = useMemo(() => [moduleId], [moduleId])
  const state = useProgress(ids)
  return { progress: state.progress[moduleId], ready: state.ready, refresh: state.refresh }
}
