export type Vec3 = [number, number, number]

export interface SceneLabel {
  text: string
  at: Vec3
  /** Offset of the text from the point, px. */
  dx?: number
  dy?: number
  tone?: 'default' | 'danger' | 'target'
}
