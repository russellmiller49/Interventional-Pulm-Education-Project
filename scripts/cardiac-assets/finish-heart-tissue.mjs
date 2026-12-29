// Adds the root, the route anchors and the CardiacCycle clip to the compressed tissue heart, and
// writes public/models/cardiac/ct-asset-manifest.json.
// Usage: node scripts/cardiac-assets/finish-heart-tissue.mjs <compressed.glb>
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const config = JSON.parse(
  await readFile(path.join(root, 'scripts/cardiac-assets/cardiac-ct-config.json'), 'utf8'),
)
const URL_PATH = '/anatomy-models/heart-v1/heart-tissue.glb'
const [input] = process.argv.slice(2)
if (!input) throw new Error('Usage: finish-heart-tissue.mjs <compressed.glb>')

/** Points the catheter and pump routes are validated against, LPS mm. */
const ANCHORS = {
  Anchor_AorticValve: [-3.407, -175.301, -176.114],
  Anchor_TricuspidOrifice: [-19.26, -200.407, -227.198],
  Anchor_PulmonicOrifice: [10.117, -203.881, -179.557],
  Anchor_SVC_RA: [-34.027, -165.959, -172.227],
  Anchor_IVC_RA: [-30.326, -157.543, -218.727],
  Anchor_ImpellaInlet35mm: [14.297, -178.828, -205.5],
}

/** [frame at 24 fps, weight] over the two-second cycle. */
const TIMING = {
  Systole: [
    [0, 0],
    [3, 0.25],
    [6, 0.82],
    [10, 1],
    [14, 0.8],
    [18, 0.28],
    [23, 0.04],
    [27, 0],
    [48, 0],
  ],
  AtrialKick: [
    [0, 0],
    [35, 0],
    [40, 0.4],
    [43, 1],
    [46, 0.2],
    [48, 0],
  ],
  ArterialPulse: [
    [0, 0],
    [5, 0],
    [10, 1],
    [17, 0.4],
    [23, 0.1],
    [30, 0],
    [48, 0],
  ],
  ValveOpen: [
    [0, 0],
    [3, 0],
    [6, 0.82],
    [8, 1],
    [15, 0.96],
    [19, 0.12],
    [23, 0],
    [48, 0],
  ],
}

const toScene = ([l, p, s]) => {
  const [cl, cp, cs] = config.centerLpsMm
  return [l - cl, s - cs, -(p - cp)].map((mm) => mm * config.webUnitsPerMm)
}

const file = await readFile(input)
const jsonLength = file.readUInt32LE(12)
const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'))
const chunks = [file.subarray(28 + jsonLength)]
let length = chunks[0].length

const accessor = (values) => {
  const bytes = Buffer.from(new Float32Array(values).buffer)
  json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length })
  json.accessors.push({
    bufferView: json.bufferViews.length - 1,
    componentType: 5126,
    count: values.length,
    type: 'SCALAR',
    min: [Math.min(...values)],
    max: [Math.max(...values)],
  })
  chunks.push(bytes)
  length += bytes.length
  return json.accessors.length - 1
}

const samplers = []
const channels = []
json.nodes.forEach((node, index) => {
  const [target] = json.meshes[node.mesh]?.extras?.targetNames ?? []
  if (!target) return
  const keys = TIMING[target]
  samplers.push({
    input: accessor(keys.map(([frame]) => frame / 24)),
    output: accessor(keys.map(([, weight]) => weight)),
    interpolation: 'LINEAR',
  })
  channels.push({ sampler: samplers.length - 1, target: { node: index, path: 'weights' } })
})
json.animations = [{ name: 'CardiacCycle', samplers, channels }]

const children = json.nodes.map((_, index) => index)
for (const [name, point] of Object.entries(ANCHORS)) {
  children.push(json.nodes.push({ name, translation: toScene(point) }) - 1)
}
json.nodes.push({
  name: 'CT_Heart_Root',
  children,
  extras: {
    source: config.sourceDetailedSegmentation,
    source_coordinate_system: 'LPS',
    web_units_per_mm: config.webUnitsPerMm,
    center_lps_mm: config.centerLpsMm,
    animation_note: 'Illustrative cardiac cycle; not patient-specific motion',
  },
})
json.scenes = [{ nodes: [json.nodes.length - 1] }]
json.buffers = [{ byteLength: length }]

const text = JSON.stringify(json)
const head = Buffer.from(text.padEnd(text.length + ((4 - (Buffer.byteLength(text) % 4)) % 4)))
const header = Buffer.alloc(20)
header.write('glTF', 0)
header.writeUInt32LE(2, 4)
header.writeUInt32LE(28 + head.length + length, 8)
header.writeUInt32LE(head.length, 12)
header.write('JSON', 16)
const binHeader = Buffer.alloc(8)
binHeader.writeUInt32LE(length, 0)
binHeader.write('BIN\0', 4)
const glb = Buffer.concat([header, head, binHeader, ...chunks])

const output = path.join(root, 'public', URL_PATH)
await mkdir(path.dirname(output), { recursive: true })
await writeFile(output, glb)
const triangles = json.meshes.reduce(
  (sum, mesh) => sum + json.accessors[mesh.primitives[0].indices].count / 3,
  0,
)
const manifest = {
  schemaVersion: 2,
  generatedBy: 'scripts/cardiac-assets/build-heart-tissue.py',
  asset: {
    url: URL_PATH,
    source: config.sourceDetailedSegmentation,
    aorticCuspSegments: ['right_coronary_cusp', 'non_coronary_cusp', 'left_coronary_cusp'],
    bytes: glb.length,
    triangles,
    nodes: json.nodes.map((node) => node.name),
    animations: ['CardiacCycle'],
    limits: { bytes: 4_000_000, triangles: 125_000 },
  },
}
await writeFile(
  path.join(root, 'public/models/cardiac/ct-asset-manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
)
console.log(`${URL_PATH}: ${triangles} triangles, ${(glb.length / 1e6).toFixed(2)} MB`)
