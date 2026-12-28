'use client'

import { useEffect } from 'react'

import { catalogEntries } from '../catalog/modules'
import { ACTIVITY_CHANGED_EVENT } from '../progress/activity'
import { toProgressSummary } from '../progress/compute'
import { loadProgress } from '../progress/useProgress'
import type { ModuleProgressSummary } from '../shared'
import { UNIT_OUTCOMES_CHANGED_EVENT } from '../step-policy/outcomes'
import { lmsFetch } from './api'
import { getLmsMe, refreshMe, setMeProgress } from './me'

const SENT_KEY = 'ip-lms:progress-sent'
const DEBOUNCE_MS = 4000
const moduleIds = catalogEntries.map((entry) => entry.id)

function alreadySent(fingerprint: string) {
  try {
    return window.sessionStorage.getItem(SENT_KEY) === fingerprint
  } catch {
    return false
  }
}

function rememberSent(fingerprint: string) {
  try {
    window.sessionStorage.setItem(SENT_KEY, fingerprint)
  } catch {
    // storage refused: the next change sends again, which is harmless
  }
}

async function pushProgress() {
  const me = getLmsMe().me
  if (!me || me.mode === 'local') return
  const progress = await loadProgress(moduleIds)
  const modules = Object.values(progress)
    .map(toProgressSummary)
    .filter((entry): entry is ModuleProgressSummary => entry !== null)
  if (modules.length === 0) return

  // Time on screen ticks constantly; it rides along with a real change, and does not cause one.
  const fingerprint = JSON.stringify(
    modules.map((entry) => ({ ...entry, seconds: 0, lastActivityAt: null })),
  )
  if (alreadySent(fingerprint)) return
  const result = await lmsFetch<{ modules: ModuleProgressSummary[] }>('/progress', {
    method: 'PUT',
    body: { modules },
  })
  if (!result.ok) return
  rememberSent(fingerprint)
  const merged = new Map((getLmsMe().me?.progress ?? []).map((entry) => [entry.moduleId, entry]))
  for (const entry of result.data.modules) merged.set(entry.moduleId, entry)
  setMeProgress([...merged.values()])
}

/**
 * Keeps the account and this browser in step while the new interface is showing: loads the
 * account once (which also sets the step policies from the learner's assignments), then sends
 * this browser's progress summaries when they change. Does nothing without an account.
 */
export function AccountSync() {
  useEffect(() => {
    let alive = true
    let timer: number | undefined
    const schedule = () => {
      if (!alive) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void pushProgress(), DEBOUNCE_MS)
    }
    const onHidden = () => {
      if (document.visibilityState === 'hidden') void pushProgress()
    }

    void refreshMe().then(schedule)
    window.addEventListener(ACTIVITY_CHANGED_EVENT, schedule)
    window.addEventListener(UNIT_OUTCOMES_CHANGED_EVENT, schedule)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      alive = false
      window.clearTimeout(timer)
      window.removeEventListener(ACTIVITY_CHANGED_EVENT, schedule)
      window.removeEventListener(UNIT_OUTCOMES_CHANGED_EVENT, schedule)
      document.removeEventListener('visibilitychange', onHidden)
    }
  }, [])

  return null
}
