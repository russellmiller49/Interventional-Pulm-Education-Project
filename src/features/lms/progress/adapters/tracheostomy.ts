import { lessons } from '@/features/tracheostomy/content/lessons'

import type { ProgressAdapter } from '../types'
import { readCourseLessons } from './course-lessons'

export const read: ProgressAdapter = () =>
  readCourseLessons({
    moduleKey: 'tracheostomy',
    basePath: '/tracheostomy',
    storageKey: 'trach-lessons-v2',
    lessons,
  })
