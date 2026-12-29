import type { Vec3 } from '../airway/space'

/** Values on a regular grid, mm. Negative is inside. */
export interface Grid {
  origin: Vec3
  size: [number, number, number]
  step: number
  values: Float32Array
}

export function makeGrid(lo: Vec3, hi: Vec3, step: number, value: (p: Vec3) => number): Grid {
  const size = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1) as [number, number, number]
  const values = new Float32Array(size[0] * size[1] * size[2])
  let n = 0
  for (let k = 0; k < size[2]; k += 1)
    for (let j = 0; j < size[1]; j += 1)
      for (let i = 0; i < size[0]; i += 1, n += 1)
        values[n] = value([lo[0] + i * step, lo[1] + j * step, lo[2] + k * step])
  return { origin: lo, size, step, values }
}

/** Trilinear reading of a grid; far outside when the point is off it. */
export function readGrid(grid: Grid, x: number, y: number, z: number, values = grid.values) {
  const { origin, size, step } = grid
  const u = (x - origin[0]) / step
  const v = (y - origin[1]) / step
  const w = (z - origin[2]) / step
  const i = Math.floor(u)
  const j = Math.floor(v)
  const k = Math.floor(w)
  if (i < 0 || j < 0 || k < 0 || i >= size[0] - 1 || j >= size[1] - 1 || k >= size[2] - 1) return 9
  const a = u - i
  const b = v - j
  const c = w - k
  const n = i + size[0] * (j + size[1] * k)
  const dy = size[0]
  const dz = size[0] * size[1]
  const lo =
    (values[n] * (1 - a) + values[n + 1] * a) * (1 - b) +
    (values[n + dy] * (1 - a) + values[n + dy + 1] * a) * b
  const hi =
    (values[n + dz] * (1 - a) + values[n + dz + 1] * a) * (1 - b) +
    (values[n + dz + dy] * (1 - a) + values[n + dz + dy + 1] * a) * b
  return lo * (1 - c) + hi * c
}

export interface SurfaceMesh {
  positions: Float32Array
  normals: Float32Array
  index: Uint32Array
}

/** Naive surface nets: an even, closed, outward-wound mesh of the zero level. */
export function surfaceNets(grid: Grid, values = grid.values): SurfaceMesh {
  const { origin, size, step } = grid
  const [nx, ny, nz] = size
  const dy = nx
  const dz = nx * ny
  const cell = new Int32Array(nx * ny * nz).fill(-1)
  const positions: number[] = []
  const index: number[] = []
  const corner = [0, 1, dy, dy + 1, dz, dz + 1, dz + dy, dz + dy + 1]
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        const n = i + dy * j + dz * k
        let mask = 0
        for (let c = 0; c < 8; c += 1) if (values[n + corner[c]] < 0) mask |= 1 << c
        if (mask === 0 || mask === 255) continue
        let x = 0
        let y = 0
        let z = 0
        let count = 0
        for (let c = 0; c < 8; c += 1)
          for (let axis = 0; axis < 3; axis += 1) {
            const bit = 1 << axis
            if (c & bit) continue
            const e = c | bit
            if (((mask >> c) & 1) === ((mask >> e) & 1)) continue
            const a = values[n + corner[c]]
            const t = a / (a - values[n + corner[e]])
            x += (c & 1) + (axis === 0 ? t : 0)
            y += ((c >> 1) & 1) + (axis === 1 ? t : 0)
            z += (c >> 2) + (axis === 2 ? t : 0)
            count += 1
          }
        cell[n] = positions.length / 3
        positions.push(
          origin[0] + (i + x / count) * step,
          origin[1] + (j + y / count) * step,
          origin[2] + (k + z / count) * step,
        )
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (flip) index.push(a, c, b, a, d, c)
    else index.push(a, b, c, a, c, d)
  }
  for (let k = 1; k < nz - 1; k += 1)
    for (let j = 1; j < ny - 1; j += 1)
      for (let i = 1; i < nx - 1; i += 1) {
        const n = i + dy * j + dz * k
        const inside = values[n] < 0
        if (inside !== values[n + 1] < 0)
          quad(cell[n - dy - dz], cell[n - dz], cell[n], cell[n - dy], !inside)
        if (inside !== values[n + dy] < 0)
          quad(cell[n - 1 - dz], cell[n - 1], cell[n], cell[n - dz], !inside)
        if (inside !== values[n + dz] < 0)
          quad(cell[n - 1 - dy], cell[n - dy], cell[n], cell[n - 1], !inside)
      }
  const normals = new Float32Array(positions.length)
  const e = step * 0.75
  for (let v = 0; v < positions.length; v += 3) {
    const x = positions[v]
    const y = positions[v + 1]
    const z = positions[v + 2]
    const gx = readGrid(grid, x + e, y, z, values) - readGrid(grid, x - e, y, z, values)
    const gy = readGrid(grid, x, y + e, z, values) - readGrid(grid, x, y - e, z, values)
    const gz = readGrid(grid, x, y, z + e, values) - readGrid(grid, x, y, z - e, values)
    const m = Math.hypot(gx, gy, gz) || 1
    normals[v] = gx / m
    normals[v + 1] = gy / m
    normals[v + 2] = gz / m
  }
  return { positions: new Float32Array(positions), normals, index: new Uint32Array(index) }
}
