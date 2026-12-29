import tree from './tree.json'

/**
 * The airway tree in millimetres: x toward the patient's left, y cranial, z anterior, with the main
 * carina at the origin. `tree.json` is written by scripts/central-airway/airway_shapes.py, which
 * also makes the meshes, so distances computed here agree with what is drawn.
 */
export type Vec3 = [number, number, number]
export type BranchId = keyof typeof tree

interface Branch {
  parent: string | null
  flat: number
  /** x, y, z, lumen radius, every 2 mm. */
  points: number[][]
}
const branches = tree as unknown as Record<BranchId, Branch>
export const branchIds = Object.keys(branches) as BranchId[]
export const WALL = 2.1

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - (h * h * h * k) / 6
}
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const unit = (a: Vec3): Vec3 => {
  const n = Math.hypot(...a) || 1
  return [a[0] / n, a[1] / n, a[2] / n]
}

/** Distance to the lumen surface of one branch; negative inside. */
function branchLumen(x: number, y: number, z: number, { points, flat }: Branch) {
  let best = 1e9
  let radius = 1
  let axis = 0
  for (let i = 0; i + 1 < points.length; i += 1) {
    const a = points[i]
    const b = points[i + 1]
    const ux = b[0] - a[0]
    const uy = b[1] - a[1]
    const uz = b[2] - a[2]
    const t = clamp(
      ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz),
    )
    const r = a[3] + (b[3] - a[3]) * t
    const cz = a[2] + uz * t
    const d = Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - cz) - r
    if (d < best) {
      best = d
      radius = r
      axis = cz
    }
  }
  if (!flat) return best
  return smax(best, axis - z - radius * (0.72 + 0.28 * (1 - flat)), 0.32 * radius)
}

/** Distance to the lumen surface of the tree, or of the branches named; negative inside. */
export function lumen(p: Vec3, only: readonly BranchId[] = branchIds) {
  let d = 60
  for (const id of only)
    d = smin(
      d,
      branchLumen(p[0], p[1], p[2], branches[id]),
      id === 'right-main' || id === 'left-main' ? 4 : 2.2,
    )
  return d
}

/** The same distance, quicker, for many points within `reach` of one place. */
export function lumenAround(center: Vec3, reach: number, only: readonly BranchId[]) {
  const near = only
    .map((id) => {
      const branch = branches[id]
      const keep = branch.points
        .map((p, i) =>
          Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]) < reach + 12 ? i : -1,
        )
        .filter((i) => i >= 0)
      const points = branch.points.slice(Math.max(0, keep[0] - 1), (keep.at(-1) ?? 0) + 2)
      return { ...branch, points, k: id === 'right-main' || id === 'left-main' ? 4 : 2.2 }
    })
    .filter(({ points }) => points.length > 1)
  return (p: Vec3) =>
    near.reduce((d, branch) => smin(d, branchLumen(p[0], p[1], p[2], branch), branch.k), 60)
}

/** Where an instrument or the camera is on its way down the airway. */
export interface PathPoint {
  at: Vec3
  /** Toward the lung. */
  along: Vec3
  /** Across the lumen toward the patient's left. */
  left: Vec3
  /** Across the lumen toward the front of the airway. */
  front: Vec3
  radius: number
}

export interface AirwayPath {
  length: number
  /** `s` in mm from the top of the drawn trachea. Beyond either end the path runs straight on. */
  at: (s: number) => PathPoint
  /** The length at which the path passes closest to a point. */
  nearest: (p: Vec3) => number
}

export type PathId = 'right-lower' | 'left-lower' | 'right-upper' | 'left-upper'
const routes: Record<PathId, BranchId[]> = {
  'right-lower': ['trachea', 'right-main', 'intermedius', 'right-lower'],
  'left-lower': ['trachea', 'left-main', 'left-lower'],
  'right-upper': ['trachea', 'right-main', 'right-upper', 'rb1'],
  'left-upper': ['trachea', 'left-main', 'left-upper', 'lb1'],
}

function buildPath(route: BranchId[]): AirwayPath {
  const raw: number[][] = []
  route.forEach((id, i) => {
    const { points } = branches[id]
    const last = i === route.length - 1
    // Branches overlap at each fork: keep the parent until just short of it.
    const own = points.filter((p, k) => {
      if (i === 0) return p[1] > 16
      if (k * 2 < (i === 1 ? 8 : 5)) return false
      return last || (points.length - 1 - k) * 2 > 2
    })
    raw.push(...own)
  })
  // Resample evenly, then round the corners at the forks.
  const even: number[][] = [raw[0]]
  for (let i = 0; i + 1 < raw.length; i += 1) {
    const [a, b] = [raw[i], raw[i + 1]]
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])))
    for (let k = 1; k <= n; k += 1) even.push(a.map((v, j) => mix(v, b[j], k / n)))
  }
  const smooth = even.map((_, i) => {
    const reach = Math.min(7, i, even.length - 1 - i)
    const sum = [0, 0, 0, 0]
    let total = 0
    for (let k = -reach; k <= reach; k += 1) {
      const w = Math.exp(-(k * k) / 18)
      total += w
      for (let j = 0; j < 4; j += 1) sum[j] += even[i + k][j] * w
    }
    return sum.map((v) => v / total)
  })
  const s = [0]
  for (let i = 1; i < smooth.length; i += 1)
    s.push(
      s[i - 1] +
        Math.hypot(
          smooth[i][0] - smooth[i - 1][0],
          smooth[i][1] - smooth[i - 1][1],
          smooth[i][2] - smooth[i - 1][2],
        ),
    )
  const length = s[s.length - 1]
  const point = (v: number): { p: number[]; along: Vec3 } => {
    const c = clamp(v, 0, length)
    let i = Math.min(Math.floor(c), s.length - 2)
    while (i > 0 && s[i] > c) i -= 1
    while (i < s.length - 2 && s[i + 1] < c) i += 1
    const t = (c - s[i]) / (s[i + 1] - s[i] || 1)
    const lo = smooth[Math.max(0, i - 1)]
    const hi = smooth[Math.min(smooth.length - 1, i + 2)]
    const along = unit([hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]])
    const p = smooth[i].map((q, j) => mix(q, smooth[i + 1][j], t))
    const beyond = v - c
    return { p: [...add([p[0], p[1], p[2]], along, beyond), p[3]], along }
  }
  return {
    length,
    at(v) {
      const { p, along } = point(v)
      // Down a branch the patient's left stays the larger part of `left`; the front stays z.
      const left = unit([-along[1], along[0], 0])
      return {
        at: [p[0], p[1], p[2]],
        along,
        left,
        front: cross(left, along).map((q) => -q) as Vec3,
        radius: p[3],
      }
    },
    nearest(q) {
      let best = 0
      let d = 1e9
      smooth.forEach((p, i) => {
        const e = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
        if (e < d) {
          d = e
          best = s[i]
        }
      })
      return best
    },
  }
}

const built = new Map<PathId, AirwayPath>()
export function pathTo(id: PathId): AirwayPath {
  let path = built.get(id)
  if (!path) {
    path = buildPath(routes[id])
    built.set(id, path)
  }
  return path
}
