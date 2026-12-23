/**
 * Geometry shared by the neck scenes, in millimetres. The frame is the one the anatomy model is
 * built in (scripts/tracheostomy/neck_shapes.py): x = patient left, y = cranial along the trachea,
 * z = anterior. y = 0 is the lower border of the cricoid and z = 0 the axis of the tracheal lumen.
 */

export type Vec3 = [number, number, number]

export const RING_PITCH = 6.2
export const RING_HALF_HEIGHT = 2.1
export const LUMEN_FRONT = 9
export const LUMEN_BACK = 6.7
export const LUMEN_HALF_WIDTH = 9.5
export const CARINA_Y = -108
export const CORDS_Y = 20

export const ringY = (n: number) => -4 - (n - 1) * RING_PITCH
/** Centre of the space between ring n and ring n + 1. */
export const interspaceY = (n: number) => ringY(n) - RING_PITCH / 2

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Midline skin height above the tracheal axis, read off the model. */
const SKIN: [number, number][] = [
  [-60, 47.9],
  [-50, 35.7],
  [-40, 32.8],
  [-30, 29.8],
  [-20, 26.9],
  [-10, 24.1],
  [0, 21.4],
  [10, 21],
  [20, 21.8],
  [30, 22.6],
  [45, 22.3],
]
export function skinZ(y: number) {
  const i = clamp(
    SKIN.findIndex(([at]) => at > y),
    1,
    SKIN.length - 1,
  )
  const [y0, z0] = SKIN[i - 1]
  const [y1, z1] = SKIN[i]
  return mix(z0, z1, clamp((y - y0) / (y1 - y0)))
}

/**
 * The path a tracheostomy tube takes: an arc through the front of the neck that meets the tracheal
 * wall at the puncture and turns to run down the lumen. `l` is the distance along it.
 */
export const ARC_RADIUS = 32
const WALL_Z = 10
const WALL_ANGLE = Math.asin(1 - WALL_Z / ARC_RADIUS)
export const TRACT_WALL = ARC_RADIUS * WALL_ANGLE
const SKIN_Z = 22.9
const skinAngle = (front: number) => Math.asin(1 - (SKIN_Z - front) / ARC_RADIUS)
export const TRACT_SKIN = ARC_RADIUS * skinAngle(0)
/** Where the path meets the skin, measured along it. */
export const tractSkin = (front = 0) => ARC_RADIUS * skinAngle(front)
const ARC_END = (ARC_RADIUS * Math.PI) / 2

/**
 * y of the start of the arc for a puncture at `level`. `front` lifts the whole path toward the skin
 * from the same incision: at 16 it runs down in front of the trachea and never enters it.
 */
export const arcStart = (level: number, front = 0) =>
  level +
  ARC_RADIUS * (1 - Math.cos(WALL_ANGLE)) +
  ARC_RADIUS * (Math.cos(skinAngle(0)) - Math.cos(skinAngle(front)))

export interface PathPoint {
  y: number
  z: number
  /** Unit tangent, pointing toward the lungs. */
  ty: number
  tz: number
}

export function tractPath(l: number, level: number, front = 0): PathPoint {
  const y0 = arcStart(level, front)
  if (l > ARC_END) return { y: y0 - ARC_RADIUS - (l - ARC_END), z: front, ty: -1, tz: 0 }
  // Outside the skin the path carries straight on.
  const skin = skinAngle(front)
  const a = Math.max(l / ARC_RADIUS, skin)
  const ty = -Math.sin(a)
  const tz = -Math.cos(a)
  const past = Math.min(l - ARC_RADIUS * skin, 0)
  return {
    y: y0 - ARC_RADIUS * (1 - Math.cos(a)) + ty * past,
    z: front + ARC_RADIUS * (1 - Math.sin(a)) + tz * past,
    ty,
    tz,
  }
}

/** The straight line a needle takes from the skin to the same puncture. */
export function needlePath(l: number, level: number): PathPoint {
  const skin = tractPath(TRACT_SKIN, level)
  const wall = tractPath(TRACT_WALL, level)
  const length = Math.hypot(wall.y - skin.y, wall.z - skin.z)
  const ty = (wall.y - skin.y) / length
  const tz = (wall.z - skin.z) / length
  return { y: wall.y + ty * (l - TRACT_WALL), z: wall.z + tz * (l - TRACT_WALL), ty, tz }
}

/** Oral endotracheal tube: straight in the trachea, curving back behind the tongue. */
export function oralPath(y: number): PathPoint {
  const t = clamp((y - 26) / 44)
  const z = -8.4 * t * t * (3 - 2 * t)
  const slope = (-8.4 * 6 * t * (1 - t)) / 44
  const n = Math.hypot(1, slope)
  return { y, z, ty: -1 / n, tz: -slope / n }
}
