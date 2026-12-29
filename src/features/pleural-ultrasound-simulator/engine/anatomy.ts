import type { Vec3 } from './geometry'
import { add, normalize, scale, sub } from './geometry'

export const ANATOMY_URL = '/module-assets/v1/pleural-ultrasound-simulator/v2/'

/** The spinous processes, left to right (mm). This patient's trunk is centered 10 mm to the left. */
export const SPINE_X = 5

export interface AnatomyManifest {
  readonly version: number
  readonly size: readonly [number, number, number]
  readonly spacingMm: Vec3
  readonly originLpsMm: Vec3
  readonly fieldSize: readonly [number, number, number]
  readonly cases: Record<string, Record<'right' | 'left', Record<string, number>>>
}

export interface Anatomy {
  readonly manifest: AnatomyManifest
  readonly wall: Uint8Array
  /** Two interleaved bytes per half-resolution voxel: depth below skin, signed depth past the wall. */
  readonly fields: Uint8Array
}

export async function inflate(response: Response): Promise<Uint8Array> {
  const bytes = new Uint8Array(await response.arrayBuffer())
  // A server may already have undone the gzip wrapper on the way.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function get(name: string, signal?: AbortSignal): Promise<Response> {
  const response = await fetch(`${ANATOMY_URL}${name}`, { signal })
  if (!response.ok) throw new Error(`${name}: ${response.status}`)
  return response
}

const volume = (size: readonly number[]) => size[0] * size[1] * size[2]

function sized(name: string, data: Uint8Array, expected: number) {
  if (data.length !== expected) throw new Error(`${name}: ${data.length} bytes, not ${expected}`)
  return data
}

export async function loadAnatomy(signal?: AbortSignal): Promise<Anatomy> {
  const [manifest, wall, fields] = await Promise.all([
    get('anatomy.json', signal).then((r) => r.json() as Promise<AnatomyManifest>),
    get('wall.bin', signal).then(inflate),
    get('fields.bin', signal).then(inflate),
  ])
  sized('wall.bin', wall, volume(manifest.size))
  sized('fields.bin', fields, volume(manifest.fieldSize) * 2)
  return { manifest, wall, fields }
}

export async function loadInterior(
  id: string,
  manifest: AnatomyManifest,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const name = `case-${id}.bin`
  return sized(name, await inflate(await get(name, signal)), volume(manifest.size))
}

export type Fields = Pick<Anatomy, 'manifest' | 'fields'>

/** Trilinear read of one distance field: 0 depth below the skin, 1 signed depth past the wall. */
export function fieldAt(anatomy: Fields, p: Vec3, channel: 0 | 1): number {
  const { fieldSize: n, spacingMm: spacing, originLpsMm: origin } = anatomy.manifest
  // A half-resolution voxel spans two full ones, so its center sits half a voxel further on.
  const x = ((p[0] - origin[0]) / spacing[0] - 0.5) / 2
  const y = ((p[1] - origin[1]) / spacing[1] - 0.5) / 2
  const z = Math.max(0, Math.min(n[2] - 1.001, ((p[2] - origin[2]) / spacing[2] - 0.5) / 2))
  const i = Math.floor(x)
  const j = Math.floor(y)
  const k = Math.floor(z)
  const outside = channel === 0 ? 0 : -64
  if (i < 0 || j < 0 || i >= n[0] - 1 || j >= n[1] - 1) return outside
  const fx = x - i
  const fy = y - j
  const fz = z - k
  const at = 2 * (i + n[0] * (j + n[1] * k)) + channel
  const right = 2
  const back = 2 * n[0]
  const up = 2 * n[0] * n[1]
  const f = anatomy.fields
  const low = (o: number) =>
    (f[o] * (1 - fx) + f[o + right] * fx) * (1 - fy) +
    (f[o + back] * (1 - fx) + f[o + back + right] * fx) * fy
  const raw = low(at) * (1 - fz) + low(at + up) * fz
  return channel === 0 ? raw / 4 : (raw - 128) / 2
}

/** Depth below the skin (mm) at a point; zero outside the body. */
export const skinDepth = (anatomy: Fields, p: Vec3) => fieldAt(anatomy, p, 0)

export interface SkinPoint {
  readonly contact: Vec3
  /** Unit vector out of the body. */
  readonly normal: Vec3
}

/** Outward direction of the skin near a point, smoothed over about the width of a probe. */
export function skinNormal(anatomy: Fields, contact: Vec3, guess: Vec3): Vec3 {
  const inside = add(contact, scale(guess, -9))
  const e = 9
  const g = [0, 1, 2].map((axis) => {
    const step: Vec3 = [axis === 0 ? e : 0, axis === 1 ? e : 0, axis === 2 ? e : 0]
    return skinDepth(anatomy, add(inside, step)) - skinDepth(anatomy, sub(inside, step))
  })
  const size = Math.hypot(g[0], g[1], g[2])
  return size < 1 ? guess : normalize([-g[0], -g[1], -g[2]])
}

/** Drop a point onto the skin along `direction` (into the body) and read the skin's facing. */
export function landOnSkin(
  anatomy: Fields,
  from: Vec3,
  direction: Vec3,
  reach = 90,
): SkinPoint | null {
  const into = normalize(direction)
  const start = add(from, scale(into, -reach * 0.5))
  let lastOutside = 0
  for (let s = 0; s <= reach * 1.5; s += 1.5) {
    if (skinDepth(anatomy, add(start, scale(into, s))) > 0.4) {
      let lo = lastOutside
      let hi = s
      for (let k = 0; k < 8; k += 1) {
        const mid = (lo + hi) / 2
        if (skinDepth(anatomy, add(start, scale(into, mid))) > 0.4) hi = mid
        else lo = mid
      }
      const contact = add(start, scale(into, hi))
      return { contact, normal: skinNormal(anatomy, contact, scale(into, -1)) }
    }
    lastOutside = s
  }
  return null
}
