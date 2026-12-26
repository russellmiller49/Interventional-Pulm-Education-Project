import {
  hemodynamicsPathwaySections,
  hemodynamicsSectionHref,
} from '@/features/icu-hemodynamics/content/pathwayResolver'
import {
  lastSectionId,
  readSelfPacedRecord,
} from '@/features/icu-hemodynamics/engine/selfPacedProgress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

export const read: ProgressAdapter = () => {
  const record = readSelfPacedRecord()
  const last = lastSectionId(record)
  return selfPacedReading({
    noun: 'sections',
    units: hemodynamicsPathwaySections.map((section) => ({
      id: section.id,
      title: section.title,
      href: hemodynamicsSectionHref(section.id),
      minutes: section.minutes,
    })),
    opened: record.visitedSectionIds,
    reviewed: record.reviewedSectionIds,
    updatedAt: record.updatedAt,
    resumeHref: last ? hemodynamicsSectionHref(last) : null,
  })
}
