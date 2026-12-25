import type { SceneLabel } from '@/features/procedure-course/stage/label'

import type { Keyframe } from '../airway/pose'

/** One step of an animated procedure. */
export interface LabStep {
  id: string
  title: string
  /** Name on the step bar. */
  short: string
  seconds: number
  /** What the bronchoscope shows. */
  scope: string
  keys: readonly Keyframe[]
  labels?: SceneLabel[]
  /** The lesson text beside this step. */
  teach: string[]
}
