import { Data3DTexture, LinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three'

const N = 64

function random(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

let texture: Data3DTexture | undefined

/**
 * Tiling texture for lung and noise. R: smooth variation. G: distance to the border between 8³
 * cells (walls of air spaces). B: distance to the border between 4³ cells (septa). A: grain.
 */
export function noiseTexture(): Data3DTexture {
  if (texture) return texture
  const rand = random(7)
  const data = new Uint8Array(N * N * N * 4)
  const cells = (count: number) => {
    const points = Float32Array.from({ length: count ** 3 * 3 }, () => rand())
    const size = N / count
    return (i: number, j: number, k: number) => {
      const x = (i + 0.5) / size
      const y = (j + 0.5) / size
      const z = (k + 0.5) / size
      let first = 9
      let second = 9
      for (let c = -1; c <= 1; c += 1)
        for (let b = -1; b <= 1; b += 1)
          for (let a = -1; a <= 1; a += 1) {
            const u = Math.floor(x) + a
            const v = Math.floor(y) + b
            const w = Math.floor(z) + c
            const n =
              ((((w + count) % count) * count + ((v + count) % count)) * count +
                ((u + count) % count)) *
              3
            const d = Math.hypot(u + points[n] - x, v + points[n + 1] - y, w + points[n + 2] - z)
            if (d < first) {
              second = first
              first = d
            } else if (d < second) second = d
          }
      return [first, second]
    }
  }
  const smooth = (count: number) => {
    const values = Float32Array.from({ length: count ** 3 }, () => rand())
    const at = (a: number, b: number, c: number) =>
      values[((c % count) * count + (b % count)) * count + (a % count)]
    return (i: number, j: number, k: number) => {
      const p = [i, j, k].map((v) => (v * count) / N)
      const f = p.map((v) => {
        const t = v - Math.floor(v)
        return t * t * (3 - 2 * t)
      })
      const [a, b, c] = p.map(Math.floor)
      let sum = 0
      for (let n = 0; n < 8; n += 1) {
        const [u, v, w] = [n & 1, (n >> 1) & 1, n >> 2]
        sum +=
          at(a + u, b + v, c + w) *
          (u ? f[0] : 1 - f[0]) *
          (v ? f[1] : 1 - f[1]) *
          (w ? f[2] : 1 - f[2])
      }
      return sum
    }
  }
  const air = cells(8)
  const lobule = cells(4)
  const octaves = [smooth(4), smooth(8), smooth(16)]
  let n = 0
  for (let k = 0; k < N; k += 1)
    for (let j = 0; j < N; j += 1)
      for (let i = 0; i < N; i += 1) {
        const [e, f] = air(i, j, k)
        const [g, h] = lobule(i, j, k)
        data[n] =
          255 *
          (octaves[0](i, j, k) * 0.55 + octaves[1](i, j, k) * 0.3 + octaves[2](i, j, k) * 0.15)
        data[n + 1] = Math.min(255, 255 * (f - e))
        data[n + 2] = Math.min(255, 255 * (h - g))
        data[n + 3] = 255 * rand()
        n += 4
      }
  texture = new Data3DTexture(data, N, N, N)
  texture.format = RGBAFormat
  texture.type = UnsignedByteType
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.wrapR = RepeatWrapping
  texture.needsUpdate = true
  return texture
}
