/**
 * Millimetres, in the frame the anatomy is built in (scripts/medical-thoracoscopy/chest_shapes.py):
 * x = patient left, y = toward the head, z = anterior. The right chest lies at x < 0. The patient lies
 * on the left side, so gravity runs along +x.
 */
export type Vec3 = [number, number, number]

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const unit = (a: Vec3): Vec3 => scale(a, 1 / Math.max(length(a), 1e-9))
/** The part of `a` at right angles to the unit vector `n`, normalised. */
export const across = (a: Vec3, n: Vec3): Vec3 => unit(add(a, n, -dot(a, n)))

/** `v` turned by `angle` radians about the unit vector `k`. */
export function rotate(v: Vec3, k: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const q = cross(k, v)
  const d = dot(k, v) * (1 - c)
  return [
    v[0] * c + q[0] * s + k[0] * d,
    v[1] * c + q[1] * s + k[1] * d,
    v[2] * c + q[2] * s + k[2] * d,
  ]
}

/** A repeatable random stream. */
export function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const DOWN: Vec3 = [1, 0, 0]
export const HEAD: Vec3 = [0, 1, 0]
export const FRONT: Vec3 = [0, 0, 1]
