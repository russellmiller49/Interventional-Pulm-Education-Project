import type { Anatomy, Part, Sample, Zone } from './anatomy'
import { add, clamp, distance, random, scale, sub, type Vec3 } from './vec'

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

export interface StrandSpec {
  /** Region of the chest wall it hangs from. */
  zone: Zone
  /** 0 filmy … 1 thick cord. */
  weight: number
  seed: number
}

export interface Strand {
  /** On the wall. */
  a: Vec3
  /** On the lung, in the fallen lung's frame. */
  b: Vec3
  weight: number
  zone: Zone
  cut: boolean
}

/** Adhesions between the lung and the chest wall. */
export function seedStrands(anatomy: Anatomy, specs: StrandSpec[]): Strand[] {
  return specs.flatMap((spec) => {
    const rng = random(spec.seed)
    const wall = anatomy.samples.filter((s) => s.zone === spec.zone)
    const lung = anatomy.samples.filter((s) => s.part === 'lung')
    if (!wall.length || !lung.length) return []
    const home = wall[Math.floor(rng() * wall.length)]
    const near = lung.reduce((best, s) =>
      distance(s.p, home.p) < distance(best.p, home.p) ? s : best,
    )
    const count = spec.weight > 0.6 ? 2 : 5
    return Array.from({ length: count }, () => {
      const wander = (p: Vec3, d: number) =>
        add(p, [(rng() - 0.5) * d, (rng() - 0.5) * d, (rng() - 0.5) * d])
      return {
        a: anatomy.onWall(wander(home.p, 16)),
        b: wander(near.p, 14),
        weight: clamp(spec.weight * (0.6 + rng() * 0.6)),
        zone: spec.zone,
        cut: false,
      }
    })
  })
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
