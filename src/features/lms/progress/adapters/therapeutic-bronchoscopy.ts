import { course } from '@/features/therapeutic-bronchoscopy/course'

import type { ProgressAdapter } from '../types'
import { readCourseLessons } from './course-lessons'

export const read: ProgressAdapter = () =>
  readCourseLessons({
    moduleKey: course.id,
    basePath: course.base,
    storageKey: `course-lessons-${course.id}`,
    lessons: course.lessons,
  })
