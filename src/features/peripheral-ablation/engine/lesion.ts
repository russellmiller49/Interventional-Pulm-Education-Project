import type { Vec3 } from '@/features/procedure-course/stage/label'

import { type SiteId, SITES } from './block'

export type LesionShape = 'round' | 'dumbbell'

export interface Lesion {
  centre: Vec3
  radius: number
  shape: LesionShape
  /** Ground-glass rather than solid. */
  subsolid: boolean
}

export const lesionAt = (
  site: SiteId,
  { radius, shape = 'round', subsolid = false }: Partial<Omit<Lesion, 'centre'>> = {},
): Lesion => ({ centre: SITES[site].centre, radius: radius ?? SITES[site].radius, shape, subsolid })

/** Where the second, smaller lobe of a dumbbell-shaped lesion lies, in lesion radii. */
export const DUMBBELL = { offset: [-0.35, 1.25, -0.3] as Vec3, radius: 0.72 }

const lobes = (x: number, y: number, z: number) =>
  0.07 * Math.sin(3.1 * x + 1.3) * Math.sin(2.7 * y + 0.4) +
  0.06 * Math.sin(2.9 * z + 2.1 * x + 2) +
  0.045 * Math.sin(5.3 * y - 3.7 * z + 0.7)

/**
 * Distance to the surface of the lesion, negative inside: a lobulated ball, or two of them. The
 * shader in `scene/shaders.ts` repeats this function.
 */
export function lesionDistance({ centre, radius, shape }: Lesion, x: number, y: number, z: number) {
  const px = (x - centre[0]) / radius
  const py = (y - centre[1]) / radius
  const pz = (z - centre[2]) / radius
  let d = Math.hypot(px, py, pz) - 1
  if (shape === 'dumbbell') {
    const [ox, oy, oz] = DUMBBELL.offset
    const second = Math.hypot(px - ox, py - oy, pz - oz) - DUMBBELL.radius
    const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (second - d)) / 0.25))
    d = second * (1 - h) + d * h - 0.25 * h * (1 - h)
  }
  return (d + lobes(px, py, pz)) * radius
}
