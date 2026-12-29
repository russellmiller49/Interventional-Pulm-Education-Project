import { lessons } from '@/features/thoracoscopy/content/lessons'

import type { ProgressAdapter } from '../types'
import { readCourseLessons } from './course-lessons'

export const read: ProgressAdapter = () =>
  readCourseLessons({
    moduleKey: 'medical-thoracoscopy',
    basePath: '/medical-thoracoscopy',
    storageKey: 'thoracoscopy-lessons-v1',
    lessons,
  })
