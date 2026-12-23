import type { Vec3 } from './space'

/** A label pinned to a point of the neck. Kept apart from the stage so content stays free of 3D code. */
export interface SceneLabel {
  text: string
  at: Vec3
  /** Offset of the text from its point, px. */
  dx?: number
  dy?: number
  tone?: 'default' | 'danger' | 'target'
}
