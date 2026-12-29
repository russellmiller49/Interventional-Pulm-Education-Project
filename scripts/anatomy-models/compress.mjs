// Simplifies a built GLB within a fixed surface error, then Draco-compresses it.
// Usage: node scripts/anatomy-models/compress.mjs <in.glb> <out.glb> [errorMm=0.05] [colourMm=1.6] [normalMm=0.5] [--quantize]
// --quantize: integer attributes (KHR_mesh_quantization) instead of Draco, for a viewer with no decoder.
// colourMm / normalMm: the surface error that a full-scale colour or normal change counts as.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import gltfPipeline from 'gltf-pipeline'
import { MeshoptSimplifier } from 'meshoptimizer'

const quantize = process.argv.includes('--quantize')
const [input, output, errorMm = '0.05', colourMm = '1.6', normalMm = '0.5'] = process.argv
  .slice(2)
  .filter((argument) => argument !== '--quantize')
if (!input || !output) {
  throw new Error(
    'Usage: compress.mjs <in.glb> <out.glb> [errorMm] [colourMm] [normalMm] [--quantize]',
  )
}
/** Attributes the builder writes as offsets; they leave here as morph targets. */
const MORPH = '_MORPH_'
/** Optional change in the normals of the morph target just written. */
const MORPH_NORMAL = '_MORPHNORMAL_'
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
const ARRAYS = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }

function parseGlb(file) {
  const jsonLength = file.readUInt32LE(12)
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'))
  return { json, bin: file.subarray(28 + jsonLength) }
}

function readAccessor({ json, bin }, index) {
  const accessor = json.accessors[index]
  const view = json.bufferViews[accessor.bufferView]
  const bytes = bin.subarray(view.byteOffset, view.byteOffset + view.byteLength)
  const TypedArray = ARRAYS[accessor.componentType]
  return new TypedArray(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
}

/** Position error is bounded in metres; colour is weighted in so painted detail keeps its vertices. */
function simplify(position, normal, colour, index, limitMm = errorMm) {
  const count = position.length / 3
  const attributes = new Float32Array(count * 6)
  for (let i = 0; i < count; i += 1) {
    for (let k = 0; k < 3; k += 1) {
      attributes[i * 6 + k] = normal[i * 3 + k]
      attributes[i * 6 + 3 + k] = colour[i * 4 + k] / 65535
    }
  }
  // meshoptimizer measures error relative to the mesh extent.
  const relative = (mm) => Number(mm) / 1000 / MeshoptSimplifier.getScale(position, 3)
  const n = relative(normalMm)
  const c = relative(colourMm)
  const [next] = MeshoptSimplifier.simplifyWithAttributes(
    index,
    position,
    3,
    attributes,
    6,
    [n, n, n, c, c, c],
    null,
    3,
    relative(limitMm),
  )
  return next
}

function compact(array, size, used) {
  const out = new array.constructor(used.length * size)
  used.forEach((from, to) => out.set(array.subarray(from * size, from * size + size), to * size))
  return out
}

/** Integer copy of one attribute. Positions take the node transform that `rebuild` writes. */
function quantized(name, data, bounds, half) {
  if (name === 'NORMAL') {
    // Padded to four bytes so every vertex starts on a word.
    const out = new Int8Array((data.length / 3) * 4)
    data.forEach((value, i) => {
      out[Math.floor(i / 3) * 4 + (i % 3)] = Math.round(value * 127)
    })
    return { data: out, info: { componentType: 5120, normalized: true }, byteStride: 4 }
  }
  if (name !== 'POSITION') return null
  const center = bounds.min.map((low, k) => (low + bounds.max[k]) / 2)
  const out = new Int16Array((data.length / 3) * 4)
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  data.forEach((value, i) => {
    const k = i % 3
    const step = Math.round(((value - center[k]) / half) * 32767)
    out[Math.floor(i / 3) * 4 + k] = step
    min[k] = Math.min(min[k], step)
    max[k] = Math.max(max[k], step)
  })
  return {
    data: out,
    info: { componentType: 5122, normalized: true, min, max },
    byteStride: 8,
    node: { translation: center, scale: [half, half, half] },
  }
}

/** Half the largest side of a mesh: the scale its quantized positions are stored at. */
function halfExtent(position) {
  let half = 0
  for (let k = 0; k < 3; k += 1) {
    let low = Infinity
    let high = -Infinity
    for (let i = k; i < position.length; i += 3) {
      low = Math.min(low, position[i])
      high = Math.max(high, position[i])
    }
    half = Math.max(half, (high - low) / 2)
  }
  return half
}

/** A morph target is an offset, so it shares the position scale but not its translation. */
function quantizedOffset(data, half) {
  const out = new Int16Array((data.length / 3) * 4)
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  data.forEach((value, i) => {
    const step = Math.round((value / half) * 32767)
    out[Math.floor(i / 3) * 4 + (i % 3)] = step
    min[i % 3] = Math.min(min[i % 3], step)
    max[i % 3] = Math.max(max[i % 3], step)
  })
  return { data: out, info: { componentType: 5122, normalized: true, min, max } }
}

function rebuild(source) {
  const { json } = source
  const chunks = []
  let length = 0
  const views = []
  const addView = (data, target, byteStride) => {
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
    const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4)
    views.push({
      buffer: 0,
      byteOffset: length,
      byteLength: bytes.length,
      ...(target && { target }),
      ...(byteStride && { byteStride }),
    })
    chunks.push(bytes, padding)
    length += bytes.length + padding.length
    return views.length - 1
  }
  const accessors = []
  let before = 0
  let after = 0
  for (const [meshIndex, mesh] of json.meshes.entries()) {
    const [primitive] = mesh.primitives
    const attributes = Object.fromEntries(
      Object.entries(primitive.attributes).map(([name, id]) => [
        name,
        { info: json.accessors[id], data: readAccessor(source, id) },
      ]),
    )
    const indices = readAccessor(source, primitive.indices)
    const next = simplify(
      attributes.POSITION.data,
      attributes.NORMAL.data,
      attributes.COLOR_0.data,
      indices,
      // A structure can ask for a tighter limit than the rest of the model.
      json.nodes.find((node) => node.mesh === meshIndex)?.extras?.simplifyMm,
    )
    before += indices.length / 3
    after += next.length / 3
    const used = [...new Set(next)].sort((a, b) => a - b)
    const remap = new Map(used.map((from, to) => [from, to]))
    // The scale positions are stored at: it has to cover the largest morph offset too.
    const half = Object.entries(attributes).reduce(
      (largest, [name, { data }]) =>
        name.startsWith(MORPH)
          ? data.reduce((most, value) => Math.max(most, Math.abs(value)), largest)
          : largest,
      quantize ? halfExtent(compact(attributes.POSITION.data, 3, used)) : 1,
    )
    for (const [name, { info, data }] of Object.entries(attributes)) {
      const size = COMPONENTS[info.type]
      const packed = compact(data, size, used)
      if (name.startsWith(MORPH)) {
        if (!quantize) throw new Error('Morph targets need --quantize')
        delete primitive.attributes[name]
        const target = quantizedOffset(packed, half)
        accessors.push({
          ...info,
          ...target.info,
          bufferView: addView(target.data, 34962, 8),
          count: used.length,
        })
        primitive.targets = [...(primitive.targets ?? []), { POSITION: accessors.length - 1 }]
        mesh.weights = [...(mesh.weights ?? []), 0]
        mesh.extras = {
          ...mesh.extras,
          targetNames: [...(mesh.extras?.targetNames ?? []), name.slice(MORPH.length)],
        }
        continue
      }
      if (name.startsWith(MORPH_NORMAL)) {
        delete primitive.attributes[name]
        accessors.push({ ...info, bufferView: addView(packed, 34962), count: used.length })
        primitive.targets.at(-1).NORMAL = accessors.length - 1
        continue
      }
      const bounds = {}
      if (name === 'POSITION') {
        bounds.min = [Infinity, Infinity, Infinity]
        bounds.max = [-Infinity, -Infinity, -Infinity]
        packed.forEach((value, i) => {
          bounds.min[i % 3] = Math.min(bounds.min[i % 3], value)
          bounds.max[i % 3] = Math.max(bounds.max[i % 3], value)
        })
      }
      const small = quantize ? quantized(name, packed, bounds, half) : null
      if (small?.node) {
        Object.assign(
          json.nodes.find((node) => node.mesh === meshIndex),
          small.node,
        )
      }
      accessors.push({
        ...info,
        ...bounds,
        ...small?.info,
        bufferView: addView(small?.data ?? packed, 34962, small?.byteStride),
        count: used.length,
      })
      primitive.attributes[name] = accessors.length - 1
    }
    const IndexArray = quantize && used.length < 65536 ? Uint16Array : Uint32Array
    accessors.push({
      bufferView: addView(
        IndexArray.from(next, (i) => remap.get(i)),
        34963,
      ),
      componentType: IndexArray === Uint16Array ? 5123 : 5125,
      count: next.length,
      type: 'SCALAR',
    })
    primitive.indices = accessors.length - 1
  }
  for (const image of json.images ?? []) {
    const view = json.bufferViews[image.bufferView]
    image.bufferView = addView(
      source.bin.subarray(view.byteOffset, view.byteOffset + view.byteLength),
    )
  }
  json.accessors = accessors
  json.bufferViews = views
  json.buffers = [{ byteLength: length }]
  if (quantize) {
    json.extensionsUsed = ['KHR_mesh_quantization']
    json.extensionsRequired = ['KHR_mesh_quantization']
  }
  const text = JSON.stringify(json)
  const head = Buffer.from(text.padEnd(text.length + ((4 - (text.length % 4)) % 4)))
  const bin = Buffer.concat(chunks)
  const header = Buffer.alloc(20)
  header.write('glTF', 0)
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(28 + head.length + bin.length, 8)
  header.writeUInt32LE(head.length, 12)
  header.write('JSON', 16)
  const binHeader = Buffer.alloc(8)
  binHeader.writeUInt32LE(bin.length, 0)
  binHeader.write('BIN\0', 4)
  return { glb: Buffer.concat([header, head, binHeader, bin]), before, after }
}

await MeshoptSimplifier.ready
MeshoptSimplifier.useExperimentalFeatures = true // simplifyWithAttributes
const { glb: simplified, before, after } = rebuild(parseGlb(await readFile(input)))
const { glb } = quantize
  ? { glb: simplified }
  : await gltfPipeline.processGlb(simplified, {
      keepUnusedElements: true,
      dracoOptions: {
        compressionLevel: 7,
        quantizePositionBits: 14,
        quantizeNormalBits: 10,
        quantizeTexcoordBits: 14,
        quantizeColorBits: 9,
      },
    })
await mkdir(path.dirname(output), { recursive: true })
await writeFile(output, glb)
console.log(`${output}: ${before} -> ${after} triangles, ${(glb.length / 1e6).toFixed(2)} MB`)
