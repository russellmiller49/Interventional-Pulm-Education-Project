/**
 * Lofted surfaces for the suite's equipment housings.
 *
 * A loft is a stack of closed rings joined into one smooth skin. Each ring is listed
 * counter-clockwise as seen from the direction the stack advances in, which makes every face point
 * outward. Pure geometry: no React, and nothing here knows what it is drawing.
 */
import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { Point3 } from '../../lib/physics'

export type Ring = readonly Point3[]

/** One smooth skin through `rings`, closed at either end by a fan to the end ring's centroid. */
export function loftGeometry(
  rings: readonly Ring[],
  { capStart = true, capEnd = true }: { capStart?: boolean; capEnd?: boolean } = {},
): BufferGeometry {
  const count = rings[0].length
  if (rings.length < 2 || rings.some((ring) => ring.length !== count))
    throw new Error('A loft needs two or more rings of one size.')
  const positions: number[] = rings.flatMap((ring) => ring.flat())
  const index: number[] = []
  for (let r = 0; r < rings.length - 1; r++)
    for (let p = 0; p < count; p++) {
      const a = r * count + p,
        b = r * count + ((p + 1) % count),
        c = a + count,
        d = b + count
      index.push(a, b, c, b, d, c)
    }
  const centroid = (ring: Ring): Point3 =>
    ring
      .reduce<Point3>(
        (sum, point) => [sum[0] + point[0], sum[1] + point[1], sum[2] + point[2]],
        [0, 0, 0],
      )
      .map((n) => n / ring.length) as Point3
  if (capStart) {
    const centre = positions.length / 3
    positions.push(...centroid(rings[0]))
    for (let p = 0; p < count; p++) index.push(centre, (p + 1) % count, p)
  }
  if (capEnd) {
    const centre = positions.length / 3,
      base = (rings.length - 1) * count
    positions.push(...centroid(rings[rings.length - 1]))
    for (let p = 0; p < count; p++) index.push(centre, base + p, base + ((p + 1) % count))
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

const signedPower = (value: number, exponent: number) =>
  Math.sign(value) * Math.abs(value) ** exponent

/**
 * A rounded cross-section in the plane of two axes: a superellipse, squarer as `squareness` rises
 * (2 is an ellipse). `flatBelow` squares off the lower half only, the way a body rests on a pad.
 */
export function sectionRing(
  place: (across: number, up: number) => Point3,
  halfWidth: number,
  low: number,
  high: number,
  options: { segments?: number; squareness?: number; flatBelow?: number } = {},
): Ring {
  const { segments = 40, squareness = 2.4 } = options
  const flatBelow = options.flatBelow ?? squareness
  const centre = (low + high) / 2,
    half = (high - low) / 2
  return Array.from({ length: segments }, (_, i) => {
    const angle = (i / segments) * Math.PI * 2
    const sine = Math.sin(angle)
    const n = sine < 0 ? flatBelow : squareness
    return place(
      halfWidth * signedPower(Math.cos(angle), 2 / n),
      centre + half * signedPower(sine, 2 / n),
    )
  })
}
