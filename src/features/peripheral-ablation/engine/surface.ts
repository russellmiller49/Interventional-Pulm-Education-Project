import { HIGH, LOW } from './block'
import { COUNT, SIZE, STEP } from './solver'

// Bound once: these run millions of times for each zone.
const { floor, hypot, max, min } = Math

const [NX, NY, NZ] = SIZE

export interface Surface {
  position: Float32Array
  normal: Float32Array
  index: Uint32Array
}

/**
 * Smooth surface where a byte field crosses `level` (surface nets: one vertex per crossed cell, at
 * the mean of its edge crossings). Normals follow the gradient of the field.
 */
export function surfaceOf(field: Uint8Array, level: number): Surface {
  const position: number[] = []
  const normal: number[] = []
  const index: number[] = []
  const vertex = new Int32Array(COUNT).fill(-1)
  const corner = [0, 1, NX, NX + 1, NX * NY, NX * NY + 1, NX * NY + NX, NX * NY + NX + 1]
  const edges = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7]
  const v = new Float32Array(8)
  for (let k = 0; k < NZ - 1; k += 1)
    for (let j = 0; j < NY - 1; j += 1)
      for (let i = 0; i < NX - 1; i += 1) {
        const n = (k * NY + j) * NX + i
        let inside = 0
        for (let c = 0; c < 8; c += 1) {
          v[c] = field[n + corner[c]] - level
          if (v[c] >= 0) inside += 1
        }
        if (inside === 0 || inside === 8) continue
        let x = 0
        let y = 0
        let z = 0
        let count = 0
        for (let e = 0; e < 24; e += 2) {
          const a = edges[e]
          const b = edges[e + 1]
          if (v[a] >= 0 === v[b] >= 0) continue
          const t = v[a] / (v[a] - v[b])
          x += (a & 1) + ((b & 1) - (a & 1)) * t
          y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
          z += (a >> 2) + ((b >> 2) - (a >> 2)) * t
          count += 1
        }
        x /= count
        y /= count
        z /= count
        vertex[n] = position.length / 3
        position.push(LOW[0] + (i + x) * STEP, LOW[1] + (j + y) * STEP, LOW[2] + (k + z) * STEP)
        // Outward: down the field.
        const mix = (a: number, b: number, t: number) => a + (b - a) * t
        let gx = mix(mix(v[0] - v[1], v[2] - v[3], y), mix(v[4] - v[5], v[6] - v[7], y), z)
        let gy = mix(mix(v[0] - v[2], v[1] - v[3], x), mix(v[4] - v[6], v[5] - v[7], x), z)
        let gz = mix(mix(v[0] - v[4], v[1] - v[5], x), mix(v[2] - v[6], v[3] - v[7], x), y)
        const length = hypot(gx, gy, gz) || 1
        gx /= length
        gy /= length
        gz /= length
        normal.push(gx, gy, gz)
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) index.push(a, c, b, a, d, c)
    else index.push(a, b, c, a, c, d)
  }
  const DY = NX
  const DZ = NX * NY
  for (let k = 1; k < NZ - 1; k += 1)
    for (let j = 1; j < NY - 1; j += 1)
      for (let i = 1; i < NX - 1; i += 1) {
        const n = (k * NY + j) * NX + i
        const own = field[n] >= level
        if (own !== field[n + 1] >= level)
          quad(vertex[n - DY - DZ], vertex[n - DZ], vertex[n], vertex[n - DY], !own)
        if (own !== field[n + DY] >= level)
          quad(vertex[n - 1 - DZ], vertex[n - 1], vertex[n], vertex[n - DZ], !own)
        if (own !== field[n + DZ] >= level)
          quad(vertex[n - 1 - DY], vertex[n - DY], vertex[n], vertex[n - 1], !own)
      }
  return {
    position: Float32Array.from(position),
    normal: Float32Array.from(normal),
    index: Uint32Array.from(index),
  }
}

/** Trilinear value of a byte field on the calculation grid. */
export function sampleField(field: Uint8Array, x: number, y: number, z: number) {
  const fx = min(NX - 1.001, max(0, (x - LOW[0]) / STEP))
  const fy = min(NY - 1.001, max(0, (y - LOW[1]) / STEP))
  const fz = min(NZ - 1.001, max(0, (z - LOW[2]) / STEP))
  const i = floor(fx)
  const j = floor(fy)
  const k = floor(fz)
  const n = (k * NY + j) * NX + i
  const u = fx - i
  const v = fy - j
  const w = fz - k
  const row = (m: number) => field[m] + (field[m + 1] - field[m]) * u
  const sheet = (m: number) => row(m) + (row(m + NX) - row(m)) * v
  return sheet(n) + (sheet(n + NX * NY) - sheet(n)) * w
}

/** Volume (mL) and extent (mm) of the region at or above `level`, below the pleura. */
export function measure(field: Uint8Array, level: number) {
  let cells = 0
  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  for (let n = 0; n < COUNT; n += 1) {
    if (field[n] < level) continue
    cells += 1
    const at = [n % NX, floor(n / NX) % NY, floor(n / (NX * NY))]
    for (let a = 0; a < 3; a += 1) {
      low[a] = min(low[a], at[a])
      high[a] = max(high[a], at[a])
    }
  }
  return {
    volume: (cells * STEP ** 3) / 1000,
    extent: cells ? low.map((v, a) => (high[a] - v) * STEP) : [0, 0, 0],
  }
}

export const inBlock = (x: number, y: number, z: number) =>
  x > LOW[0] && x < HIGH[0] && y > LOW[1] && y < HIGH[1] && z > LOW[2] && z < HIGH[2]
