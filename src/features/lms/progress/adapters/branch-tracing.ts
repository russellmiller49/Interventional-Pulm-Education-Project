import { lessonHref } from '@/features/bronchial-branch-tracing/content/module'
import { NAV_LESSONS } from '@/features/bronchial-branch-tracing/content/nav-lessons'
import { readSelfPacedRecord } from '@/features/bronchial-branch-tracing/engine/selfPacedProgress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

export const read: ProgressAdapter = () => {
  const { record } = readSelfPacedRecord()
  const known = new Set(NAV_LESSONS.map((lesson) => lesson.id))
  return selfPacedReading({
    noun: 'lessons',
    units: NAV_LESSONS.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      href: lessonHref(lesson.id),
      minutes: lesson.minutes,
    })),
    opened: record.visitedLessonIds,
    reviewed: record.reviewedLessonIds,
    updatedAt: record.updatedAt,
    resumeHref:
      record.lastLessonId && known.has(record.lastLessonId)
        ? lessonHref(record.lastLessonId)
        : null,
  })
}
