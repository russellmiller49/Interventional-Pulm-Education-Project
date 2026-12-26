import { PoseStore } from '@/features/procedure-course/stage/pose'
import type { Vec3 } from '@/features/procedure-course/stage/label'

import { SITES, type SiteId } from '../engine/block'

/** Everything that moves in the lung block and on its scans, as plain numbers. */
export interface AblationPose {
  /** Where the three scan planes cross, mm. */
  x: number
  y: number
  z: number
  /** 0-1: the catheter from the hilum to where it parks. */
  catheter: number
  /** 0-1: the needle and dilator from the catheter to the target. */
  needle: number
  /** 0-1: the applicator from the catheter to its planned position. */
  applicator: number
  /** 0-1 through the frames of the solved zone. */
  time: number
  /** Movement of the lung around the target, mm. */
  moveX: number
  moveY: number
  moveZ: number
  /** Collapse of the dependent lung: 0 none, 1 the posterior third, 2 past the middle. */
  collapse: number
  /** Air in the pleural space, mm. */
  air: number
  /** 0-1: blood in the airway and alveoli around the target. */
  blood: number
  /** 0-1: saline in dependent lung. */
  saline: number
  /** 0-1: ground glass that has formed on the scan. */
  halo: number
}

export const REST: AblationPose = {
  x: 0,
  y: 0,
  z: 0,
  catheter: 0,
  needle: 0,
  applicator: 0,
  time: 0,
  moveX: 0,
  moveY: 0,
  moveZ: 0,
  collapse: 0,
  air: 0,
  blood: 0,
  saline: 0,
  halo: 1,
}

export const poseFor = (site: SiteId, pose: Partial<AblationPose> = {}): AblationPose => {
  const [x, y, z] = SITES[site].centre
  return { ...REST, x, y, z, ...pose }
}

export class AblationStore extends PoseStore<AblationPose> {}

export type Plane = 'coronal' | 'axial' | 'sagittal'

/** Unit normal of each scan plane, toward the viewer. */
export const TOWARD: Record<Plane, Vec3> = {
  coronal: [0, 0, 1],
  axial: [0, -1, 0],
  sagittal: [1, 0, 0],
}
