import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { createDecoderModule } from 'draco3d'

import { FURNITURE_ASSET, PATIENT_ASSET } from '../components/ecmo-circuit/constants'

export type Vec3 = [number, number, number]

interface GltfJson {
  nodes: { name: string; mesh: number; rotation?: number[]; scale?: number[]; matrix?: number[] }[]
  meshes: {
    primitives: {
      attributes: { POSITION: number }
      material: number
      extensions: {
        KHR_draco_mesh_compression: { bufferView: number; attributes: { POSITION: number } }
      }
    }[]
  }[]
  materials: { name: string }[]
  accessors: { min: Vec3; max: Vec3 }[]
  bufferViews: { byteOffset?: number; byteLength: number }[]
}

function read(asset: string): { json: GltfJson; binary: Buffer; bytes: number } {
  const file = readFileSync(join(process.cwd(), 'public', asset))
  const length = file.readUInt32LE(12)
  return {
    json: JSON.parse(file.subarray(20, 20 + length).toString('utf8')) as GltfJson,
    binary: file.subarray(20 + length + 8),
    bytes: file.byteLength,
  }
}

export const patientModel = () => read(PATIENT_ASSET)
export const furnitureModel = () => read(FURNITURE_ASSET)

/** Bounds of each named part. The parts carry no transform, so these are in the model's frame. */
export function partBounds({ json }: { json: GltfJson }): Record<string, { min: Vec3; max: Vec3 }> {
  return Object.fromEntries(
    json.nodes.map((node) => {
      const { min, max } = json.accessors[json.meshes[node.mesh].primitives[0].attributes.POSITION]
      return [node.name, { min, max }]
    }),
  )
}

/** Every vertex of one named part, decompressed. */
export async function partVertices(
  { json, binary }: { json: GltfJson; binary: Buffer },
  name: string,
): Promise<Vec3[]> {
  const draco = await createDecoderModule({})
  const primitive = json.meshes[json.nodes.find((node) => node.name === name)!.mesh].primitives[0]
  const packed = primitive.extensions.KHR_draco_mesh_compression
  const view = json.bufferViews[packed.bufferView]
  const start = view.byteOffset ?? 0
  const bytes = Int8Array.from(binary.subarray(start, start + view.byteLength))
  const decoder = new draco.Decoder()
  const mesh = new draco.Mesh()
  const buffer = new draco.DecoderBuffer()
  buffer.Init(bytes, bytes.length)
  const status = decoder.DecodeBufferToMesh(buffer, mesh)
  if (!status.ok()) throw new Error(status.error_msg())
  const values = new draco.DracoFloat32Array()
  const attribute = decoder.GetAttributeByUniqueId(mesh, packed.attributes.POSITION)
  decoder.GetAttributeFloatForAllPoints(mesh, attribute, values)
  return Array.from({ length: mesh.num_points() }, (_, index) => [
    values.GetValue(index * 3),
    values.GetValue(index * 3 + 1),
    values.GetValue(index * 3 + 2),
  ])
}
