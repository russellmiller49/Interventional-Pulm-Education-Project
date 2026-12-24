import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import * as THREE from 'three'

import {
  BLENDER_OUTLET_LOCAL,
  FLOOR_Y,
  PATIENT_POSITION,
  PATIENT_SCALE,
  ROOM_FLOOR_Y,
  TUBE_RADII,
} from '../components/ecmo-circuit/constants'
import {
  blenderPlacement,
  buildCircuitLayout,
  consolePlacement,
  patientWorldPoint,
} from '../components/ecmo-circuit/layout'
import {
  furnitureModel,
  partBounds,
  partVertices,
  patientModel,
  type Vec3,
} from '../test-support/bedsideModel'

/**
 * Asset contracts for the bedside scene: the equipment GLBs stay structurally valid, keep their
 * stable node names and material sets and fit the payload budget, and the patient's access anchors
 * sit ON the patient's skin, inside the openings of the drape.
 *
 * The anchor assertions decode the patient model's actual vertices rather than restating the
 * numbers in layout.ts: anchors were once authored 0.16 m above the skin, so cannula tips,
 * dressings and the perfusion catheter all floated in mid-air (B7 baseline audit).
 */

const MODELS_DIR = join(__dirname, '..', '..', '..', '..', 'public', 'models', 'cardiohelp-ecmo')

const RUNTIME_ASSETS = [
  'cardiohelp-console.glb',
  'oxygenator.glb',
  'circuit-clamp.glb',
  'hls-sensor-connector.glb',
  'sweep-gas-blender.glb',
] as const

const ASSET_BUDGET_BYTES = 6 * 1024 * 1024

interface GlbDocument {
  json: {
    nodes?: { name?: string }[]
    meshes: { primitives: { attributes: Record<string, number>; material?: number }[] }[]
    materials?: { name?: string }[]
    images?: unknown[]
    accessors: {
      bufferView?: number
      byteOffset?: number
      componentType: number
      count: number
      type: string
      min?: number[]
      max?: number[]
    }[]
    bufferViews: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[]
  }
  binary: Buffer
}

function readGlb(name: string): GlbDocument {
  const buffer = readFileSync(join(MODELS_DIR, name))
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  expect(view.getUint32(0, true)).toBe(0x46546c67) // 'glTF'
  expect(view.getUint32(4, true)).toBe(2)

  let offset = 12
  let json: GlbDocument['json'] | null = null
  let binary: Buffer | null = null
  while (offset < buffer.byteLength) {
    const chunkLength = view.getUint32(offset, true)
    const chunkType = view.getUint32(offset + 4, true)
    const chunk = buffer.subarray(offset + 8, offset + 8 + chunkLength)
    if (chunkType === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8'))
    if (chunkType === 0x004e4942) binary = chunk
    offset += 8 + chunkLength
  }
  if (!json || !binary) throw new Error(`${name}: missing JSON or BIN chunk`)
  return { json, binary }
}

function positionBounds(doc: GlbDocument): { min: number[]; max: number[] } {
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (const mesh of doc.json.meshes) {
    for (const primitive of mesh.primitives) {
      const accessor = doc.json.accessors[primitive.attributes.POSITION]
      if (!accessor.min || !accessor.max) continue
      for (let axis = 0; axis < 3; axis += 1) {
        min[axis] = Math.min(min[axis], accessor.min[axis])
        max[axis] = Math.max(max[axis], accessor.max[axis])
      }
    }
  }
  return { min, max }
}

describe('runtime GLB structure', () => {
  it.each(RUNTIME_ASSETS)('%s is a valid glTF 2 GLB with finite nonzero bounds', (name) => {
    const doc = readGlb(name)
    const { min, max } = positionBounds(doc)
    for (let axis = 0; axis < 3; axis += 1) {
      expect(Number.isFinite(min[axis])).toBe(true)
      expect(Number.isFinite(max[axis])).toBe(true)
      expect(max[axis] - min[axis]).toBeGreaterThan(0.01)
      expect(max[axis] - min[axis]).toBeLessThan(3)
    }
  })

  it('keeps the stable node names the scene and tests reference', () => {
    const expected: Record<string, string> = {
      'cardiohelp-console.glb': 'cardiohelp_console',
      'oxygenator.glb': 'membrane_oxygenator',
      'circuit-clamp.glb': 'circuit_clamp',
      'hls-sensor-connector.glb': 'hls_sensor_connector',
      'sweep-gas-blender.glb': 'sweep_gas_blender',
    }
    for (const [file, nodeName] of Object.entries(expected)) {
      const names = (readGlb(file).json.nodes ?? []).map((node) => node.name)
      expect(names).toContain(nodeName)
    }
  })

  it('stays inside the 6 MB runtime payload budget', () => {
    const total = RUNTIME_ASSETS.reduce(
      (sum, name) => sum + readFileSync(join(MODELS_DIR, name)).byteLength,
      0,
    )
    expect(total).toBeLessThan(ASSET_BUDGET_BYTES)
  })

  it('embeds no textures in any runtime asset', () => {
    // The scanned oxygenator carried the payload's only textures; its
    // procedural replacement (B7 follow-up) retired them, so every asset is
    // plain-PBR and the whole payload rides on geometry alone.
    for (const name of RUNTIME_ASSETS) {
      expect(readGlb(name).json.images ?? []).toHaveLength(0)
    }
  })
})

describe('the patient and the bed', () => {
  const patient = patientModel()
  const parts = partBounds(patient)
  const toLocal = (world: { x: number; y: number; z: number }) => ({
    x: (world.x - PATIENT_POSITION[0]) / PATIENT_SCALE,
    y: (world.y - PATIENT_POSITION[1]) / PATIENT_SCALE,
    z: (world.z - PATIENT_POSITION[2]) / PATIENT_SCALE,
  })
  const heightNear = (vertices: readonly Vec3[], x: number, z: number, radius: number) =>
    Math.max(
      ...vertices
        .filter(([vx, , vz]) => (vx - x) ** 2 + (vz - z) ** 2 < radius ** 2)
        .map(([, y]) => y),
    )

  it('names every part the scene and the laterality contract rely on, each with a material', () => {
    expect(Object.keys(parts)).toEqual(
      expect.arrayContaining([
        'patient_skin',
        'patient_head',
        'patient_hair',
        'airway_tube',
        'pillow',
        'blanket',
        'sterile_drape',
        'drape_border',
      ]),
    )
    for (const { json } of [patient, furnitureModel()]) {
      for (const mesh of json.meshes) {
        for (const primitive of mesh.primitives) {
          expect(json.materials[primitive.material]?.name).toBeTruthy()
        }
      }
    }
  })

  it('lies supine along z with the back settled into the mattress', () => {
    const min = Math.min(...Object.values(parts).map((part) => part.min[2]))
    const max = Math.max(...Object.values(parts).map((part) => part.max[2]))
    expect(max - min).toBeGreaterThan(1.7)
    // The mattress top is 0.495 below the origin; the back sinks a little way in, never hovers.
    const mattress = partBounds(furnitureModel()).mattress
    expect(mattress.max[1]).toBeCloseTo(-0.495, 2)
    const back = PATIENT_POSITION[1] + parts.patient_skin.min[1] * PATIENT_SCALE
    expect(back).toBeLessThan(mattress.max[1])
    expect(back).toBeGreaterThan(mattress.max[1] - 0.045)
  })

  it('stands the bed and the cart on the floor, with the cart deck under the equipment', () => {
    const furniture = partBounds(furnitureModel())
    expect(furniture.rubber.min[1]).toBeCloseTo(ROOM_FLOOR_Y, 2)
    expect(furniture.cart_deck.max[1]).toBeCloseTo(FLOOR_Y, 2)
    const deck = furniture.cart_deck
    for (const bounds of [consolePlacement.worldBounds, blenderPlacement.worldBounds]) {
      const centre = bounds.getCenter(new THREE.Vector3())
      expect(centre.x).toBeGreaterThan(deck.min[0])
      expect(centre.x).toBeLessThan(deck.max[0])
      expect(centre.z).toBeGreaterThan(deck.min[2])
      expect(centre.z).toBeLessThan(deck.max[2])
    }
  })

  it('downloads less than a megabyte and a half', () => {
    expect(patient.bytes + furnitureModel().bytes).toBeLessThan(1_500_000)
  })

  it.each(['vv', 'va'] as const)(
    'anchors every %s access site on skin that the drape leaves open',
    async (mode) => {
      const layout = buildCircuitLayout(mode)
      const skin = await partVertices(patient, 'patient_skin')
      const drape = await partVertices(patient, 'sterile_drape')
      const sites = [layout.drainageSite.position, layout.returnSite.position]
      if (layout.dpc) sites.push(layout.dpc.getPointAt(0))
      for (const site of sites) {
        const local = toLocal(site)
        const height = heightNear(skin, local.x, local.z, 0.02)
        expect(local.y - height).toBeGreaterThan(-0.004)
        expect(local.y - height).toBeLessThan(0.012)
        expect(heightNear(drape, local.x, local.z, 0.012)).toBe(-Infinity)
      }
    },
  )

  it('runs the VA perfusion catheter from below the arterial cannula to that cannula', async () => {
    const layout = buildCircuitLayout('va')
    const start = toLocal(layout.dpc!.getPointAt(0))
    const artery = toLocal(layout.returnInsertion)
    expect(start.z).toBeGreaterThan(artery.z + 0.04)
    // It is fed by the return cannula: its far end lies on that cannula.
    const end = layout.dpc!.getPointAt(1)
    const gap = Math.min(
      ...layout.returnCannula.getSpacedPoints(200).map((point) => point.distanceTo(end)),
    )
    expect(gap).toBeLessThan(TUBE_RADII.cannulaWall)
  })

  it.each(['vv', 'va'] as const)(
    'lays the %s cannulas over the bedclothes, never through them',
    async (mode) => {
      const layout = buildCircuitLayout(mode)
      const cloth = [
        ...(await partVertices(patient, 'sterile_drape')),
        ...(await partVertices(patient, 'blanket')),
      ]
      const curves = [layout.drainageCannula, layout.returnCannula, layout.dpc]
      for (const curve of curves) {
        for (const point of curve?.getSpacedPoints(48) ?? []) {
          const local = toLocal(point)
          const height = heightNear(cloth, local.x, local.z, 0.008)
          if (height === -Infinity) continue // over an opening, or past the edge of the bed
          expect(local.y).toBeGreaterThan(height)
          expect(local.y - height).toBeLessThan(0.5)
        }
      }
    },
  )
})

describe('the B7 HLS module and sweep-gas blender', () => {
  it('oxygenator ships the procedural HLS material set', () => {
    const doc = readGlb('oxygenator.glb')
    const names = (doc.json.materials ?? []).map((material) => material.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'hls_clear_housing',
        'hls_fiber_bundle',
        'hls_red',
        'hls_label_white',
        'hls_stopcock_blue',
      ]),
    )
  })

  it('blender stands pole-height on the floor with its outlet inside its bounds', () => {
    const { min, max } = positionBounds(readGlb('sweep-gas-blender.glb'))
    // Standing asset: base at y~0, pole ~1.4 m tall.
    expect(min[1]).toBeGreaterThan(-0.05)
    expect(min[1]).toBeLessThan(0.02)
    expect(max[1]).toBeGreaterThan(1.2)
    expect(max[1]).toBeLessThan(1.6)
    // The sweep line's origin (BLENDER_OUTLET_LOCAL) must be a point ON the
    // asset, not floating beside it.
    const [ox, oy, oz] = BLENDER_OUTLET_LOCAL
    expect(ox).toBeGreaterThan(min[0] - 0.01)
    expect(ox).toBeLessThan(max[0] + 0.01)
    expect(oy).toBeGreaterThan(min[1])
    expect(oy).toBeLessThan(max[1])
    expect(oz).toBeGreaterThan(min[2] - 0.01)
    expect(oz).toBeLessThan(max[2] + 0.01)
  })
})

describe('the B7 console and clamp', () => {
  it('console ships its seven named materials and no textures', () => {
    const doc = readGlb('cardiohelp-console.glb')
    const names = (doc.json.materials ?? []).map((material) => material.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'console_body',
        'console_cage',
        'console_metal',
        'console_screen',
        'console_panel',
        'console_knob',
        'console_red',
      ]),
    )
    expect(doc.json.images ?? []).toHaveLength(0)
  })

  it('clamp jaws span the circuit tubing they clamp', () => {
    // The previous clamp's 0.048 m jaw span could not straddle the 0.08 m
    // tube OD, so the instrument hovered beside the tube it claimed to close.
    const { min, max } = positionBounds(readGlb('circuit-clamp.glb'))
    const jawSpan = max[1] - min[1]
    expect(jawSpan).toBeGreaterThan(TUBE_RADII.circuitWall * 2)
  })
})

describe('anchor helpers stay consistent', () => {
  it('patientWorldPoint round-trips the anchor frame used by the contracts', () => {
    const world = patientWorldPoint(0.1, 0.2, 0.3)
    expect((world.x - PATIENT_POSITION[0]) / PATIENT_SCALE).toBeCloseTo(0.1, 6)
    expect((world.y - PATIENT_POSITION[1]) / PATIENT_SCALE).toBeCloseTo(0.2, 6)
    expect((world.z - PATIENT_POSITION[2]) / PATIENT_SCALE).toBeCloseTo(0.3, 6)
  })
})
