import type { Vec3 } from '@/features/procedure-course/stage/label'

import { pleura, type SiteId, SITES } from './block'
import { ACTIVE, type Energy } from './solver'

/** The course of the tools: along the bronchus, out through its wall, and straight to the target. */
export interface Route {
  /** Points every STEP mm from the hilum, with a frame that does not twist. */
  points: Vec3[]
  tangents: Vec3[]
  normals: Vec3[]
  length: number
  /** Distances along the route. */
  entry: number
  target: number
  /** Where the 3.5 mm catheter stops, because the airway becomes too small or the wall is reached. */
  parked: number
  axis: Vec3
}

export const ROUTE_STEP = 0.5

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: Vec3): Vec3 => {
  const n = Math.hypot(...a) || 1
  return [a[0] / n, a[1] / n, a[2] / n]
}
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/** Direction from the airway wall to a point: the axis of a tool that ends there. */
export const axisTo = (site: SiteId, at: Vec3): Vec3 => unit(sub(at, SITES[site].entry))

/**
 * Moves a planned center by millimeters: `along` the tool toward its tip, and `offset` in patient
 * directions.
 */
export function aim(site: SiteId, along = 0, offset: Vec3 = [0, 0, 0]): Vec3 {
  const at = add(SITES[site].centre, offset)
  return add(at, axisTo(site, at), along)
}

const spline = (p: Vec3[], i: number, t: number): Vec3 => {
  const a = p[Math.max(0, i - 1)]
  const b = p[i]
  const c = p[i + 1]
  const d = p[Math.min(p.length - 1, i + 2)]
  return [0, 1, 2].map((k) => {
    const m = (c[k] - a[k]) / 2
    const n = (d[k] - b[k]) / 2
    const s = c[k] - b[k]
    return b[k] + m * t + (3 * s - 2 * m - n) * t * t + (m + n - 2 * s) * t * t * t
  }) as Vec3
}

export function routeTo(site: SiteId, at: Vec3): Route {
  const { bronchus, entry } = SITES[site]
  const inside = bronchus.filter((p) => dot(sub(entry, p), unit(sub(entry, bronchus[0]))) > 5)
  const axis = axisTo(site, at)
  // A little of the straight part ahead of the wall, so that the tool bends gently.
  const way = [...inside, entry]
  const raw: Vec3[] = []
  for (let i = 0; i < way.length - 1; i += 1)
    for (let t = 0; t < 1; t += 0.02) raw.push(spline(way, i, t))
  for (let s = 0; s < 60; s += 0.2) raw.push(add(entry, axis, s))
  // Even spacing, then a light smoothing of the corner.
  let points: Vec3[] = [raw[0]]
  let carry = 0
  for (let i = 1; i < raw.length; i += 1) {
    const from = raw[i - 1]
    const step = Math.hypot(...sub(raw[i], from))
    let at = ROUTE_STEP - carry
    while (at <= step) {
      points.push(add(from, sub(raw[i], from), at / step))
      at += ROUTE_STEP
    }
    carry = (carry + step) % ROUTE_STEP
  }
  for (let pass = 0; pass < 60; pass += 1)
    points = points.map((p, i) =>
      i === 0 || i === points.length - 1
        ? p
        : ([0, 1, 2].map((k) => p[k] * 0.5 + (points[i - 1][k] + points[i + 1][k]) * 0.25) as Vec3),
    )
  const tangents = points.map((_, i) =>
    unit(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)])),
  )
  const normals: Vec3[] = [unit(cross(tangents[0], [0, 0, 1]))]
  for (let i = 1; i < points.length; i += 1) {
    const last = normals[i - 1]
    normals.push(unit(add(last, tangents[i], -dot(last, tangents[i]))))
  }
  const closest = (q: Vec3) => {
    let best = 0
    let near = Infinity
    points.forEach((p, i) => {
      const d = Math.hypot(...sub(p, q))
      if (d < near) {
        near = d
        best = i
      }
    })
    return best * ROUTE_STEP
  }
  const wall = closest(entry)
  const narrow = points.findIndex((p) => p[0] < 1.5)
  return {
    points,
    tangents,
    normals,
    length: (points.length - 1) * ROUTE_STEP,
    entry: wall,
    target: closest(at),
    parked: Math.min(wall - 3, narrow < 0 ? Infinity : narrow * ROUTE_STEP),
    axis,
  }
}

/**
 * The planned center for an energy: on the tumor, but pulled back where the tip would otherwise
 * reach the pleura.
 */
export function plannedAt(site: SiteId, energy: Energy, along = 0, offset: Vec3 = [0, 0, 0]): Vec3 {
  let back = along
  while (back > -20) {
    const at = aim(site, back, offset)
    if (pleura(...add(at, axisTo(site, at), tipAhead(energy))) < -2) return at
    back -= 0.5
  }
  return aim(site, back, offset)
}

/** Distance from the tip of an applicator back to the center of its active part. */
export const tipAhead = (energy: Energy) => ACTIVE[energy] / 2 + (energy === 'mwa' ? -2 : 0.5)
