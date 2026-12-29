'use client'

import { useSyncExternalStore } from 'react'

import type { LmsMe } from '../shared'
import { clearStepPolicies, syncStepPolicies, type StepPolicyEntry } from '../step-policy/policy'
import { lmsFetch } from './api'

/*
 * The account side of the learner pages: programs, assignments, the saved plan and the progress
 * the account already holds. One request, shared by everything on the page. Until it answers, and
 * whenever there is no account or no storage, the pages work from this browser's own records.
 */

export interface LmsMeState {
  readonly status: 'loading' | 'ready'
  readonly me: LmsMe | null
}

const LOADING: LmsMeState = { status: 'loading', me: null }

let state: LmsMeState = LOADING
let inFlight: Promise<LmsMe | null> | null = null
const listeners = new Set<() => void>()

function publish(next: LmsMeState) {
  state = next
  for (const listener of listeners) listener()
}

/** The step policy a learner is under comes from their assignments, and from nothing else. */
function applyStepPolicies(me: LmsMe) {
  if (me.mode === 'local') {
    // Signed out: no program. Storage missing: unknown, so leave what was last known.
    if (me.storage === 'ready') clearStepPolicies()
    return
  }
  const modules: Record<string, StepPolicyEntry> = {}
  for (const assignment of me.assignments) {
    if (assignment.stepPolicy === 'required' && !modules[assignment.moduleId]) {
      modules[assignment.moduleId] = { policy: 'required', programName: assignment.programName }
    }
  }
  syncStepPolicies(modules)
}

export function refreshMe(): Promise<LmsMe | null> {
  inFlight ??= lmsFetch<LmsMe>('/me')
    .then((result) => {
      const me = result.ok ? result.data : null
      if (me) applyStepPolicies(me)
      publish({ status: 'ready', me: me ?? state.me })
      return me
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (state.status === 'loading' && !inFlight) void refreshMe()
  return () => {
    listeners.delete(listener)
  }
}

export function useLmsMe(): LmsMeState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  )
}

export function getLmsMe(): LmsMeState {
  return state
}

/** Replace the plan held in the shared state after a save, without another request. */
export function setMePlan(plan: LmsMe['plan']) {
  if (state.me) publish({ status: 'ready', me: { ...state.me, plan } })
}

export function setMeProgress(progress: LmsMe['progress']) {
  if (state.me) publish({ status: 'ready', me: { ...state.me, progress } })
}
