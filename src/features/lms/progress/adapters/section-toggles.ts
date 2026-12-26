import {
  MODULE_SECTIONS,
  readModuleProgress,
} from '@/features/learning-module/engine/moduleProgress'

import type { AdapterReading } from '../types'

const labels = { learn: 'Learn', practice: 'Practice', assessment: 'Assessment' } as const

/**
 * Modules built on the shared Learn / Practice / Assessment frame, where the learner marks each
 * part complete themselves (`ModuleProgressToggle`).
 */
export function readSectionToggles(moduleKey: string, basePath: string): AdapterReading {
  const record = readModuleProgress()[moduleKey]
  const done = MODULE_SECTIONS.filter((section) => record?.[section] === true)
  return {
    noun: 'parts',
    units: MODULE_SECTIONS.map((section) => ({
      id: section,
      title: labels[section],
      href: `${basePath}/${section}`,
    })),
    openedIds: done,
    reviewedIds: done,
    updatedAt: record?.updatedAt ?? null,
    resumeHref: null,
  }
}
