import type { Site } from '../airway/site'
import { sideOf } from '../airway/site'
import {
  add,
  clamp,
  cross,
  dot,
  lumen,
  lumenAround,
  mix,
  pathTo,
  smax,
  smin,
  smoothstep,
  type Vec3,
  WALL,
} from '../airway/space'
import { type Grid, makeGrid, readGrid, type SurfaceMesh, surfaceNets } from './grid'
import { fbm, noise3 } from './noise'

export type TumorKind = 'polyp' | 'sessile' | 'mixed' | 'extrinsic'

export interface TumorSpec {
  site: Site
  kind: TumorKind
  /** Half of its length along the airway, mm. */
  half: number
  /** Channel left past a sessile tumor, mm across. */
  channel?: number
  seed?: number
}

/** A round region of tissue, used for bites, burns and ice. */
export interface Ball {
  at: Vec3
  radius: number
}

/** What has been done to a tumor. Every state of an animation is worked out from the start. */
export interface TissueEdit {
  /** How much of it has grown: 0 nothing, 1 as planned, up to about 1.3. */
  grow: number
  /** The barrel of a rigid bronchoscope that has cored down to `depth` along its axis. */
  core?: { from: Vec3; along: Vec3; radius: number; depth: number }
  removed?: Ball[]
  coagulated?: Ball[]
  /** Heated enough to turn pale, without char. */
  blanched?: Ball[]
  frozen?: Ball[]
  /** Layer shaved off the face, mm. */
  shave?: number
}
export const untouched: TissueEdit = { grow: 1 }

/** Per vertex: fresh cut, coagulated, frozen, face of the section. */
export interface TumorMesh extends SurfaceMesh {
  look: Float32Array
}

const ballDistance = (balls: readonly Ball[], x: number, y: number, z: number) => {
  let d = 99
  for (const { at, radius } of balls)
    if (radius > 0.05) d = Math.min(d, Math.hypot(x - at[0], y - at[1], z - at[2]) - radius)
  return d
}

export class Tumor {
  readonly grid: Grid
  readonly center: Vec3
  readonly axis: Vec3
  readonly side: Vec3
  private work: Float32Array

  constructor(
    readonly spec: TumorSpec,
    step = 0.62,
  ) {
    const frame = pathTo(spec.site.path).at(spec.site.at)
    this.center = frame.at
    this.axis = frame.along
    this.side = sideOf(frame, spec.site.side)
    const other = cross(this.side, this.axis)
    const R = frame.radius
    const { kind, half, channel = 3, seed = 7 } = spec
    const outside = kind === 'extrinsic' || kind === 'mixed'
    const reach = R + (outside ? 24 : 4)
    const lo: Vec3 = [0, 0, 0]
    const hi: Vec3 = [0, 0, 0]
    for (let i = 0; i < 3; i += 1) {
      const along = Math.abs(this.axis[i]) * (half + 6)
      const inward = Math.abs(this.side[i]) * (R + 4) + Math.abs(other[i]) * (R + 5)
      const out = this.side[i] * reach
      lo[i] = this.center[i] - along - Math.max(inward, -out)
      hi[i] = this.center[i] + along + Math.max(inward, out)
    }
    const near = lumenAround(this.center, half + reach, spec.site.near)
    const value = (p: Vec3) => {
      const q = add(p, this.center, -1)
      const s = dot(q, this.axis)
      const a = dot(q, this.side)
      const b = dot(q, other)
      const d = near(p)
      // The fine surface only matters near the surface.
      const lobes = (rough: number) =>
        Math.abs(rough) > 5
          ? 0
          : 1.5 * fbm(p[0] / 5.2, p[1] / 5.2, p[2] / 5.2, 2, seed) +
            0.55 * fbm(p[0] / 1.9, p[1] / 1.9, p[2] / 1.9, 2, seed + 5)
      const blob = (ca: number, cs: number, cb: number, ra: number, rs: number, rb: number) => {
        const u = Math.hypot((a - ca) / ra, (s - cs) / rs, (b - cb) / rb)
        const g = Math.hypot((a - ca) / (ra * ra), (s - cs) / (rs * rs), (b - cb) / (rb * rb))
        return (u * (u - 1)) / Math.max(g, 1e-4)
      }
      let inner = 99
      if (kind === 'polyp') {
        const head = blob(R * 0.1, -half * 0.12, 0, R * 0.87, half * 0.9, R * 0.86)
        const second = blob(-R * 0.1, half * 0.42, R * 0.16, R * 0.56, half * 0.42, R * 0.52)
        const stalk = blob(R * 0.96, half * 0.05, 0, R * 0.62, half * 0.36, R * 0.42)
        inner = smin(smin(head, second, 2.5), stalk, 3)
      } else if (kind === 'sessile' || kind === 'mixed') {
        const open = smoothstep(half * 0.45, half, Math.abs(s))
        const rc = mix(channel / 2, R + 3, open)
        const off = -mix(R * 0.42, 0, open)
        const wander = 1.1 * noise3(s / 6, 3.1, seed)
        inner = smax(
          rc - Math.hypot(a - off - wander, b - 0.8 * noise3(s / 5, 9.7, seed)),
          Math.abs(s) - half,
          2,
        )
      }
      inner = d > 6 ? 6 : smax(inner + lobes(inner) * 0.9, d - 1.3, 1.2)
      if (!outside) return inner
      const mass = Math.min(
        blob(R + WALL + 8.5, -1, 0, 11.5, half * 0.95, 11),
        blob(R + WALL + 6, half * 0.45, 3, 9, half * 0.6, 9),
      )
      let shell = mass + lobes(mass) * 1.15
      if (kind === 'extrinsic') return smax(shell, WALL + 0.15 - d, 0.6)
      // A mixed tumor crosses the wall where the two parts meet.
      const bridge = blob(R + 1, 0, 0, 5.5, half * 0.6, 6)
      shell = smin(shell, bridge + lobes(bridge) * 0.6, 2)
      return smin(shell, inner, 1.5)
    }
    this.grid = makeGrid(lo, hi, step, value)
    this.work = new Float32Array(this.grid.values.length)
  }

  /** Natural surface of the tumor at a point; negative inside. */
  natural(p: Vec3) {
    return readGrid(this.grid, ...p)
  }

  /** First point of the tumor surface met on the way from `from` along `along`, or null. */
  meet(from: Vec3, along: Vec3, reach = 40): Vec3 | null {
    for (let t = 0; t < reach; t += 0.3) {
      const p = add(from, along, t)
      if (this.natural(p) < 0) return p
    }
    return null
  }

  /** Distance to what is left of the tumor straight ahead, mm. */
  ahead(from: Vec3, along: Vec3, edit: TissueEdit, reach = 30) {
    const shrink = (1 - edit.grow) * 9 + (edit.shave ?? 0)
    for (let t = 0; t < reach; t += 0.6) {
      const p = add(from, along, t)
      if (this.natural(p) + shrink > 0) continue
      if (edit.removed?.length && ballDistance(edit.removed, ...p) < 0) continue
      if (edit.core) {
        const q = add(p, edit.core.from, -1)
        const s = dot(q, edit.core.along)
        if (s < edit.core.depth && Math.hypot(...add(q, edit.core.along, -s)) < edit.core.radius)
          continue
      }
      return t
    }
    return reach
  }

  private look(p: Vec3, cap: boolean, edit: TissueEdit, out: number[], shrink: number) {
    const base = readGrid(this.grid, ...p) + shrink
    // On the cut face this is depth under the surface instead, for its darker margin.
    const fresh = cap ? clamp(-base / 6) : smoothstep(0.35, 1.1, -base)
    const burn = edit.coagulated?.length ? ballDistance(edit.coagulated, ...p) : 99
    const ice = edit.frozen?.length ? ballDistance(edit.frozen, ...p) : 99
    const pale = edit.blanched?.length ? ballDistance(edit.blanched, ...p) : 99
    const heat = Math.max(1 - smoothstep(-1.6, 1.2, burn), 0.5 * (1 - smoothstep(-1.4, 1, pale)))
    out.push(fresh, heat, 1 - smoothstep(-0.5, 0.35, ice), cap ? 1 : 0)
  }

  private finish(cut: boolean, edit: TissueEdit, shrink: number, values: Float32Array): TumorMesh {
    const mesh = surfaceNets(this.grid, values)
    const look: number[] = []
    const { positions, normals } = mesh
    for (let i = 0; i < positions.length; i += 3) {
      const cap = cut && positions[i + 2] > -0.55 * this.grid.step
      if (cap) {
        positions[i + 2] = 0.06
        normals[i] = 0
        normals[i + 1] = 0
        normals[i + 2] = 1
      }
      this.look([positions[i], positions[i + 1], positions[i + 2]], cap, edit, look, shrink)
    }
    return { ...mesh, look: new Float32Array(look) }
  }

  /** What is left after `edit`. `cut` keeps the back half, for the coronal section. */
  remaining(edit: TissueEdit, cut: boolean): TumorMesh {
    const { origin, size, step, values } = this.grid
    const shrink = (1 - edit.grow) * 9 + (edit.shave ?? 0)
    const { core, removed = [] } = edit
    let n = 0
    for (let k = 0; k < size[2]; k += 1) {
      const z = origin[2] + k * step
      for (let j = 0; j < size[1]; j += 1) {
        const y = origin[1] + j * step
        for (let i = 0; i < size[0]; i += 1, n += 1) {
          let v = values[n] + shrink
          if (v < 2) {
            const x = origin[0] + i * step
            if (core) {
              const q: Vec3 = [x - core.from[0], y - core.from[1], z - core.from[2]]
              const s = dot(q, core.along)
              const rho = Math.hypot(...add(q, core.along, -s))
              // What the barrel leaves is a base: thin shreds beside it come away with the core.
              v = Math.max(
                v + 0.9 * smoothstep(core.radius + 2, core.radius, rho),
                Math.min(core.radius - rho, core.depth - s),
              )
            }
            if (removed.length) {
              // Thin shreds at the edge of a bite come away with it.
              const d = ballDistance(removed, x, y, z)
              v = Math.max(v + 1.6 * smoothstep(3.2, 0, d), -d)
            }
            if (cut) v = Math.max(v, z)
          }
          this.work[n] = v
        }
      }
    }
    return this.finish(cut, edit, shrink, this.work)
  }

  /** The part of the tumor inside `region` (negative inside), as a loose piece. */
  piece(region: (p: Vec3) => number, cut: boolean, edit: TissueEdit = untouched): TumorMesh {
    const { origin, size, step, values } = this.grid
    const shrink = (1 - edit.grow) * 9
    let n = 0
    for (let k = 0; k < size[2]; k += 1)
      for (let j = 0; j < size[1]; j += 1)
        for (let i = 0; i < size[0]; i += 1, n += 1) {
          let v = values[n] + shrink
          if (v < 2) {
            const p: Vec3 = [origin[0] + i * step, origin[1] + j * step, origin[2] + k * step]
            v = Math.max(v, region(p))
            if (cut) v = Math.max(v, p[2])
          }
          this.work[n] = v
        }
    return this.finish(cut, edit, shrink, this.work)
  }

  /** Share of the lumen left open at its narrowest, 0 to 1. */
  openShare(edit: TissueEdit) {
    const path = pathTo(this.spec.site.path)
    const shrink = (1 - edit.grow) * 9 + (edit.shave ?? 0)
    let least = 1
    for (let s = -this.spec.half; s <= this.spec.half; s += 2) {
      const f = path.at(this.spec.site.at + s)
      let open = 0
      let all = 0
      for (let i = -9; i <= 9; i += 1)
        for (let j = -9; j <= 9; j += 1) {
          const p = add(add(f.at, f.left, (i / 9) * f.radius), f.front, (j / 9) * f.radius)
          if (lumen(p, this.spec.site.near) > 0) continue
          all += 1
          const core = edit.core
          let v = this.natural(p) + shrink
          if (core) {
            const q = add(p, core.from, -1)
            const l = dot(q, core.along)
            v = Math.max(
              v,
              Math.min(core.radius - Math.hypot(...add(q, core.along, -l)), core.depth - l),
            )
          }
          if (edit.removed?.length) v = Math.max(v, -ballDistance(edit.removed, ...p))
          if (v > 0) open += 1
        }
      least = Math.min(least, open / Math.max(all, 1))
    }
    return least
  }
}
