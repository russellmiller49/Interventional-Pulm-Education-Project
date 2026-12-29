import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Path,
  Shape,
  Vector3,
} from 'three'

// Shared illustration coordinates. +Y is cranial, +Z anterior. Distances are
// model units, unrelated to the pressure control or any particular device.
const bend = 0.94
const elbow = (Math.PI * bend) / 2
export const axisHeight = 0.52
export const tip = -1.78
export const end = elbow + axisHeight - bend - tip
export const hub = -1.66
export const cuffCenter = -1.09
export const airwayRadius = 0.6
export const shaftRadius = 0.265
const turn = Math.PI * 2

// Distance along the shaft, measured from the start of its circular bend.
// The concentric shells, pilot line and inspiratory stream share this frame.
export function cannulaPoint(s: number, radius = 0, angle = 0) {
  const t = Math.max(0, Math.min(s, elbow)) / bend
  const offset = bend + radius * Math.sin(angle)
  return new Vector3(
    radius * Math.cos(angle),
    axisHeight - bend + offset * Math.cos(t) - Math.max(s - elbow, 0),
    bend - offset * Math.sin(t) - Math.min(s, 0),
  )
}

type Point = (u: number, v: number) => Vector3
type Tint = (u: number, v: number) => Color

export function surface(rows: number, columns: number, point: Point, tint?: Tint) {
  const geometry = new BufferGeometry()
  const positions = []
  const colors = []
  const indices = []
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= columns; j++) {
      const u = i / rows,
        v = j / columns
      const p = point(u, v)
      positions.push(p.x, p.y, p.z)
      if (tint) {
        const c = tint(u, v)
        colors.push(c.r, c.g, c.b)
      }
      if (i < rows && j < columns) {
        const a = i * (columns + 1) + j,
          b = a + columns + 1
        indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  if (tint) geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

// A closed, rounded wall profile swept round the lumen. For the sagittal
// section the two exposed edges are real faces, not a transparent cylinder.
export function sleeve(start: number, stop: number, inner: number, outer: number, cut: boolean) {
  const steps = Math.ceil((stop - start) * 22)
  const rim = (outer - inner) / 2
  const profile: [number, number][] = []
  for (const side of [1, -1]) {
    const from = side > 0 ? start + rim : stop - rim
    const to = side > 0 ? stop - rim : start + rim
    for (let i = 0; i < steps; i++) {
      profile.push([from + ((to - from) * i) / steps, side > 0 ? outer : inner])
    }
    for (let i = 0; i < 8; i++) {
      const t = (Math.PI * i) / 8
      profile.push([to + side * rim * Math.sin(t), inner + rim + side * rim * Math.cos(t)])
    }
  }
  const wall = surface(
    profile.length,
    cut ? 32 : 64,
    (u, v) => {
      const [s, r] = profile[Math.round(u * profile.length) % profile.length]
      return cannulaPoint(s, r, cut ? Math.PI * (0.5 + v) : turn * v)
    },
    (u) => new Color(u > 0.5 && u < 0.98 ? '#849fb9' : '#ffffff'),
  )
  if (cut) {
    const indices = wall.index!
    const faces = Array.from(indices.array)
    for (let i = 0; i < steps; i++) {
      for (const edge of [0, 32]) {
        const a = i * 33 + edge,
          b = (profile.length - 8 - i) * 33 + edge
        faces.push(a, b, a + 33, b, b - 33, a + 33)
      }
    }
    for (const edge of [0, 32]) {
      for (const start of [steps, profile.length - 8]) {
        for (let i = 1; i < 8; i++) {
          faces.push(start * 33 + edge, (start + i) * 33 + edge, (start + i + 1) * 33 + edge)
        }
      }
    }
    wall.setIndex(faces)
  }
  return wall
}

export function cuffPoint(u: number, v: number, inflated: boolean, cut: boolean) {
  const angle = cut ? Math.PI * (0.5 + v) : turn * v
  const fullness = Math.pow(Math.max(0, 1 - Math.pow(2 * u - 1, 4)), 0.64)
  const folds = Math.sin(14 * angle + 2.6 * u) + 0.48 * Math.sin(23 * angle - 4 * u)
  const rise = inflated ? airwayRadius - shaftRadius - 0.022 + folds * 0.003 : 0.036 + folds * 0.019
  const radius = shaftRadius + fullness * rise
  return new Vector3(
    radius * Math.cos(angle),
    cuffCenter + (u - 0.5) * 0.96,
    radius * Math.sin(angle),
  )
}

export function cuffGeometry(cut: boolean) {
  const build = (inflated: boolean) =>
    surface(48, cut ? 64 : 128, (u, v) => cuffPoint(u, v, inflated, cut))
  const empty = build(false)
  const full = build(true)
  empty.morphAttributes.position = [full.attributes.position]
  empty.morphAttributes.normal = [full.attributes.normal]
  return empty
}

export function neckPlate() {
  const plate = new Shape()
  plate.moveTo(-1.25, 0.18)
  plate.bezierCurveTo(-1.23, 0.4, -0.77, 0.27, -0.35, 0.38)
  plate.quadraticCurveTo(0, 0.48, 0.35, 0.38)
  plate.bezierCurveTo(0.77, 0.27, 1.23, 0.4, 1.25, 0.18)
  plate.lineTo(1.25, -0.18)
  plate.bezierCurveTo(1.23, -0.44, 0.8, -0.25, 0.34, -0.35)
  plate.quadraticCurveTo(0, -0.46, -0.34, -0.35)
  plate.bezierCurveTo(-0.8, -0.25, -1.23, -0.44, -1.25, -0.18)
  plate.closePath()
  const bore = new Path()
  bore.absarc(0, 0, 0.31, 0, turn, true)
  plate.holes.push(bore)
  for (const sign of [-1, 1]) {
    const slot = new Path()
    const x = sign * 1.04
    slot.absarc(x, 0.124, 0.09, 0, Math.PI, false)
    slot.absarc(x, -0.124, 0.09, Math.PI, turn, false)
    slot.closePath()
    plate.holes.push(slot)
  }
  return plate
}

export function pilotLine() {
  const points = Array.from({ length: 36 }, (_, i) =>
    cannulaPoint(1.93 - (2.28 * i) / 35, 0.25, -0.68),
  )
  return new CatmullRomCurve3([
    ...points,
    new Vector3(0.31, 0.26, 1.56),
    new Vector3(0.64, 0.185, 1.72),
    new Vector3(1.38, 0.09, 1.55),
    new Vector3(2.04, -0.18, 1.18),
    new Vector3(2.25, -0.71, 0.87),
    new Vector3(2.24, -1.01, 0.74),
  ])
}
