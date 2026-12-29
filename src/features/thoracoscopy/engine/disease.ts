import type { Anatomy, Part, Port, Sample, Zone } from './anatomy'
import { add, clamp, cross, distance, dot, random, scale, sub, unit, type Vec3 } from './vec'

/** What disease does to the look of the pleura, each 0 to 1. */
export interface Look {
  redness: number
  /** Flat white asbestos plaque on the ribs and diaphragm. */
  plaque: number
  /** Diffuse rind of thickened pleura. */
  rind: number
  /** Yellow-white fibrin. */
  fibrin: number
  /** Rind over the lung. */
  peel: number
  /** Carbon in the lung. */
  carbon: number
}

export const HEALTHY: Look = { redness: 0, plaque: 0, rind: 0, fibrin: 0, peel: 0, carbon: 0.5 }

export type LesionKind = 'tumour' | 'granuloma'

export interface LesionSpec {
  kind: LesionKind
  count: number
  /** Radius range, mm. */
  size: [number, number]
  /** How many clusters they fall into: fewer means more bunched. */
  clusters: number
  /** Spread of a cluster, mm. */
  spread: number
  /** Relative chance of each region. */
  zones: Partial<Record<Zone, number>>
  /** How far they stand up from the pleura, as a share of the radius. */
  height?: number
}

export interface Lesion {
  p: Vec3
  n: Vec3
  r: number
  height: number
  kind: LesionKind
  part: Part
  zone: Zone
  tint: number
  turn: number
}

/** Cancer deposits and granulomas seeded on the parietal pleura. The same seed gives the same chest. */
export function seedLesions(anatomy: Anatomy, specs: LesionSpec[], seed: number): Lesion[] {
  const rng = random(seed)
  const out: Lesion[] = []
  for (const spec of specs) {
    const pool = anatomy.samples.filter((s) => (spec.zones[s.zone] ?? 0) > 0)
    if (!pool.length) continue
    const share = new Map<Zone, number>()
    for (const s of pool) share.set(s.zone, (share.get(s.zone) ?? 0) + 1)
    const pick = (): Sample => {
      for (;;) {
        const s = pool[Math.floor(rng() * pool.length)]
        if (rng() < (spec.zones[s.zone] ?? 0)) return s
      }
    }
    const homes = Array.from({ length: spec.clusters }, pick)
    for (let i = 0; i < spec.count; i += 1) {
      const home = homes[Math.floor(rng() ** 1.4 * homes.length)]
      const [t, b] = anatomy.tangents(home.n)
      const r0 = spec.spread * Math.sqrt(-2 * Math.log(1 - rng() * 0.96)) * 0.6
      const a = rng() * Math.PI * 2
      const guess = add(add(home.p, t, Math.cos(a) * r0), b, Math.sin(a) * r0)
      const p = anatomy.onWall(add(guess, home.n, 1))
      const r = spec.size[0] + (spec.size[1] - spec.size[0]) * rng() ** 2.6
      if (out.some((o) => distance(o.p, p) < (o.r + r) * 0.62)) continue
      const part = anatomy.partAt(p)
      out.push({
        p,
        n: anatomy.inward(p),
        r,
        height: r * (spec.height ?? 0.62) * (0.8 + rng() * 0.45),
        kind: spec.kind,
        part,
        zone: anatomy.zoneAt(part, p, 0),
        tint: rng(),
        turn: rng() * Math.PI * 2,
      })
    }
  }
  return out
}

export interface AdhesionSpec {
  /** Where on the chest wall it hangs: a scanned site, or anywhere in a region. */
  at: { space: number; line: Port['line'] } | Zone
  /** 0 filmy … 1 thick cords. */
  weight: number
  /** Width where it meets the chest wall, mm. */
  width: number
  seed: number
}

/** One cord. It splits into roots where it meets each surface. */
export interface Cord {
  /** On the wall. */
  a: Vec3
  /** On the lung, in the fallen lung's frame. */
  b: Vec3
  wallRoots: Vec3[]
  lungRoots: Vec3[]
  /** Radius, mm. */
  r: number
  seed: number
}

/** A see-through sheet, given by the lines along which it meets the wall and the fallen lung. */
export interface Veil {
  wall: Vec3[]
  lung: Vec3[]
  seed: number
}

export interface Adhesion {
  cords: Cord[]
  veils: Veil[]
}

/** No adhesion hangs this close to the port: that is what the scan was for. */
const PORT_CLEAR = 36

/** Adhesions between the lung and the chest wall. */
export function seedAdhesions(anatomy: Anatomy, specs: AdhesionSpec[], port: Vec3): Adhesion[] {
  return specs.map((spec) => {
    const rng = random(spec.seed)
    const { at } = spec
    let home: Vec3
    if (typeof at === 'string') {
      const pool = anatomy.samples.filter((s) => s.zone === at)
      home = pool[Math.floor(rng() * pool.length)].p
    } else home = anatomy.onWall(anatomy.port(at.space, at.line).p)
    const gap = distance(home, port)
    if (gap < PORT_CLEAR)
      home = anatomy.onWall(add(home, unit(sub(home, port)), PORT_CLEAR - gap + spec.width / 2))
    const [t1, t2] = anatomy.tangents(anatomy.inward(home))
    const turn = (rng() - 0.5) * 1.2
    // The line of attachment runs mostly head to foot.
    const run = add(scale(t1, Math.sin(turn)), t2, Math.cos(turn))
    const side = add(scale(t1, Math.cos(turn)), t2, -Math.sin(turn))
    const foot = anatomy.onLung(home)
    const wall = (u: number, v: number) => anatomy.onWall(add(add(home, run, u), side, v))
    const lung = (u: number, v: number) => anatomy.onLung(add(add(foot, run, u), side, v))
    const half = spec.width / 2
    const roots = (on: typeof wall, u: number, v: number, spread: number) =>
      Array.from({ length: 3 }, (_, i) => {
        const angle = (i / 3) * Math.PI * 2 + rng() * 1.4
        const d = spread * (0.5 + rng() * 0.7)
        return on(u + Math.cos(angle) * d, v + Math.sin(angle) * d * 0.6)
      })
    const count = Math.round(4 + spec.weight * 5)
    const cords = Array.from({ length: count }, (_, i): Cord => {
      const u = ((i + 0.2 + rng() * 0.6) / count - 0.5) * 2 * half
      const v = (rng() - 0.5) * 9
      const narrow = 0.62 + rng() * 0.2
      const w = v + (rng() - 0.5) * 6
      // A few stout cords among fine ones.
      const r = 0.16 + (0.2 + spec.weight * 0.95) * rng() ** 2.2
      return {
        a: wall(u, v),
        b: lung(u * narrow, w),
        wallRoots: roots(wall, u, v, 2.5 + r * 3),
        lungRoots: roots(lung, u * narrow, w, 2 + r * 2.5),
        r,
        seed: Math.floor(rng() * 1e6),
      }
    })
    const veils = [-1, 1].map((edge): Veil => {
      const from = edge < 0 ? -half : -half * 0.15
      const v = edge * 2.5
      const line = (on: typeof wall, k: number) =>
        Array.from({ length: 7 }, (_, i) =>
          on((from + (i / 6) * half * 1.15) * k, v + Math.sin(i * 1.3 + spec.seed) * 1.6),
        )
      return { wall: line(wall, 1), lung: line(lung, 0.7), seed: Math.floor(rng() * 1e6) }
    })
    return { cords, veils }
  })
}

/** Distance to the first cord or veil that a ray meets before `far`. */
export function castAdhesions(
  anatomy: Anatomy,
  adhesions: Adhesion[],
  open: number,
  from: Vec3,
  along: Vec3,
  far: number,
): number | null {
  let best = far
  for (const { cords, veils } of adhesions) {
    for (const cord of cords) {
      const b = anatomy.opened(cord.b, open)
      for (let i = 1; i < 24; i += 1) {
        const p = add(cord.a, sub(b, cord.a), i / 24)
        const d = dot(sub(p, from), along)
        // Easier to name than to hit: a cord is thin.
        if (d > 6 && d < best && distance(add(from, along, d), p) < cord.r + 1.6) best = d
      }
    }
    for (const veil of veils) {
      const lung = veil.lung.map((q) => anatomy.opened(q, open))
      for (let i = 0; i + 1 < lung.length; i += 1) {
        const [p, q, r, s] = [veil.wall[i], veil.wall[i + 1], lung[i + 1], lung[i]]
        for (const d of [meets(from, along, p, q, r), meets(from, along, p, r, s)])
          if (d !== null && d > 6 && d < best) best = d
      }
    }
  }
  return best < far ? best : null
}

/** Distance along a ray to a triangle. */
function meets(from: Vec3, along: Vec3, a: Vec3, b: Vec3, c: Vec3): number | null {
  const e1 = sub(b, a)
  const e2 = sub(c, a)
  const h = cross(along, e2)
  const det = dot(e1, h)
  if (Math.abs(det) < 1e-7) return null
  const s = sub(from, a)
  const u = dot(s, h) / det
  const q = cross(s, e1)
  const v = dot(along, q) / det
  return u < 0 || v < 0 || u + v > 1 ? null : dot(e2, q) / det
}

/** The lesion under a point of the pleura, if there is one. */
export function lesionAt(lesions: Lesion[], p: Vec3, slack = 1.5) {
  let best: Lesion | null = null
  let gap = Infinity
  for (const lesion of lesions) {
    const d = distance(lesion.p, p) - lesion.r
    if (d < slack && d < gap) {
      best = lesion
      gap = d
    }
  }
  return best
}

/** First lesion met by a ray before `far`. */
export function castLesions(lesions: Lesion[], from: Vec3, direction: Vec3, far: number) {
  let best: { lesion: Lesion; distance: number } | null = null
  for (const lesion of lesions) {
    const v = sub(lesion.p, from)
    const s = v[0] * direction[0] + v[1] * direction[1] + v[2] * direction[2]
    if (s < 0 || s > far + lesion.r || (best && s > best.distance)) continue
    if (
      distance(add(from, direction, s), add(lesion.p, scale(lesion.n, lesion.height * 0.4))) <
      lesion.r * 0.95
    )
      best = { lesion, distance: Math.max(0, s - lesion.height * 0.7) }
  }
  return best
}

const fract = (x: number) => x - Math.floor(x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** `hash31` of the tissue shader. */
function hash(x: number, y: number, z: number) {
  const a = fract(x * 0.1031)
  const b = fract(y * 0.103)
  const c = fract(z * 0.0973)
  const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33)
  return fract((a + d + (b + d)) * (c + d))
}

/** `vnoise` of the tissue shader. */
function noise(x: number, y: number, z: number) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const [u, v, w] = [x - i, y - j, z - k].map((f) => f * f * (3 - 2 * f))
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const row = (dy: number, dz: number) =>
    mix(hash(i, j + dy, k + dz), hash(i + 1, j + dy, k + dz), u)
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w)
}

/** Is there plaque here? The same islands that `plaqueField` paints in the tissue shader. */
export function onPlaque([x, y, z]: Vec3, amount: number) {
  if (amount <= 0) return false
  const low = clamp(0.45 + (-y - 10) / 160 - z / 260, 0, 1)
  const share = 0.16 + 0.5 * amount * smooth(0.15, 0.7, low)
  const warp = (shift: number) =>
    (noise(x / 11 + shift, y / 11 + shift, z / 11 + shift) - 0.5) * 0.15
  const q = [x / 34 + warp(0), y / 21 + warp(7), z / 34 + warp(13)]
  const [cx, cy, cz] = q.map(Math.floor)
  for (let i = cx - 1; i <= cx + 1; i += 1)
    for (let j = cy - 1; j <= cy + 1; j += 1)
      for (let k = cz - 1; k <= cz + 1; k += 1) {
        const at = (shift: number) => hash(i + shift, j + shift, k + shift)
        if (at(3.7) > share) continue
        const gap = Math.hypot(
          q[0] - i - 0.25 - 0.5 * at(11.1),
          q[1] - j - 0.25 - 0.5 * at(23.3),
          q[2] - k - 0.25 - 0.5 * at(41.9),
        )
        if (0.34 + 0.24 * at(57) - gap > 0.015) return true
      }
  return false
}
