import type { Vec3 } from '@/features/procedure-course/stage/label'

// Bound once: these run millions of times for each zone.
const { cos, floor, hypot, max, min, sin } = Math

/**
 * The block of right upper lobe that every view and calculation shares. Mirrors
 * `scripts/peripheral-ablation/lung_block.py`.
 *
 * Millimetres: x toward the patient's left (hilum), y cranial, z anterior.
 */
export const LOW: Vec3 = [-40, -34, -30]
export const HIGH: Vec3 = [38, 36, 30]
export const GRID = { size: [98, 88, 76] as Vec3, step: 0.8, range: 4 }

const PLEURA_CENTRE: Vec3 = [74, 2, -6]
export const PLEURA_RADIUS = 108
const FISSURE = { normal: [-0.4199, -0.8998, 0.12] as Vec3, offset: 33.5 }

/** Distance to the visceral pleura, negative inside the lung. */
export const pleura = (x: number, y: number, z: number) =>
  hypot(x - PLEURA_CENTRE[0], y - PLEURA_CENTRE[1], z - PLEURA_CENTRE[2]) - PLEURA_RADIUS

/** Distance to the fissure, positive in the lobe below. */
export const fissure = (x: number, y: number, z: number) =>
  x * FISSURE.normal[0] +
  y * FISSURE.normal[1] +
  z * FISSURE.normal[2] -
  FISSURE.offset -
  1.4 * sin(x / 13) * cos(z / 17)

const HILUM: Vec3[] = [
  [41, -13.4, -2.2],
  [30, -10, -1.5],
  [22, -7, -1],
]
/** The two bronchi that carry the robotic catheter, hilum first. */
const TO_SEGMENT: Vec3[] = [
  ...HILUM,
  [14, -3, -0.5],
  [6, 1, 0],
  [0, 4, 0.2],
  [-7, 7, 0.4],
  [-14, 9.4, 0.8],
  [-21, 11, 1.4],
]
const TO_CENTRE: Vec3[] = [...HILUM, [20, 1, 5], [14, 12, 10]]

export type SiteId = 'clear' | 'vessel' | 'pleura' | 'central'

export interface Site {
  centre: Vec3
  radius: number
  bronchus: Vec3[]
  /** Where the tool leaves the airway on its way to the centre. */
  entry: Vec3
}

export const SITES: Record<SiteId, Site> = {
  clear: { centre: [-16, 9.5, 1.6], radius: 7, bronchus: TO_SEGMENT, entry: [-3, 5.3, 0.3] },
  vessel: { centre: [-1, 8.5, 3.5], radius: 7.5, bronchus: TO_SEGMENT, entry: [9.5, -0.7, -0.2] },
  pleura: { centre: [-26.5, 12, 2], radius: 7, bronchus: TO_SEGMENT, entry: [-13, 9.1, 0.7] },
  central: { centre: [15.4, 17.6, -3.6], radius: 9, bronchus: TO_CENTRE, entry: [19.6, 1.8, 5.3] },
}

/** Decoded grid: four bytes per voxel (airway lumen, artery, vein, calibre), x fastest. */
export interface Volume {
  data: Uint8Array
}

const [NX, NY, NZ] = GRID.size

/** Trilinear value of one channel, in millimetres. */
export function sampleVolume(
  volume: Volume,
  channel: 0 | 1 | 2 | 3,
  x: number,
  y: number,
  z: number,
) {
  const fx = min(NX - 1.001, max(0, (x - LOW[0]) / GRID.step))
  const fy = min(NY - 1.001, max(0, (y - LOW[1]) / GRID.step))
  const fz = min(NZ - 1.001, max(0, (z - LOW[2]) / GRID.step))
  const i = floor(fx)
  const j = floor(fy)
  const k = floor(fz)
  const at = (a: number, b: number, c: number) =>
    volume.data[(((k + c) * NY + j + b) * NX + i + a) * 4 + channel]
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const u = fx - i
  const v = fy - j
  const w = fz - k
  const value = mix(
    mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v),
    mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v),
    w,
  )
  return channel === 3 ? (value / 255) * GRID.range : (value / 255) * 2 * GRID.range - GRID.range
}

export const VOLUME_BYTES = NX * NY * NZ * 4
