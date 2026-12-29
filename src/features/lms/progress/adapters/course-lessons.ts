import { readModuleProgress } from '@/features/learning-module/engine/moduleProgress'

import { readJson } from '../../step-policy/storage'
import type { AdapterReading } from '../types'

interface CourseOutline {
  /** The module's key in the shared Learn / Practice / Assessment record. */
  readonly moduleKey: string
  readonly basePath: string
  /** Where the module keeps the ids of its finished lessons. */
  readonly storageKey: string
  readonly lessons: readonly { readonly id: string; readonly title: string }[]
}

/**
 * The procedure modules: a list of lessons, then cases and an assessment. Finished lessons are a
 * list of ids; the other two are marks in the shared module record.
 */
export function readCourseLessons({
  moduleKey,
  basePath,
  storageKey,
  lessons,
}: CourseOutline): AdapterReading {
  const stored = readJson(storageKey)
  const finished = new Set(Array.isArray(stored) ? stored : [])
  const record = readModuleProgress()[moduleKey]
  const done = [
    ...lessons.filter(({ id }) => finished.has(id)).map(({ id }) => id),
    ...(['practice', 'assessment'] as const).filter((part) => record?.[part] === true),
  ]
  const next = lessons.find(({ id }) => !finished.has(id))
  return {
    noun: 'sections',
    units: [
      ...lessons.map(({ id, title }) => ({ id, title, href: `${basePath}/learn/${id}` })),
      { id: 'practice', title: 'Cases', href: `${basePath}/practice` },
      { id: 'assessment', title: 'Assessment', href: `${basePath}/assessment` },
    ],
    openedIds: done,
    reviewedIds: done,
    updatedAt: record?.updatedAt ?? null,
    resumeHref: done.length > 0 && next ? `${basePath}/learn/${next.id}` : null,
  }
}
