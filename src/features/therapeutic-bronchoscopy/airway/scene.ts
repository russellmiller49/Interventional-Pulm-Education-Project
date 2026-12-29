/**
 * What a scene is made of. These types live outside the 3D files because lesson content and the
 * browser tests import them, and must not pull in three.
 */
import type { TissueEdit, TumorSpec } from '../tissue/tumor'
import type { Pose } from './pose'
import type { Site } from './site'
import type { Vec3 } from './space'

export type ToolKind =
  | 'forceps'
  | 'apc'
  | 'cautery'
  | 'laser'
  | 'cryo'
  | 'suction'
  | 'snare'
  | 'none'

export interface StentSpec {
  kind: 'covered' | 'bare' | 'silicone'
  /** Length and outer diameter when open, mm. */
  length: number
  diameter: number
  /** Planned middle of the stent, mm from the middle of the lesion. */
  middle?: number
}

export interface SceneSpec {
  site: Site
  /** Half of the length of wall that narrows, mm. */
  half: number
  tumor?: Omit<TumorSpec, 'site'>
  /** What has been done to the tumor in a given pose. */
  edit?: (pose: Pose) => TissueEdit
  tool?: ToolKind
  toolSize?: number
  balloonLength?: number
  stent?: StentSpec
  /** Room in front of the lens, mm, when the scene draws its own tumor. */
  ahead?: (from: Vec3, along: Vec3) => number
}

export interface Framing {
  /** Point kept in the middle, mm. */
  target: Vec3
  width: number
  height: number
  /** Direction the camera looks from; straight from the front when absent. */
  from?: Vec3
}
