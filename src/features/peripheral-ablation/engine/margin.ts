import type { Vec3 } from '@/features/procedure-course/stage/label'

import { type Lesion, lesionDistance } from './lesion'
import { COUNT, EDGE, SIZE, STEP } from './solver'
import { sampleField } from './surface'

const [NX, NY, NZ] = SIZE
/** Bytes per millimeter in a distance field; 128 is the edge of the dead zone, more is inside. */
export const PER_MM = 11
const FAR = 11

/**
 * Turns injury into distance from the edge of the dead zone, in millimeters, so that a margin is a
 * plain lookup. Fast sweeping from the sub-voxel position of the edge.
 */
export function edgeDistance(injury: Uint8Array): Uint8Array {
  const d = new Float32Array(COUNT).fill(FAR)
  const out = new Uint8Array(COUNT)
  const low = [NX, NY, NZ]
  const high = [-1, -1, -1]
  const DY = NX
  const DZ = NX * NY
  for (let k = 1; k < NZ - 1; k += 1)
    for (let j = 1; j < NY - 1; j += 1)
      for (let i = 1; i < NX - 1; i += 1) {
        const n = (k * NY + j) * NX + i
        const v = injury[n] - EDGE
        const near = [
          injury[n - 1],
          injury[n + 1],
          injury[n - DY],
          injury[n + DY],
          injury[n - DZ],
          injury[n + DZ],
        ]
        // Along each axis: how far to the crossing, if the neighbor lies on the other side.
        let sum = 0
        for (let a = 0; a < 6; a += 2) {
          let t = Infinity
          for (let s = a; s < a + 2; s += 1) {
            const w = near[s] - EDGE
            if (v >= 0 !== w >= 0) t = Math.min(t, v / (v - w))
          }
          if (t < Infinity) sum += 1 / Math.max(t * STEP, 0.02) ** 2
        }
        if (!sum) continue
        d[n] = 1 / Math.sqrt(sum)
        const at = [i, j, k]
        for (let a = 0; a < 3; a += 1) {
          low[a] = Math.min(low[a], at[a])
          high[a] = Math.max(high[a], at[a])
        }
      }
  if (high[0] < 0) return out
  const pad = Math.ceil(FAR / STEP)
  for (let a = 0; a < 3; a += 1) {
    low[a] = Math.max(1, low[a] - pad)
    high[a] = Math.min(SIZE[a] - 2, high[a] + pad)
  }
  const fixed = Uint8Array.from(d, (v) => (v < FAR ? 1 : 0))
  for (let sweep = 0; sweep < 8; sweep += 1) {
    const dir = [sweep & 1, (sweep >> 1) & 1, sweep >> 2]
    const range = dir.map((r, a) => (r ? [high[a], low[a] - 1, -1] : [low[a], high[a] + 1, 1]))
    for (let k = range[2][0]; k !== range[2][1]; k += range[2][2])
      for (let j = range[1][0]; j !== range[1][1]; j += range[1][2])
        for (let i = range[0][0]; i !== range[0][1]; i += range[0][2]) {
          const n = (k * NY + j) * NX + i
          if (fixed[n]) continue
          let a = Math.min(d[n - 1], d[n + 1])
          let b = Math.min(d[n - DY], d[n + DY])
          let c = Math.min(d[n - DZ], d[n + DZ])
          if (a > b) [a, b] = [b, a]
          if (b > c) [b, c] = [c, b]
          if (a > b) [a, b] = [b, a]
          let x = a + STEP
          if (x > b) {
            x = (a + b + Math.sqrt(Math.max(0, 2 * STEP * STEP - (a - b) ** 2))) / 2
            if (x > c) {
              const s = a + b + c
              x =
                (s + Math.sqrt(Math.max(0, s * s - 3 * (a * a + b * b + c * c - STEP * STEP)))) / 3
            }
          }
          if (x < d[n]) d[n] = x
        }
  }
  for (let n = 0; n < COUNT; n += 1)
    out[n] = Math.max(
      0,
      Math.min(255, Math.round(EDGE + (injury[n] >= EDGE ? d[n] : -d[n]) * PER_MM)),
    )
  return out
}

/** Distance inside the dead zone at a point, mm; negative where tissue survives. */
export const depthInZone = (edge: Uint8Array, x: number, y: number, z: number) =>
  (sampleField(edge, x, y, z) - EDGE) / PER_MM

/** Evenly spread directions, for points on the surface of the tumor. */
const DIRECTIONS: Vec3[] = Array.from({ length: 900 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 900
  const r = Math.sqrt(1 - y * y)
  const a = i * Math.PI * (3 - Math.sqrt(5))
  return [r * Math.cos(a), y, r * Math.sin(a)]
})

/** Points on the surface of the tumor. */
export function lesionSurface(lesion: Lesion, directions: readonly Vec3[] = DIRECTIONS): Vec3[] {
  return directions.map(([x, y, z]) => {
    // Outermost crossing along the ray.
    let near = 0
    let far = lesion.radius * 2.4
    for (let r = far; r > 0; r -= lesion.radius * 0.1)
      if (
        lesionDistance(
          lesion,
          lesion.centre[0] + x * r,
          lesion.centre[1] + y * r,
          lesion.centre[2] + z * r,
        ) < 0
      ) {
        near = r
        far = r + lesion.radius * 0.1
        break
      }
    for (let i = 0; i < 12; i += 1) {
      const r = (near + far) / 2
      if (
        lesionDistance(
          lesion,
          lesion.centre[0] + x * r,
          lesion.centre[1] + y * r,
          lesion.centre[2] + z * r,
        ) < 0
      )
        near = r
      else far = r
    }
    return [lesion.centre[0] + x * near, lesion.centre[1] + y * near, lesion.centre[2] + z * near]
  })
}

export type Side = 'left' | 'right' | 'cranial' | 'caudal' | 'anterior' | 'posterior'

export interface Margin {
  /** Thinnest cover, mm. Negative: living tumor. */
  least: number
  at: Vec3
  /** The direction in which it is thinnest. */
  side: Side
  /** Share of the tumor surface with at least five millimeters of cover. */
  covered: number
}

const surfaces = new WeakMap<Lesion, Vec3[]>()

export function marginOf(lesion: Lesion, edge: Uint8Array): Margin {
  let points = surfaces.get(lesion)
  if (!points) surfaces.set(lesion, (points = lesionSurface(lesion)))
  let least = Infinity
  let at: Vec3 = lesion.centre
  let covered = 0
  for (const p of points) {
    const m = depthInZone(edge, ...p)
    if (m >= 5) covered += 1
    if (m < least) {
      least = m
      at = p
    }
  }
  const way = at.map((v, k) => v - lesion.centre[k])
  const axis = way.reduce((best, v, k) => (Math.abs(v) > Math.abs(way[best]) ? k : best), 0)
  const side = (
    [
      ['right', 'left'],
      ['caudal', 'cranial'],
      ['posterior', 'anterior'],
    ] as Side[][]
  )[axis][way[axis] > 0 ? 1 : 0]
  return { least, at, side, covered: covered / points.length }
}

/** Length along the tool and mean width across it of the dead zone around a point, mm. */
export function zoneSpan(edge: Uint8Array, at: Vec3, axis: Vec3) {
  const reach = (way: Vec3) => {
    let r = 0
    while (
      r < 45 &&
      depthInZone(edge, at[0] + way[0] * r, at[1] + way[1] * r, at[2] + way[2] * r) > 0
    )
      r += 0.25
    return r
  }
  const flip = (way: Vec3): Vec3 => [-way[0], -way[1], -way[2]]
  // Two directions across the tool.
  const side: Vec3 = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const cross = (a: Vec3, b: Vec3): Vec3 => {
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const n = Math.hypot(...c) || 1
    return [c[0] / n, c[1] / n, c[2] / n]
  }
  const u = cross(axis, side)
  const v = cross(axis, u)
  return {
    long: reach(axis) + reach(flip(axis)),
    short: (reach(u) + reach(flip(u)) + reach(v) + reach(flip(v))) / 2,
  }
}
