import { criticalCareLearningPathway } from '@/features/critical-care/content/learningPathways'
import { readCrrtSelfPacedProgress } from '@/features/baxter-crrt/selfPacedProgress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

const lessonHref = (id: string) => `/baxter-crrt/learn?lesson=${id}`

/** This module's record keeps what was opened; it has no reviewed mark. */
export const read: ProgressAdapter = () => {
  const progress = readCrrtSelfPacedProgress()
  return selfPacedReading({
    noun: 'lessons',
    units: criticalCareLearningPathway('baxter-crrt').sections.map((section) => ({
      id: section.id,
      title: section.title,
      href: lessonHref(section.id),
      minutes: section.minutes,
    })),
    opened: progress.visitedLessonIds,
    reviewed: null,
    updatedAt: progress.updatedAt ?? null,
  })
}
