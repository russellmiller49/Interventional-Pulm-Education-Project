import { BufferAttribute, BufferGeometry } from 'three'

import type { PathPoint } from './space'

/** A round body drawn along a path. `profile` rows are distance behind the tip and radius, mm. */
export type Profile = [behindTip: number, radius: number][]

const SIDES = 28

export function sweepGeometry(rings: number) {
  const geometry = new BufferGeometry()
  const count = rings * (SIDES + 1)
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3))
  const index: number[] = []
  for (let i = 0; i < rings - 1; i += 1) {
    for (let j = 0; j < SIDES; j += 1) {
      const a = i * (SIDES + 1) + j
      const b = a + SIDES + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  geometry.setIndex(index)
  return geometry
}

/** Rows between the given ones, so that a long straight run still bends smoothly. */
export function refine(profile: Profile, step = 2.5): Profile {
  return profile.flatMap(([s, r], i) => {
    const next = profile[i + 1]
    if (!next) return [[s, r]] as Profile
    const n = Math.max(1, Math.ceil(Math.abs(next[0] - s) / step))
    return Array.from({ length: n }, (_, k) => [
      s + ((next[0] - s) * k) / n,
      r + ((next[1] - r) * k) / n,
    ]) as Profile
  })
}

export interface SweepLimits {
  /** Keeps a balloon inside the lumen: front, back and half width, mm. */
  front: number
  back: number
  half: number
}

export function writeSweep(
  geometry: BufferGeometry,
  profile: Profile,
  at: (behindTip: number) => PathPoint,
  shift = 0,
  limits?: SweepLimits,
  /** Draw only the half on the patient's left, behind a midline cut. */
  halved = false,
) {
  const position = geometry.attributes.position as BufferAttribute
  const normal = geometry.attributes.normal as BufferAttribute
  profile.forEach(([s, r], i) => {
    const p = at(s)
    const slope =
      i + 1 < profile.length ? (profile[i + 1][1] - r) / (profile[i + 1][0] - s || 1) : 0
    for (let j = 0; j <= SIDES; j += 1) {
      const a = halved ? (j / SIDES - 0.5) * Math.PI : (j / SIDES) * Math.PI * 2
      const side = Math.cos(a)
      const up = Math.sin(a)
      let x = side * r
      const y = p.y - p.tz * up * r
      let z = p.z + p.ty * up * r
      if (limits) {
        x = Math.max(-limits.half, Math.min(limits.half, x))
        z = Math.max(-limits.back, Math.min(limits.front, z))
      }
      const k = i * (SIDES + 1) + j
      position.setXYZ(k, x + shift, y, z)
      normal.setXYZ(k, side, -p.tz * up + p.ty * slope, p.ty * up + p.tz * slope)
    }
  })
  position.needsUpdate = true
  normal.needsUpdate = true
}
