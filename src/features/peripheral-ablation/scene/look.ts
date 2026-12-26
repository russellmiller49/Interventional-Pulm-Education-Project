import type { Vec3 } from '@/features/procedure-course/stage/label'

/** How the block is drawn: cut open through the tumor, or without its lung tissue. */
export type Look = 'cut' | 'open'

/** The lung weeks to months after treatment. */
export interface Healing {
  /** Half-size of the treated area, mm; density, HU; ground glass around it, mm; cavity, mm. */
  scar: [number, number, number, number]
  /** 0-1: contraction into a band toward the pleura. */
  band: number
  /** Radius of new growth at the edge, mm. */
  bulge: number
  /** Uptake on PET, 0-1: even rim, and one spot at the edge. */
  pet?: [number, number]
}

export interface ScanOptions {
  /** Outline of the tumor from the first scan. */
  outline?: boolean
  /** Line five millimeters around the tumor. */
  marginLine?: boolean
  /** Planned zone. */
  plan?: { at: Vec3; axis: Vec3; long: number; short: number }
  /** Ring where navigation expects the tumor. */
  target?: Vec3
  healing?: Healing
  /** The lung moved while the scanner turned. */
  smear?: boolean
  /** Image noise: 1 for cone-beam CT, less for diagnostic CT. */
  grain?: number
}
