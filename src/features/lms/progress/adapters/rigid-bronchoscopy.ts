import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'

import type { ProgressAdapter } from '../types'
import { readCourseLessons } from './course-lessons'

export const read: ProgressAdapter = () =>
  readCourseLessons({
    moduleKey: rigidCourse.id,
    basePath: rigidCourse.base,
    storageKey: `course-lessons-${rigidCourse.id}`,
    lessons: rigidCourse.lessons,
  })
