import { peripheralImagingPathwaySections } from '@/features/peripheral-imaging/content/pathway'
import { imagingSectionHref } from '@/features/peripheral-imaging/content/pathwayResolver'
import { readImagingProgress } from '@/features/peripheral-imaging/engine/selfPacedProgress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

export const read: ProgressAdapter = () => {
  const { progress } = readImagingProgress()
  const last = progress.lastLocation
  return selfPacedReading({
    noun: 'sections',
    units: peripheralImagingPathwaySections.map((section) => ({
      id: section.id,
      title: section.title,
      href: imagingSectionHref(section.id),
      minutes: section.minutes,
    })),
    opened: progress.visitedSectionIds,
    reviewed: progress.reviewedSectionIds,
    updatedAt: progress.updatedAt,
    resumeHref: last?.kind === 'section' ? imagingSectionHref(last.id) : null,
  })
}
