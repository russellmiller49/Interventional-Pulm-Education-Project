import { useSyncExternalStore } from 'react'

import { markModuleSection } from '@/features/learning-module/engine/moduleProgress'
import { recordGuestEvent } from '@/lib/guest-metrics/events'

import { lessons, type LessonId } from '../content/lessons'

const KEY = 'trach-lessons-v2'
const listeners = new Set<() => void>()
const EMPTY: LessonId[] = []
let cached: { raw: string | null; done: LessonId[] } = { raw: null, done: EMPTY }

function read(): LessonId[] {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(KEY)
  } catch {
    return cached.done
  }
  if (raw === cached.raw) return cached.done
  let done = EMPTY
  try {
    const ids: unknown = JSON.parse(raw ?? '[]')
    if (Array.isArray(ids)) done = lessons.map(({ id }) => id).filter((id) => ids.includes(id))
  } catch {
    done = EMPTY
  }
  cached = { raw, done }
  return done
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** Lessons finished on this device, in course order. */
export function useFinishedLessons() {
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}

export function finishLesson(id: LessonId) {
  const done = read()
  if (!done.includes(id)) {
    recordGuestEvent('lesson_finish', 'tracheostomy')
    const next = [...done, id]
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      cached = { raw: cached.raw, done: next }
    }
    listeners.forEach((listener) => listener())
    if (next.length === lessons.length) markModuleSection('tracheostomy', 'learn', true)
  }
}
