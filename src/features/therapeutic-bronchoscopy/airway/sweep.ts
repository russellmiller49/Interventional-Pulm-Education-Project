import { BufferAttribute, BufferGeometry } from 'three'

import type { PathPoint } from './space'

/** Rows of distance behind the tip and radius, mm. */
export type Profile = [behindTip: number, radius: number][]
const SIDES = 28

export function sweepGeometry(rings: number, sides = SIDES) {
  const geometry = new BufferGeometry()
  const count = rings * (sides + 1)
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3))
  const index: number[] = []
  for (let i = 0; i < rings - 1; i += 1)
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j
      const b = a + sides + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  geometry.setIndex(index)
  return geometry
}

/** Rows between the given ones, so that a long straight run still bends smoothly. */
export function refine(profile: Profile, step = 3): Profile {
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

/** Writes a round body along a path. `at` gives the path point a distance behind the tip. */
export function writeSweep(
  geometry: BufferGeometry,
  profile: Profile,
  at: (behindTip: number) => PathPoint,
  sides = SIDES,
) {
  const position = geometry.attributes.position as BufferAttribute
  const normal = geometry.attributes.normal as BufferAttribute
  profile.forEach(([s, r], i) => {
    const { at: p, left, front, along } = at(s)
    const next = profile[Math.min(i + 1, profile.length - 1)]
    const last = profile[Math.max(i - 1, 0)]
    const slope = (next[1] - last[1]) / (next[0] - last[0] || 1)
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * Math.PI * 2
      const c = Math.cos(a)
      const d = Math.sin(a)
      const n = [0, 1, 2].map((k) => left[k] * c + front[k] * d)
      const v = i * (sides + 1) + j
      position.setXYZ(v, p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r)
      normal.setXYZ(v, n[0] + along[0] * slope, n[1] + along[1] * slope, n[2] + along[2] * slope)
    }
  })
  position.needsUpdate = true
  normal.needsUpdate = true
}
