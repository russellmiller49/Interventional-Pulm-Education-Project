import {
  mcsLearnSectionHref,
  mcsPathway,
} from '@/features/mechanical-circulatory-support/content/pathwayResolver'
import { readMcsLearningProgress } from '@/features/mechanical-circulatory-support/engine/learningProgress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

/** This module's record keeps what was opened; it has no reviewed mark. */
export const read: ProgressAdapter = () => {
  const progress = readMcsLearningProgress()
  const sections = mcsPathway().sections
  const known = new Set(sections.map((section) => section.id))
  const last = progress.lastSection === 'learn' ? progress.lastActivityId : null
  return selfPacedReading({
    noun: 'sections',
    units: sections.map((section) => ({
      id: section.id,
      title: section.title,
      href: mcsLearnSectionHref(section.id),
      minutes: section.minutes,
    })),
    opened: progress.visitedLessonIds,
    reviewed: null,
    updatedAt: progress.locationUpdatedAt,
    resumeHref: last && known.has(last) ? mcsLearnSectionHref(last) : null,
  })
}
