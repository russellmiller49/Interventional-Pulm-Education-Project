import { ANATOMY_URL, inflate } from './anatomy'
import type { Vec3 } from './geometry'

export interface Surface {
  readonly name: string
  readonly center: Vec3
  /** LPS millimeters from `center`. */
  readonly positions: Float32Array
  readonly indices: Uint16Array | Uint32Array
}

interface Header {
  readonly parts: readonly {
    readonly name: string
    readonly center: Vec3
    readonly count: number
    readonly wide: boolean
    readonly indices: number
  }[]
}

const padded = (bytes: number) => Math.ceil(bytes / 4) * 4

/** Unpack a surfaces file written by `pack-surfaces.mjs`. */
export function parseSurfaces(bytes: Uint8Array): Surface[] {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  const length = new DataView(buffer).getUint32(0, true)
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as Header
  let at = 4 + length
  return header.parts.map(({ name, center, count, wide, indices }) => {
    const packed = new Int16Array(buffer, at, count * 3)
    at += padded(packed.byteLength)
    const faces = wide ? new Uint32Array(buffer, at, indices) : new Uint16Array(buffer, at, indices)
    at += padded(faces.byteLength)
    return { name, center, positions: Float32Array.from(packed, (v) => v / 100), indices: faces }
  })
}

export async function loadSurfaces(file: string, signal?: AbortSignal): Promise<Surface[]> {
  const response = await fetch(`${ANATOMY_URL}${file}`, { signal })
  if (!response.ok) throw new Error(`${file}: ${response.status}`)
  return parseSurfaces(await inflate(response))
}
