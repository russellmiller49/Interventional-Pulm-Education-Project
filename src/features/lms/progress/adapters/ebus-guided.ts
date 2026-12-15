import { LESSONS, lessonHref } from '@/features/ebus-guided/content/curriculum'
import { readProgress } from '@/features/ebus-guided/engine/selfPacedProgress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

export const read: ProgressAdapter = () => {
  const { progress } = readProgress()
  const last = progress.lastLocation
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
    resumeHref: last?.kind === 'lesson' ? lessonHref(last.id) : null,
  })
}
