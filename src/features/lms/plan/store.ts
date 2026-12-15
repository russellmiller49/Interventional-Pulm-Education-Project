'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'

import { studyPlanSchema } from '../shared'
import { announce, readJson, subscribeToStore, writeJson } from '../step-policy/storage'
import { lmsFetch } from '../sync/api'
import { setMePlan, useLmsMe } from '../sync/me'
import type { StudyPlan } from './types'

/*
 * The learner's study plan: kept in this browser, and in the account when there is one. Whichever
 * copy was saved last wins, so a plan made on one device appears on the next.
 */

export const STUDY_PLAN_STORAGE_KEY = 'ip-lms-study-plan-v1'
export const STUDY_PLAN_CHANGED_EVENT = 'ip-lms:study-plan-changed'

let cacheRaw: string | null | undefined
let cachePlan: StudyPlan | null = null

export function readStoredPlan(): StudyPlan | null {
  if (typeof window === 'undefined') return null
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(STUDY_PLAN_STORAGE_KEY)
  } catch {
    raw = null
  }
  if (raw !== cacheRaw) {
    cacheRaw = raw
    const parsed = studyPlanSchema.safeParse(readJson(STUDY_PLAN_STORAGE_KEY))
    cachePlan = parsed.success ? (parsed.data as StudyPlan) : null
  }
  return cachePlan
}

function writeStoredPlan(plan: StudyPlan) {
  if (writeJson(STUDY_PLAN_STORAGE_KEY, plan)) announce(STUDY_PLAN_CHANGED_EVENT)
}

export interface StudyPlanState {
  readonly plan: StudyPlan | null
  /** False until the account has answered, so a saved plan is not briefly shown as missing. */
  readonly ready: boolean
  readonly save: (plan: StudyPlan) => Promise<{ ok: boolean; error?: string }>
}

export function useStudyPlan(): StudyPlanState {
  const local = useSyncExternalStore(
    (onChange) => subscribeToStore(STUDY_PLAN_CHANGED_EVENT, STUDY_PLAN_STORAGE_KEY, onChange),
    readStoredPlan,
    () => null,
  )
  const { status, me } = useLmsMe()
  const account = me?.plan ?? null

  // Adopt the account's copy when it is the newer one.
  useEffect(() => {
    if (account && (!local || account.updatedAt > local.updatedAt)) writeStoredPlan(account)
  }, [account, local])

  const save = useCallback(
    async (plan: StudyPlan) => {
      const stamped: StudyPlan = { ...plan, updatedAt: new Date().toISOString() }
      writeStoredPlan(stamped)
      const signedIn = me && me.mode !== 'local'
      if (!signedIn) return { ok: true }
      const result = await lmsFetch<{ plan: StudyPlan }>('/plan', { method: 'PUT', body: stamped })
      if (!result.ok) return { ok: false, error: result.error }
      setMePlan(result.data.plan)
      return { ok: true }
    },
    [me],
  )

  return { plan: local, ready: status === 'ready', save }
}
