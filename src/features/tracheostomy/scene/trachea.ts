import { Float32BufferAttribute, MathUtils, Vector3 } from 'three'

import { airwayRadius, axisHeight, surface } from './geometry'

export const tracheaTop = 1.72
export const tracheaBase = -2.52
export const ringCount = 11

// The shaft has already started curving caudally where it crosses the wall.
// Only soft tissue has an aperture. Each C-ring crosses the anterior midline.
const stomaCenter = axisHeight - 0.08
const halfHeight = 0.376
const halfWidth = 0.337

export function wallAngle(y: number, v: number, near: boolean) {
  const width = halfWidth * Math.sqrt(Math.max(0, 1 - ((y - stomaCenter) / halfHeight) ** 2))
  const gap = Math.asin(width / airwayRadius)
  const angle = gap + (Math.PI - gap) * v
  return near ? angle : -angle
}

export function wallPoint(a: number, y: number, radius: number) {
  const r = radius + 0.009 * Math.cos(3 * a + y) + 0.006 * Math.sin(5 * a + 3 * y)
  return new Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
}

// Count caudally from the cricoid. Rings 2 and 3 bow apart locally
// around the stoma and return toward normal spacing at the sides.
export function ringHeight(ring: number, a: number) {
  const anterior = Math.max(0, Math.cos(a)) ** 3
  const clearance = 0.428 + 0.099 * anterior
  if (ring === 1) return tracheaTop - 0.38 + 0.063 * anterior
  if (ring === 2) return stomaCenter + clearance
  const third = stomaCenter - clearance
  return third + ((ring - 3) / (ringCount - 3)) * (tracheaBase + 0.17 - third)
}

// Match the mucosal relief to the actual cartilages. A regular stripe
// pattern across the opening would suggest a ring behind the cannula.
export function ringRelief(y: number, a: number) {
  const third = ringHeight(3, a)
  const step = (third - ringHeight(ringCount, a)) / (ringCount - 3)
  const closest = Math.min(ringCount, Math.max(3, 3 + Math.round((third - y) / step)))
  const distance = Math.min(
    Math.abs(y - ringHeight(1, a)),
    Math.abs(y - ringHeight(2, a)),
    Math.abs(y - ringHeight(closest, a)),
  )
  return Math.cos(Math.PI * Math.min(1, distance / 0.155))
}

export function cartilage(ring: number, cut: boolean) {
  const segments = cut ? 40 : 80
  const sides = 24
  const band = surface(segments, sides, (u, v) => {
    const t = cut ? u - 1 : 2 * u - 1
    const a = t * Math.PI * 0.81
    const y = ringHeight(ring, a)
    const round = Math.PI * 2 * v
    const height = 0.099 + 0.009 * Math.sin(3 * a + y * 5)
    // Only taper at the two posterior ends, never at the anterior join.
    const bevel = Math.sqrt(1 - t ** 16)
    const radius = 0.695 + 0.068 * bevel * Math.cos(round)
    return wallPoint(a, y + 0.009 * Math.sin(a * 4) + height * bevel * Math.sin(round), radius)
  })
  if (cut) {
    // Face the cut towards the viewer, just clear of the soft-tissue rim.
    const start = segments * (sides + 1)
    const faces = Array.from(band.index!.array)
    for (let i = 0; i <= sides; i++) {
      band.attributes.position.setX(start + i, 0.004)
      band.attributes.normal.setXYZ(start + i, 1, 0, 0)
    }
    for (let i = 1; i < sides - 1; i++) faces.push(start, start + i, start + i + 1)
    band.setIndex(faces)
  } else {
    // Fade the lateral wall facing the viewer gradually so there is no
    // visible seam across the anterior arch. Both materials share vertices.
    const color = new Float32Array(band.attributes.position.count * 4).fill(1)
    for (let i = 0; i < band.attributes.position.count; i++) {
      const x = band.attributes.position.getX(i)
      const z = band.attributes.position.getZ(i)
      const fade = MathUtils.smoothstep(Math.atan2(x, z), 0.24, 1.13)
      color[4 * i + 3] = 1 - (ring <= 2 ? 0.56 : 0.89) * fade
    }
    band.setAttribute('color', new Float32BufferAttribute(color, 4))
    const half = segments * sides * 3
    band.addGroup(0, half, 0)
    band.addGroup(half, half, 1)
  }
  return band
}
