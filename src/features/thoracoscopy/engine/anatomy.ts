import {
  add,
  clamp,
  cross,
  distance,
  length,
  mix,
  scale,
  smoothstep,
  sub,
  unit,
  type Vec3,
} from './vec'
import { SIZES, Space } from './space'

export const ASSETS = '/medical-thoracoscopy/v1'

export type Part = 'wall' | 'mediastinum' | 'diaphragm' | 'lung'
export type Lobe = 'upper' | 'middle' | 'lower'
export type Zone =
  | 'posterior'
  | 'lateral'
  | 'anterior'
  | 'apex'
  | 'recess'
  | 'diaphragm'
  | 'mediastinum'
  | 'lung-upper'
  | 'lung-middle'
  | 'lung-lower'

export interface Port {
  space: number
  line: 'anterior axillary' | 'mid-axillary' | 'posterior axillary'
  /** On the parietal pleura. */
  p: Vec3
  inward: Vec3
  /** Forward along the interspace. */
  along: Vec3
  /** Height above the diaphragm, mm. */
  diaphragm: number
}

export interface SurfaceData {
  litres: number
  levels: [number, number][]
  ports: Port[]
  lines: Record<string, Vec3[]>
  radii: Record<string, number>
  ribs: Vec3[][]
  bundles: Vec3[][]
  charts: Record<'wall' | 'mediastinum' | 'diaphragm', { u: [number, number]; v: [number, number] }>
  cage: { y0: number; step: number; rows: [number, number, number][] }
  rib: { post: number[]; drop: number[]; rise: number[]; end: number[] }
  dome: { centre: Vec3; radii: Vec3 }
  zones: Zone[]
  parts: Part[]
  mediastinum: { z0: number; y0: number; step: number; names: string[]; rows: string[] }
  /** x, y, z, nx, ny, nz, u, v, zone, part, rib number */
  samples: number[][]
}

export interface FieldInfo {
  origin: Vec3
  size: Vec3
  spacing: number
  step: number
  lungCentre: Vec3
  map: [number, number]
}

export interface Sample {
  p: Vec3
  n: Vec3
  uv: [number, number]
  zone: Zone
  part: Part
  rib: number
}

export interface Hit {
  p: Vec3
  n: Vec3
  distance: number
  part: Part
}

/** How far open the lung lies in the chest: 0 fallen on its root, 1 filling the space. */
export type Open = number

export class Anatomy {
  readonly samples: Sample[]
  readonly reach: Float32Array
  /** The whole of the room around the lung. */
  readonly space: Space
  private readonly wallGrid: Int8Array
  private readonly lungGrid: Int8Array

  constructor(
    readonly data: SurfaceData,
    readonly info: FieldInfo,
    bytes: ArrayBuffer,
  ) {
    const count = info.size[0] * info.size[1] * info.size[2]
    this.wallGrid = new Int8Array(bytes, 0, count)
    this.lungGrid = new Int8Array(bytes, count, count)
    this.reach = new Float32Array(bytes.slice(count * 2, count * 2 + info.map[0] * info.map[1] * 4))
    this.samples = data.samples.map((s) => ({
      p: [s[0], s[1], s[2]],
      n: [s[3], s[4], s[5]],
      uv: [s[6], s[7]],
      zone: data.zones[s[8]],
      part: data.parts[s[9]],
      rib: s[10],
    }))
    this.space = this.spaces()[0]
  }

  /** Both distance grids side by side, as a graphics card takes them: 128 is the surface itself. */
  packed() {
    const both = new Uint8Array(this.wallGrid.length * 2)
    for (let i = 0; i < this.wallGrid.length; i += 1) {
      both[i * 2] = this.wallGrid[i] + 128
      both[i * 2 + 1] = this.lungGrid[i] + 128
    }
    return both
  }

  /** Room around the lung at each lung size, divided into `n` parts by `part`. */
  spaces(part: (p: Vec3) => number = () => 0, n = 1): Space[] {
    const { origin, spacing, size } = this.info
    const sums = Array.from({ length: n }, () => SIZES.map(() => new Float64Array(size[0])))
    // Every second row and slab is plenty for a volume.
    const cell = spacing ** 3 * 4
    for (let k = 0; k < size[2]; k += 2)
      for (let j = 0; j < size[1]; j += 2)
        for (let i = 0; i < size[0]; i += 1) {
          if (this.wallGrid[i + size[0] * (j + size[1] * k)] >= 0) continue
          const p: Vec3 = [origin[0] + i * spacing, origin[1] + j * spacing, origin[2] + k * spacing] // prettier-ignore
          const sum = sums[part(p)]
          const ratio = this.ratio(p)
          for (let o = 0; o < SIZES.length; o += 1) {
            // A lung that covers a point goes on covering it as it grows.
            if (this.field(this.lungGrid, this.toFallen(p, mix(1, ratio, SIZES[o]))) <= 0) break
            sum[o][i] += cell
          }
        }
    return sums.map((sizes) => {
      for (const planes of sizes)
        for (let i = planes.length - 2; i >= 0; i -= 1) planes[i] += planes[i + 1]
      return new Space(origin[0], spacing, sizes)
    })
  }

  private field(grid: Int8Array, p: Vec3) {
    const { origin, size, spacing, step } = this.info
    const x = clamp((p[0] - origin[0]) / spacing, 0, size[0] - 1.001)
    const y = clamp((p[1] - origin[1]) / spacing, 0, size[1] - 1.001)
    const z = clamp((p[2] - origin[2]) / spacing, 0, size[2] - 1.001)
    const i = Math.floor(x)
    const j = Math.floor(y)
    const k = Math.floor(z)
    const row = size[0]
    const slab = row * size[1]
    const at = i + row * j + slab * k
    const fx = x - i
    const fy = y - j
    const line = (o: number) => mix(grid[at + o], grid[at + o + 1], fx)
    return mix(mix(line(0), line(row), fy), mix(line(slab), line(slab + row), fy), z - k) * step
  }

  /** Distance to the walls of the space, mm: negative inside it. */
  wall(p: Vec3) {
    return this.field(this.wallGrid, p)
  }

  /** How much further than the fallen lung the full lung reaches in the direction of p. */
  ratio(p: Vec3) {
    const [lon, lat] = this.info.map
    const d = sub(p, this.info.lungCentre)
    const v = clamp(
      (Math.acos(clamp(d[1] / Math.max(length(d), 1e-6), -1, 1)) / Math.PI) * lat - 0.5,
      0,
      lat - 1.001,
    )
    const turn = Math.atan2(d[2], d[0]) / (2 * Math.PI)
    const u = (((turn % 1) + 1) % 1) * lon - 0.5 + lon
    const i = Math.floor(u)
    const j = Math.floor(v)
    const at = (a: number, b: number) => this.reach[b * lon + (a % lon)]
    return mix(
      mix(at(i, j), at(i + 1, j), u - i),
      mix(at(i, j + 1), at(i + 1, j + 1), u - i),
      v - j,
    )
  }

  /** Distance to the lung surface, mm: negative inside the lung. */
  lung(p: Vec3, open: Open) {
    const m = mix(1, this.ratio(p), open)
    return this.field(this.lungGrid, this.toFallen(p, m)) * m
  }

  private toFallen(p: Vec3, m: number): Vec3 {
    const c = this.info.lungCentre
    return add(c, sub(p, c), 1 / m)
  }

  /** Where a point of the fallen lung lies once the lung has opened. */
  opened(q: Vec3, open: Open): Vec3 {
    const c = this.info.lungCentre
    return add(c, sub(q, c), mix(1, this.ratio(q), open))
  }

  lobe(p: Vec3, open: Open): Lobe {
    const k = this.ratio(p)
    const c = this.info.lungCentre
    const q = add(c, sub(p, c), k / mix(1, k, open))
    const n = unit([0.05, 0.66, 0.75])
    const oblique =
      (q[0] + 60) * n[0] + (q[1] + 14) * n[1] + (q[2] + 6) * n[2] + 5 * Math.sin((q[0] + 60) / 38)
    if (oblique < 0) return 'lower'
    return q[1] + 12 - 0.07 * (q[0] + 60) - 3 * Math.sin(q[2] / 24) > 0 ? 'upper' : 'middle'
  }

  private gradient(f: (p: Vec3) => number, p: Vec3): Vec3 {
    const e = 1.6
    return unit([
      f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]),
      f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]),
      f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e]),
    ])
  }

  /** Surface normal of the walls, pointing into the space. */
  inward(p: Vec3): Vec3 {
    return scale(
      this.gradient((q) => this.wall(q), p),
      -1,
    )
  }

  /** The nearest point of the walls. */
  onWall(p: Vec3): Vec3 {
    let q = p
    for (let i = 0; i < 4; i += 1) q = add(q, this.inward(q), this.wall(q))
    return q
  }

  /** The nearest point of the fallen lung. */
  onLung(p: Vec3): Vec3 {
    let q = p
    // The stored distance stops at about 32 mm, so come within that first.
    const home = unit(sub(this.info.lungCentre, p))
    for (let i = 0; i < 12 && this.lung(q, 0) > 24; i += 1) q = add(q, home, 8)
    for (let i = 0; i < 5; i += 1)
      q = add(
        q,
        this.gradient((at) => this.lung(at, 0), q),
        -this.lung(q, 0),
      )
    return q
  }

  partAt(p: Vec3): Exclude<Part, 'lung'> {
    const dome = this.dome(p)
    const shell = this.shell(p)
    if (dome < -shell && dome < 7) return 'diaphragm'
    return -shell < 7 ? 'wall' : dome < 5 ? 'diaphragm' : 'mediastinum'
  }

  /** Height above the diaphragm, mm. */
  dome(p: Vec3) {
    const { centre, radii } = this.data.dome
    const q = [0, 1, 2].map((a) => (p[a] - centre[a]) / radii[a]) as Vec3
    const k0 = length(q)
    const k1 = length([q[0] / radii[0], q[1] / radii[1], q[2] / radii[2]])
    return (k0 * (k0 - 1)) / Math.max(k1, 1e-6)
  }

  private cage(y: number) {
    const { y0, step, rows } = this.data.cage
    const s = clamp((y - y0) / step, 0, rows.length - 1.001)
    const i = Math.floor(s)
    return [0, 1, 2].map((a) => mix(rows[i][a], rows[i + 1][a], s - i))
  }

  /** Distance to the rib cage, mm: negative inside it. */
  shell(p: Vec3) {
    const [a, zc, b] = this.cage(p[1])
    const r = (Math.abs(p[0] / a) ** 2.3 + Math.abs((p[2] - zc) / b) ** 2.3) ** (1 / 2.3)
    return Math.max((r - 1) * Math.min(a, b) * 0.96, p[1] - 122.5)
  }

  /** Position round the chest wall: 0 at the spine, 0.5 mid-axillary, 1 at the sternum. */
  wallT(p: Vec3) {
    const [a, zc, b] = this.cage(p[1])
    return Math.atan2((p[2] - zc) / b, -p[0] / a) / Math.PI + 0.5
  }

  ribHeight(rib: number, t: number) {
    const { post, drop, rise } = this.data.rib
    const i = clamp(rib, 1, 12) - 1
    return post[i] - drop[i] * smoothstep(0.06, 0.74, t) + rise[i] * smoothstep(0.74, 0.97, t)
  }

  /** 5 on the centre of rib 5, 5.5 half-way to rib 6. */
  ribNumber(p: Vec3) {
    const t = this.wallT(p)
    if (p[1] >= this.ribHeight(1, t)) return Math.max(0, 1 - (p[1] - this.ribHeight(1, t)) / 20)
    for (let i = 1; i < 12; i += 1) {
      const top = this.ribHeight(i, t)
      const low = this.ribHeight(i + 1, t)
      if (p[1] >= low) return i + (top - p[1]) / Math.max(top - low, 1)
    }
    return 12
  }

  /** Is there rib behind this point of the chest wall? */
  overRib(p: Vec3) {
    const s = this.ribNumber(p)
    const near = clamp(Math.round(s), 1, 12)
    return Math.abs(s - near) < 0.31 && this.wallT(p) < this.data.rib.end[near - 1]
  }

  /** Image coordinates of a point on one of the walls. */
  uv(part: Exclude<Part, 'lung'>, p: Vec3): [number, number] {
    const { u, v } = this.data.charts[part]
    const [a, b] =
      part === 'wall' ? [this.wallT(p), p[1]] : part === 'diaphragm' ? [p[0], p[2]] : [p[2], p[1]]
    return [(a - u[0]) / (u[1] - u[0]), (b - v[0]) / (v[1] - v[0])]
  }

  zoneAt(part: Part, p: Vec3, open: Open): Zone {
    if (part === 'lung') return `lung-${this.lobe(p, open)}`
    if (part === 'diaphragm') return 'diaphragm'
    if (part === 'mediastinum') return p[1] > 82 ? 'apex' : 'mediastinum'
    if (this.dome(p) < 26) return 'recess'
    if (p[1] > 76) return 'apex'
    const t = this.wallT(p)
    return t < 0.37 ? 'posterior' : t < 0.66 ? 'lateral' : 'anterior'
  }

  /** First surface along a ray. */
  cast(from: Vec3, direction: Vec3, open: Open, far = 260): Hit | null {
    let s = 0
    for (let i = 0; i < 110 && s < far; i += 1) {
      const p = add(from, direction, s)
      const w = -this.wall(p)
      const l = this.lung(p, open)
      const d = Math.min(w, l)
      if (d < 0.25) {
        const lung = l < w
        return {
          p,
          n: lung ? this.gradient((q) => this.lung(q, open), p) : this.inward(p),
          distance: s,
          part: lung ? 'lung' : this.partAt(p),
        }
      }
      s += Math.max(d * 0.86, 0.35)
    }
    return null
  }

  /** Can the light reach `to` from `from` without the lung in the way? */
  clear(from: Vec3, to: Vec3, open: Open) {
    const far = distance(from, to)
    const u = unit(sub(to, from))
    let s = 2
    for (let i = 0; i < 40 && s < far - 3; i += 1) {
      const p = add(from, u, s)
      const d = Math.min(this.lung(p, open), -this.wall(p))
      if (d < 0.1) return false
      s += Math.max(d * 0.95, 1)
    }
    return true
  }

  port(space: number, line: Port['line']) {
    return this.data.ports.find((p) => p.space === space && p.line === line) ?? this.data.ports[4]
  }

  /** Two directions along the surface at right angles to n. */
  tangents(n: Vec3): [Vec3, Vec3] {
    const a = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], n))
    return [a, cross(n, a)]
  }
}

async function inflate(response: Response) {
  const stream = response.body!.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

let pending: Promise<Anatomy> | null = null

/** The chest is fetched once and shared by every view on the page. */
export function loadAnatomy(): Promise<Anatomy> {
  pending ??= (async () => {
    const get = async (file: string) => {
      const response = await fetch(`${ASSETS}/${file}`)
      if (!response.ok) throw new Error(`${file}: ${response.status}`)
      return response
    }
    const [surface, info, fields] = await Promise.all([
      get('surface.json').then((r) => r.json() as Promise<SurfaceData>),
      get('fields.json').then((r) => r.json() as Promise<FieldInfo>),
      get('fields.bin').then(inflate),
    ])
    return new Anatomy(surface, info, fields)
  })().catch((error: unknown) => {
    pending = null
    throw error
  })
  return pending
}
