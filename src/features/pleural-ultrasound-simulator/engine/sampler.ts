import type { Anatomy } from './anatomy'
import { fieldAt } from './anatomy'
import type { Vec3 } from './geometry'
import { TISSUE } from './tissue'

export interface Patient extends Anatomy {
  readonly interior: Uint8Array
  /** See `FluidLook.sweep`. */
  readonly sweep?: number
}

const step = (low: number, high: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

const PROBE_MM = 4

/**
 * What lies at a point with the diaphragm `breathMm` below its resting place. This repeats the
 * motion in `tissueAt` in `shaders.ts`, so a readout agrees with the picture.
 */
export function tissueAt(patient: Patient, p: Vec3, breathMm: number): number {
  const wall = voxel(patient, patient.wall, p)
  if (wall !== 0) {
    return wall === TISSUE.outside && fieldAt(patient, p, 0) > 0.3 ? TISSUE.skin : wall
  }
  if (breathMm === 0) return voxel(patient, patient.interior, p) || TISSUE.abdominalFat
  const chest = 1 - step(-410, -235, p[2])
  let [x, y, z] = p
  z += breathMm * (0.1 + 0.9 * chest)
  const past = fieldAt(patient, p, 1)
  const inward = breathMm * 0.32 * step(1, 16, past) * step(-470, -440, p[2])
  if (inward > 0.05) {
    const e = PROBE_MM
    const slope = (dx: number, dy: number, dz: number) =>
      fieldAt(patient, [p[0] + dx, p[1] + dy, p[2] + dz], 1) -
      fieldAt(patient, [p[0] - dx, p[1] - dy, p[2] - dz], 1)
    const g = [slope(e, 0, 0), slope(0, e, 0), slope(0, 0, e)]
    const size = Math.hypot(g[0], g[1], g[2])
    if (size > 0.5) {
      x += (g[0] / size) * inward
      y += (g[1] / size) * inward
      z += (g[2] / size) * inward
    }
  }
  const code = voxel(patient, patient.interior, [x, y, z])
  if (code === TISSUE.pleuralAir && patient.sweep) {
    const ahead = voxel(patient, patient.interior, [x, y + patient.sweep * breathMm, z])
    if (ahead === TISSUE.lung) return ahead
  }
  return code || TISSUE.abdominalFat
}

function voxel(anatomy: Anatomy, data: Uint8Array, p: Vec3): number {
  const { size: n, spacingMm: s, originLpsMm: o } = anatomy.manifest
  const i = Math.round((p[0] - o[0]) / s[0])
  const j = Math.round((p[1] - o[1]) / s[1])
  const k = Math.max(0, Math.min(n[2] - 1, Math.round((p[2] - o[2]) / s[2])))
  if (i < 0 || j < 0 || i >= n[0] || j >= n[1]) return TISSUE.outside
  return data[i + n[0] * (j + n[1] * k)]
}
