import { add, clamp, dot, smoothstep, type Vec3 } from '../airway/space'
import { readGrid, type SurfaceMesh, surfaceNets } from '../tissue/grid'
import type { Ball, Tumor, TumorMesh } from '../tissue/tumor'

export interface Core {
  from: Vec3
  along: Vec3
  radius: number
  depth: number
}

/** A tumor that keeps every bite, burn and pass of the barrel. */
export class Carved {
  private values: Float32Array
  private burnt: Float32Array
  private work: Float32Array
  /** Counts changes, so that a view knows when to draw again. */
  version = 0
  private readonly start: number
  private readonly within: number[] = []

  constructor(
    readonly tumor: Tumor,
    lumen: (p: Vec3) => number,
  ) {
    const { values, origin, size, step } = tumor.grid
    values.forEach((v, n) => {
      if (v >= 0) return
      const i = n % size[0]
      const j = Math.floor(n / size[0]) % size[1]
      const k = Math.floor(n / (size[0] * size[1]))
      if (lumen([origin[0] + i * step, origin[1] + j * step, origin[2] + k * step]) < 0)
        this.within.push(n)
    })
    this.values = values.slice()
    this.burnt = new Float32Array(values.length)
    this.work = new Float32Array(values.length)
    this.start = this.cells()
  }

  private cells() {
    let n = 0
    for (const v of this.values) if (v < 0) n += 1
    return n
  }

  /** Surface of what is left; negative inside. */
  natural(p: Vec3) {
    return readGrid(this.tumor.grid, ...p, this.values)
  }

  /** How well a place has been coagulated, 0 to 1. */
  burntAt(p: Vec3) {
    const { grid } = this.tumor
    const known = readGrid(grid, ...p, this.burnt)
    return known > 2 ? 0 : clamp(known)
  }

  /** Share of the tumor inside the lumen that has been taken out. */
  cleared() {
    return this.within.filter((n) => this.values[n] >= 0).length / this.within.length
  }

  /** Share of the first tumor that is left. */
  left() {
    return this.cells() / this.start
  }

  /** Visits every point of the grid, with its place, that lies in reach of a ball. */
  private near({ at, radius }: Ball, visit: (n: number, distance: number) => void) {
    const { origin, size, step } = this.tumor.grid
    const lo = at.map((v, i) => Math.max(0, Math.floor((v - radius - origin[i]) / step)))
    const hi = at.map((v, i) => Math.min(size[i] - 1, Math.ceil((v + radius - origin[i]) / step)))
    for (let k = lo[2]; k <= hi[2]; k += 1)
      for (let j = lo[1]; j <= hi[1]; j += 1)
        for (let i = lo[0]; i <= hi[0]; i += 1)
          visit(
            i + size[0] * (j + size[1] * k),
            Math.hypot(
              origin[0] + i * step - at[0],
              origin[1] + j * step - at[1],
              origin[2] + k * step - at[2],
            ),
          )
  }

  /** Works out every value again; returns the volume that has gone, mm³. */
  private carve(rule: (value: number, p: Vec3) => number) {
    const { origin, size, step } = this.tumor.grid
    let taken = 0
    let n = 0
    for (let k = 0; k < size[2]; k += 1)
      for (let j = 0; j < size[1]; j += 1)
        for (let i = 0; i < size[0]; i += 1, n += 1) {
          const v = this.values[n]
          if (v > 2) continue
          const after = Math.max(
            v,
            rule(v, [origin[0] + i * step, origin[1] + j * step, origin[2] + k * step]),
          )
          if (v < 0 && after >= 0) taken += step ** 3
          this.values[n] = after
        }
    if (taken > 0) this.version += 1
    return taken
  }

  /** Takes a ball of tissue out and says how much came, mm³. */
  bite(ball: Ball) {
    let taken = 0
    const cell = this.tumor.grid.step ** 3
    this.near({ at: ball.at, radius: ball.radius + 3.2 }, (n, distance) => {
      const before = this.values[n]
      const gap = distance - ball.radius
      // Thin shreds at the edge of a bite come away with it.
      const after = Math.max(before + 0.5 * smoothstep(3.2, 0, gap), -gap)
      if (before < 0 && after >= 0) taken += cell
      this.values[n] = after
    })
    if (taken > 0) this.version += 1
    return taken
  }

  /** Cuts out what the barrel has passed, and says how much came, mm³. */
  core({ from, along, radius, depth }: Core) {
    return this.carve((v, p) => {
      const q = add(p, from, -1)
      const s = dot(q, along)
      return s > depth ? v : Math.min(radius - Math.hypot(...add(q, along, -s)), depth - s)
    })
  }

  /** An open stent flattens what is left to a layer on the wall. */
  press(lumen: (p: Vec3) => number, layer: number) {
    return this.carve((_, p) => -(lumen(p) + layer))
  }

  coagulate(at: Vec3, radius: number, dose: number) {
    this.near({ at, radius }, (n, distance) => {
      this.burnt[n] = Math.min(
        1.1,
        this.burnt[n] + dose * smoothstep(radius, radius * 0.4, distance),
      )
    })
    this.version += 1
  }

  private dress(mesh: SurfaceMesh, cut: boolean, before: Float32Array, ice?: Ball): TumorMesh {
    const { grid } = this.tumor
    const { positions, normals } = mesh
    const look = new Float32Array((positions.length / 3) * 4)
    for (let i = 0, v = 0; i < positions.length; i += 3, v += 4) {
      const cap = cut && positions[i + 2] > -0.55 * grid.step
      if (cap) {
        positions[i + 2] = 0.06
        normals[i] = 0
        normals[i + 1] = 0
        normals[i + 2] = 1
      }
      const p: Vec3 = [positions[i], positions[i + 1], positions[i + 2]]
      const base = readGrid(grid, ...p, before)
      look[v] = cap ? clamp(-base / 6) : smoothstep(0.35, 1.1, -base)
      look[v + 1] = this.burntAt(p)
      look[v + 2] = ice
        ? 1 - smoothstep(-0.5, 0.35, Math.hypot(...add(p, ice.at, -1)) - ice.radius)
        : 0
      look[v + 3] = cap ? 1 : 0
    }
    return { ...mesh, look }
  }

  /** What is left, ready to draw. `ice` is the part now frozen to a probe. */
  mesh(cut: boolean, ice?: Ball): TumorMesh {
    const { grid } = this.tumor
    const { origin, size, step } = grid
    if (cut) {
      const layer = size[0] * size[1]
      for (let n = 0; n < this.values.length; n += 1)
        this.work[n] = Math.max(this.values[n], origin[2] + Math.floor(n / layer) * step)
    }
    return this.dress(surfaceNets(grid, cut ? this.work : this.values), cut, grid.values, ice)
  }

  /** The piece a ball would take, as a loose body. Read it before the bite. */
  piece(ball: Ball, cut: boolean): TumorMesh {
    const { grid } = this.tumor
    const { origin, size, step } = grid
    const layer = size[0] * size[1]
    this.work.fill(9)
    this.near({ at: ball.at, radius: ball.radius + 2 }, (n, distance) => {
      const z = origin[2] + Math.floor(n / layer) * step
      this.work[n] = Math.max(this.values[n], distance - ball.radius, cut ? z : -9)
    })
    const mesh = surfaceNets(grid, this.work)
    // Its torn side is fresh; the side that faced the lumen is not.
    return this.dress(mesh, false, this.values)
  }
}
