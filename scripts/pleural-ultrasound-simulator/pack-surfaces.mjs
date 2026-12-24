// Simplifies the surfaces `surfaces.py` builds and packs them for the 3D patient.
// Usage: node pack-surfaces.mjs <folder from surfaces.py> <output folder>
//
// Each -surfaces.bin file is gzip over: a uint32 header length, a JSON header, then for every part int16
// positions (LPS mm x 100 from the part's own center) and uint16 or uint32 triangle indices.
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { gzipSync } from 'node:zlib'

import { MeshoptSimplifier } from 'meshoptimizer'

const [folder, output] = process.argv.slice(2)
if (!folder || !output) throw new Error('Usage: pack-surfaces.mjs <folder> <output>')

/** Largest surface error in millimeters. Bone keeps its shape; organs can be coarser. */
const ERROR_MM = { bone: 0.55, skin: 0.14, cartilage: 0.6, diaphragm: 0.6, fluid: 0.6, air: 0.6 }

const array = (bytes, Kind) =>
  new Kind(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))

async function part(number, name) {
  const positions = array(await readFile(path.join(folder, `${number}.v`)), Float32Array)
  const indices = array(await readFile(path.join(folder, `${number}.f`)), Uint32Array)
  const kind = name.split('/').pop()
  const relative = (ERROR_MM[kind] ?? 0.7) / MeshoptSimplifier.getScale(positions, 3)
  const [kept] = MeshoptSimplifier.simplify(indices, positions, 3, 3, relative)
  const [remap, count] = MeshoptSimplifier.compactMesh(kept)
  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i += 1) {
    low[i % 3] = Math.min(low[i % 3], positions[i])
    high[i % 3] = Math.max(high[i % 3], positions[i])
  }
  const center = low.map((v, i) => Math.round((v + high[i]) / 2))
  const packed = new Int16Array(count * 3)
  remap.forEach((to, from) => {
    if (to >= count) return
    for (let k = 0; k < 3; k += 1) {
      packed[to * 3 + k] = Math.round((positions[from * 3 + k] - center[k]) * 100)
    }
  })
  const wide = count > 65535
  return {
    name: kind,
    center,
    count,
    wide,
    positions: packed,
    indices: wide ? kept : new Uint16Array(kept),
  }
}

function pack(parts) {
  const header = {
    parts: parts.map(({ name, center, count, wide, indices }) => ({
      name,
      center,
      count,
      wide,
      indices: indices.length,
    })),
  }
  let text = JSON.stringify(header)
  while ((Buffer.byteLength(text) + 4) % 4) text += ' '
  const length = Buffer.alloc(4)
  length.writeUInt32LE(Buffer.byteLength(text))
  const chunks = [length, Buffer.from(text)]
  for (const { positions, indices } of parts) {
    for (const data of [positions, indices]) {
      const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
      chunks.push(bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4))
    }
  }
  return gzipSync(Buffer.concat(chunks), { level: 9 })
}

await MeshoptSimplifier.ready
const names = JSON.parse(await readFile(path.join(folder, 'index.json'), 'utf8'))
const files = new Map()
for (const [number, name] of names.entries()) {
  const file = name.includes('/')
    ? `case-${name.split('/')[0]}-surfaces.bin`
    : 'patient-surfaces.bin'
  if (!files.has(file)) files.set(file, [])
  files.get(file).push(await part(number, name))
}
for (const [file, parts] of files) {
  const bytes = pack(parts)
  await writeFile(path.join(output, file), bytes)
  const summary = parts.map((p) => `${p.name} ${Math.round(p.indices.length / 3)}`).join(', ')
  console.log(`${file.padEnd(28)} ${(bytes.length / 1e6).toFixed(2)} MB  ${summary}`)
}
