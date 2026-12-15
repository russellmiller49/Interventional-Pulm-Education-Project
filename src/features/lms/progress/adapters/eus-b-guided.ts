import { LESSONS, lessonHref } from '@/features/eus-b-guided/content/curriculum'
import { readProgress } from '@/features/eus-b-guided/engine/progress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

export const read: ProgressAdapter = () => {
  const { progress } = readProgress()
  return selfPacedReading({
    noun: 'lessons',
    units: LESSONS.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      href: lessonHref(lesson.id),
      minutes: lesson.minutes,
    })),
    opened: progress.visitedLessonIds,
    reviewed: progress.reviewedLessonIds,
    updatedAt: progress.updatedAt,
    resumeHref: progress.lastLessonId ? lessonHref(progress.lastLessonId) : null,
  })
}
