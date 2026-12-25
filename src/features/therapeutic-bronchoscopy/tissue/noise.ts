/** Smooth value noise in about -1 to 1, the same for every learner. */
function lattice(x: number, y: number, z: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ seed
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return ((h >>> 0) / 4294967295) * 2 - 1
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

export function noise3(x: number, y: number, z: number, seed = 1) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const u = fade(x - xi)
  const v = fade(y - yi)
  const w = fade(z - zi)
  let out = 0
  for (let k = 0; k < 8; k += 1) {
    const i = k & 1
    const j = (k >> 1) & 1
    const l = k >> 2
    out +=
      (i ? u : 1 - u) * (j ? v : 1 - v) * (l ? w : 1 - w) * lattice(xi + i, yi + j, zi + l, seed)
  }
  return out
}

export function fbm(x: number, y: number, z: number, octaves = 3, seed = 1) {
  let out = 0
  let gain = 0.6
  let f = 1
  for (let i = 0; i < octaves; i += 1) {
    out += gain * noise3(x * f, y * f, z * f, seed + i * 17)
    gain *= 0.5
    f *= 2.03
  }
  return out
}
