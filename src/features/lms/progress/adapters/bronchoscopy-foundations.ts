import { bronchPathwaySections } from '@/features/bronchoscopy-foundations/content/pathway'
import { bronchSectionHref } from '@/features/bronchoscopy-foundations/content/pathwayResolver'
import { readBronchSelfPacedRecord } from '@/features/bronchoscopy-foundations/engine/selfPacedProgress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

export const read: ProgressAdapter = () => {
  const record = readBronchSelfPacedRecord()
  return selfPacedReading({
    noun: 'sections',
    units: bronchPathwaySections.map((section) => ({
      id: section.id,
      title: section.title,
      href: bronchSectionHref(section.id),
      minutes: section.minutes,
    })),
    opened: record.visitedSectionIds,
    reviewed: record.reviewedSectionIds,
    updatedAt: record.updatedAt,
    resumeHref: record.lastSectionId ? bronchSectionHref(record.lastSectionId) : null,
  })
}
