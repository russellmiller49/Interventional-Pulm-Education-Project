import {
  ventilationLearningUnits,
  ventilationUnitHref,
} from '@/features/mechanical-ventilation/content/learningCurriculum'
import {
  VENTILATION_SELF_PACED_KEY,
  parseSelfPacedProgress,
} from '@/features/mechanical-ventilation/engine/selfPacedProgress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

/** This module's record keeps what was opened; it has no reviewed mark. */
export const read: ProgressAdapter = () => {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(VENTILATION_SELF_PACED_KEY)
  } catch {
    raw = null
  }
  const progress = parseSelfPacedProgress(raw)
  const location = progress.location
  return selfPacedReading({
    noun: 'sections',
    units: ventilationLearningUnits.map((unit) => ({
      id: unit.id,
      title: unit.title,
      href: ventilationUnitHref(unit.id),
      minutes: unit.minutes,
    })),
    opened: progress.visited,
    reviewed: null,
    resumeHref: location?.section === 'learn' ? ventilationUnitHref(location.id) : null,
  })
}
