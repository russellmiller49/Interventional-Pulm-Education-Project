import { useMemo, useSyncExternalStore } from 'react'

import { markModuleSection } from '@/features/learning-module/engine/moduleProgress'
import { recordGuestEvent } from '@/lib/guest-metrics/events'

import type { Course } from '../course'

const EMPTY: string[] = []

interface Store {
  read: () => string[]
  subscribe: (listener: () => void) => () => void
  finish: (id: string) => void
}

const stores = new Map<string, Store>()

/** Lessons finished on this device, one store per course. */
function storeOf(course: Course): Store {
  const known = stores.get(course.id)
  if (known) return known
  const key = `course-lessons-${course.id}`
  const listeners = new Set<() => void>()
  let cached: { raw: string | null; done: string[] } = { raw: null, done: EMPTY }
  const read = () => {
    let raw: string | null = null
    try {
      raw = window.localStorage.getItem(key)
    } catch {
      return cached.done
    }
    if (raw === cached.raw) return cached.done
    let done = EMPTY
    try {
      const ids: unknown = JSON.parse(raw ?? '[]')
      if (Array.isArray(ids))
        done = course.lessons.map(({ id }) => id).filter((id) => ids.includes(id))
    } catch {
      done = EMPTY
    }
    cached = { raw, done }
    return done
  }
  const store: Store = {
    read,
    subscribe(listener) {
      listeners.add(listener)
      window.addEventListener('storage', listener)
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', listener)
      }
    },
    finish(id) {
      const done = read()
      if (done.includes(id)) return
      recordGuestEvent('lesson_finish', course.id)
      const next = [...done, id]
      try {
        window.localStorage.setItem(key, JSON.stringify(next))
      } catch {
        cached = { raw: cached.raw, done: next }
      }
      listeners.forEach((listener) => listener())
      if (next.length === course.lessons.length) markModuleSection(course.id, 'learn', true)
    },
  }
  stores.set(course.id, store)
  return store
}

export function useFinishedLessons(course: Course) {
  const store = useMemo(() => storeOf(course), [course])
  return useSyncExternalStore(store.subscribe, store.read, () => EMPTY)
}

export const finishLesson = (course: Course, id: string) => storeOf(course).finish(id)
