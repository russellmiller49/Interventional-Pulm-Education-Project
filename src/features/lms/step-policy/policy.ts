'use client'

import { useSyncExternalStore } from 'react'

import { announce, isRecord, readJson, subscribeToStore, writeJson } from './storage'

/*
 * Step policy: whether a learner may continue past a step without doing it.
 *
 * The modules are self-paced (owner decision 2026-09-14, `docs/gap-remediation/self-paced/`): a
 * learner can continue without answering, and that stays the default for everyone. By the owner's
 * decision of 2026-11-29 a program director may instead ask their trainees to complete every step
 * of an assigned module. `required` is that setting. It asks for each step to be done, never for
 * it to be done correctly: a wrong answer and the use of help still never block, and nothing is
 * scored.
 *
 * A module reads the policy for itself with `useStepPolicy(moduleId)`; while it is `required` the
 * module offers no way past an undone step and reports what was finished (`outcomes.ts`). The
 * policy is cached here, per browser, by the shell from the learner's own assignments
 * (`syncStepPolicies`). It is a teaching setting, not a security control: the record the director
 * sees says which sections were finished with every step done, whatever the browser showed.
 */

export const STEP_POLICY_STORAGE_KEY = 'ip-lms-step-policy-v1'
export const STEP_POLICY_CHANGED_EVENT = 'ip-lms:step-policy-changed'

export type StepPolicy = 'open' | 'required'

export interface StepPolicyEntry {
  readonly policy: 'required'
  /** The program that set it, named to the learner. */
  readonly programName: string
}

export interface StepPolicyView {
  readonly policy: StepPolicy
  /** True while the learner may continue past a step without doing it. */
  readonly allowSkip: boolean
  /** The program that asks for every step, or null. */
  readonly requiredBy: string | null
  /** One sentence for the learner, shown where the way past a step used to be. Null when open. */
  readonly notice: string | null
}

const OPEN: StepPolicyView = { policy: 'open', allowSkip: true, requiredBy: null, notice: null }

export function stepRequiredNotice(programName: string) {
  return `${programName} asks you to complete each step of this module, so there is no skipping ahead. A wrong answer never holds you back.`
}

function parseEntries(value: unknown): Record<string, StepPolicyEntry> {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.modules)) return {}
  const entries: Record<string, StepPolicyEntry> = {}
  for (const [moduleId, entry] of Object.entries(value.modules)) {
    if (!isRecord(entry) || entry.policy !== 'required') continue
    const programName =
      typeof entry.programName === 'string' && entry.programName.trim()
        ? entry.programName.trim().slice(0, 120)
        : 'Your program'
    entries[moduleId] = { policy: 'required', programName }
  }
  return entries
}

// Cached so `useSyncExternalStore` gets a stable snapshot between changes.
let cacheRaw: string | null | undefined
let cacheEntries: Record<string, StepPolicyEntry> = {}
const views = new Map<string, StepPolicyView>()

function entries(): Record<string, StepPolicyEntry> {
  if (typeof window === 'undefined') return {}
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(STEP_POLICY_STORAGE_KEY)
  } catch {
    raw = null
  }
  if (raw !== cacheRaw) {
    cacheRaw = raw
    cacheEntries = parseEntries(readJson(STEP_POLICY_STORAGE_KEY))
    views.clear()
  }
  return cacheEntries
}

/** The policy for one catalog module, by its catalog id (`src/features/lms/catalog/modules.ts`). */
export function readStepPolicy(moduleId: string): StepPolicyView {
  const entry = entries()[moduleId]
  if (!entry) return OPEN
  let view = views.get(moduleId)
  if (!view) {
    view = {
      policy: 'required',
      allowSkip: false,
      requiredBy: entry.programName,
      notice: stepRequiredNotice(entry.programName),
    }
    views.set(moduleId, view)
  }
  return view
}

/**
 * The step policy for a module. `allowSkip` is true unless a program the learner belongs to has
 * assigned this module with every step required.
 *
 * On the server and during hydration the answer is always the open default, so markup matches;
 * a `required` policy takes effect on the first client render after that.
 */
export function useStepPolicy(moduleId: string): StepPolicyView {
  return useSyncExternalStore(
    (onChange) => subscribeToStore(STEP_POLICY_CHANGED_EVENT, STEP_POLICY_STORAGE_KEY, onChange),
    () => readStepPolicy(moduleId),
    () => OPEN,
  )
}

/** Replace the cached policies with the learner's current assignments. */
export function syncStepPolicies(modules: Readonly<Record<string, StepPolicyEntry>>) {
  const next = { version: 1, updatedAt: new Date().toISOString(), modules }
  const previous = JSON.stringify(parseEntries(readJson(STEP_POLICY_STORAGE_KEY)))
  if (previous === JSON.stringify(parseEntries(next))) return
  if (writeJson(STEP_POLICY_STORAGE_KEY, next)) announce(STEP_POLICY_CHANGED_EVENT)
}

/** Drop every cached policy: on sign-out, or when the account has no program. */
export function clearStepPolicies() {
  syncStepPolicies({})
}
