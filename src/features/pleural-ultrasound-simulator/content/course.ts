import { CASES } from './cases'
import { LESSONS } from './lessons'
import type { CaseStudy, Lesson, PatientId, Step, View } from './types'
import { VIEWS } from './views'

export const ACTIVITIES: readonly Lesson[] = [...LESSONS, ...CASES]

export const isCase = (activity: Lesson): activity is CaseStudy => 'stem' in activity

/** Where the probe rests when a patient is opened for free scanning. */
export const OPENING_VIEW: Record<PatientId, View> = {
  normal: VIEWS.rightBase,
  'free-flowing': VIEWS.rightFluid,
  small: VIEWS.leftSmall,
  septated: VIEWS.rightSepta,
  malignant: VIEWS.leftNodules,
  hemothorax: VIEWS.leftBlood,
  pneumothorax: VIEWS.frontRibs,
  edema: VIEWS.frontCurved,
  ascites: VIEWS.rightAscites,
}

/** Said once on the page and once when an activity ends. */
export const FOR_TEACHING =
  'This simulator is for teaching. Scanning and pleural procedures on patients need supervised practice.'

/** The patient on the bed at a step: the last one brought in. */
export const patientAt = (activity: Lesson, step: number): PatientId =>
  activity.steps.slice(0, step + 1).reduce((id, s) => s.patient ?? id, activity.patient)

/** Options in an order that stays put for a question but does not favor a position. */
export function optionOrder(activity: Lesson, step: Step): number[] {
  if (step.kind !== 'ask') return []
  let seed = 2166136261
  for (const letter of `${activity.id}/${step.title}`) {
    seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619) >>> 0
  }
  const order = step.options.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i -= 1) {
    seed = Math.imul(seed ^ (seed >>> 13), 1540483477) >>> 0
    const j = seed % (i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}
