/**
 * Geometry shared by the 3D scene, the trainer and the tests. Millimetres, in the tracheal frame of
 * scripts/rigid-bronchoscopy/head_shapes.py: x = patient left, y = cranial, z = anterior. The model
 * is built with the head extended and the mouth open; every number here mirrors that file.
 */
export type Vec3 = [number, number, number]
export type YZ = [y: number, z: number]

export const RAD = Math.PI / 180
const LEAN = 25 * RAD
export const CONDYLE: YZ = [90.6, -88.7]
const FACE: YZ = [Math.cos(LEAN), Math.sin(LEAN)]
const VERTEX: YZ = [Math.sin(LEAN), -Math.cos(LEAN)]
const headPoint = (a: number, u: number): YZ => [
  CONDYLE[0] + a * FACE[0] + u * VERTEX[0],
  CONDYLE[1] + a * FACE[1] + u * VERTEX[1],
]

export const GAPE = 24 * RAD
/** Jaw joint with the condyles forward, and the slide that brings them back as the mouth closes. */
export const JAW_JOINT = headPoint(22, 8)
export const JAW_SLIDE: YZ = [10 * FACE[0] - 4 * VERTEX[0], 10 * FACE[1] - 4 * VERTEX[1]]
export const SKULL_JOINT: YZ = [88, -80]
export const NECK_JOINT: YZ = [50, -36]
/** Rotation from the pillow to full extension, shared between the two joints. */
export const SKULL_TURN = 26 * RAD
export const NECK_TURN = 19 * RAD

export const UPPER_INCISOR = headPoint(91.6, -45.4)
/** Root of the epiglottis, about which it lifts. */
export const EPIGLOTTIS_ROOT: YZ = [44, 7.6]
/** Trunk and trachea slope 15 degrees to the table when the patient lies flat. */
export const TABLE_TILT = 15 * RAD

export const CORDS = 20
export const CRICOID = 0
export const CARINA = -104
export const BARREL_RADIUS = 6
/** Closest the axis of the barrel comes to the biting edge: barrel, guard and thumb. */
export const FULCRUM = 13

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export const turn = ([y, z]: YZ, [cy, cz]: YZ, angle: number): YZ => {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [cy + (y - cy) * c - (z - cz) * s, cz + (y - cy) * s + (z - cz) * c]
}

export interface BarrelAxis {
  /** Leading edge of the barrel. */
  tip: YZ
  /** Unit vector toward the tip, and the anterior normal. */
  along: YZ
  front: YZ
}

/**
 * The barrel turns about the thumb on the upper teeth. `angle` is measured from the trachea in
 * degrees, `depth` is how far the tip has passed the teeth, `rise` lifts the whole barrel forward.
 */
export function barrelAxis(depth: number, angle: number, rise = 0): BarrelAxis {
  const a = angle * RAD
  const along: YZ = [-Math.cos(a), -Math.sin(a)]
  const front: YZ = [-Math.sin(a), Math.cos(a)]
  const off = FULCRUM + rise
  return {
    tip: [
      UPPER_INCISOR[0] + front[0] * off + along[0] * depth,
      UPPER_INCISOR[1] + front[1] * off + along[1] * depth,
    ],
    along,
    front,
  }
}

/** Depth at which a barrel lying along the trachea reaches level y. */
export const depthTo = (y: number) => UPPER_INCISOR[0] - y

/** Midway between tongue and palate or back wall: which side of the barrel a tissue lies on. */
const MIDDLE: YZ[] = [
  [50, -5],
  [60, -8],
  [70, -14],
  [80, -22],
  [90, -29],
  [100, -35],
  [110, -26],
  [138, 0],
  [170, 26],
]
export function tissueSide(y: number, z: number) {
  const i = clamp(
    MIDDLE.findIndex(([at]) => at > y),
    1,
    MIDDLE.length - 1,
  )
  const [a, b] = [MIDDLE[i - 1], MIDDLE[y > 170 ? MIDDLE.length - 1 : i]]
  const middle = mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0] || 1), 0, 1))
  return clamp((z - middle) / 3, -1, 1) * smooth(46, 56, y)
}
