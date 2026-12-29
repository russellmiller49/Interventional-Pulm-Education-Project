/** @jest-environment node */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createDecoderModule } from 'draco3d'

import { marginCases } from '../content/marginCases'
import { fissure, pleura, sampleVolume, type SiteId, SITES, VOLUME_BYTES } from '../engine/block'
import { type Lesion, lesionAt } from '../engine/lesion'
import { edgeDistance, lesionSurface, marginOf, PER_MM, zoneSpan } from '../engine/margin'
import { axisTo, plannedAt, routeTo } from '../engine/route'
import {
  type Application,
  decodeTemperature,
  EDGE,
  encodeTemperature,
  type Energy,
  type Flow,
  solveZone,
} from '../engine/solver'
import { measure, surfaceOf } from '../engine/surface'

const assets = path.join(process.cwd(), 'public/peripheral-ablation/block/v1')
const volume = {
  data: new Uint8Array(gunzipSync(readFileSync(path.join(assets, 'volume.bin.gz')))),
}

interface Shot {
  energy?: Energy
  dose?: number
  boosted?: boolean
  along?: number
  offset?: [number, number, number]
}

const solved = new Map<string, ReturnType<typeof run>>()
function run(site: SiteId, shots: Shot[], flow: Flow, shape: Partial<Lesion>) {
  const lesion = lesionAt(site, shape)
  const applications: Application[] = shots.map(
    ({ energy = 'mwa', dose = 0.5, along = 0, offset, boosted }) => {
      const at = plannedAt(site, energy, along, offset)
      return { energy, dose, boosted, at, axis: axisTo(site, at) }
    },
  )
  const zone = solveZone(volume, { lesion, flow }, applications)
  const last = zone.injury.at(-1)!
  const { at, axis } = applications.at(-1)!
  const edge = edgeDistance(last)
  return {
    zone,
    lesion,
    edge,
    size: measure(last, EDGE).volume,
    span: zoneSpan(edge, at, axis),
    margin: marginOf(lesion, edge),
  }
}
/** Solves once per plan; the tests below share the results. */
function treat(
  site: SiteId,
  shots: Shot[],
  flow: Flow = 'usual',
  shape: Partial<Lesion> = {},
): ReturnType<typeof run> {
  const key = JSON.stringify([site, shots, flow, shape])
  if (!solved.has(key)) solved.set(key, run(site, shots, flow, shape))
  return solved.get(key)!
}

describe('the block of lung', () => {
  it('has the size that the page expects', () => {
    expect(volume.data).toHaveLength(VOLUME_BYTES)
  })

  it('draws airways and vessels where the scan and the heat calculation have them', async () => {
    const file = readFileSync(path.join(assets, 'block.glb'))
    const length = file.readUInt32LE(12)
    const json = JSON.parse(file.subarray(20, 20 + length).toString('utf8'))
    const binary = file.subarray(20 + length + 8)
    const draco = await createDecoderModule({})
    for (const [channel, name] of (['airway', 'artery', 'vein'] as const).entries()) {
      const node = json.nodes.find((item: { name: string }) => item.name === name)
      const packed = json.meshes[node.mesh].primitives[0].extensions.KHR_draco_mesh_compression
      const view = json.bufferViews[packed.bufferView]
      const start = view.byteOffset ?? 0
      const buffer = new draco.DecoderBuffer()
      buffer.Init(Int8Array.from(binary.subarray(start, start + view.byteLength)), view.byteLength)
      const decoder = new draco.Decoder()
      const mesh = new draco.Mesh()
      expect(decoder.DecodeBufferToMesh(buffer, mesh).ok()).toBe(true)
      const values = new draco.DracoFloat32Array()
      decoder.GetAttributeFloatForAllPoints(
        mesh,
        decoder.GetAttributeByUniqueId(mesh, packed.attributes.POSITION),
        values,
      )
      // Meters in the file, millimeters in the volume. Skip the cut ends and the trimmed pleura.
      const gaps: number[] = []
      for (let i = 0; i < mesh.num_points(); i += 40) {
        const [x, y, z] = [0, 1, 2].map((k) => values.GetValue(i * 3 + k) * 1000)
        if (pleura(x, y, z) > -2 || Math.abs(x) > 36 || Math.abs(y) > 32 || Math.abs(z) > 28)
          continue
        gaps.push(Math.abs(sampleVolume(volume, channel as 0 | 1 | 2, x, y, z)))
      }
      gaps.sort((a, b) => a - b)
      expect(gaps.length).toBeGreaterThan(300)
      // The outside of a bronchus stands off its lumen by up to 1 mm of wall.
      expect(gaps[Math.floor(gaps.length * 0.95)]).toBeLessThan(name === 'airway' ? 1.2 : 0.6)
    }
  })

  it('keeps every tumor inside the lung and leads a tool from an airway to it', () => {
    for (const site of Object.keys(SITES) as SiteId[]) {
      const [x, y, z] = SITES[site].centre
      expect(pleura(x, y, z)).toBeLessThan(0)
      expect(fissure(x, y, z)).toBeLessThan(0)
      const [a, b, c] = SITES[site].entry
      expect(sampleVolume(volume, 0, a, b, c)).toBeLessThan(1.5)
      const route = routeTo(site, plannedAt(site, 'mwa'))
      expect(route).toBeDefined()
    }
  })
})

describe('the zone', () => {
  it.each(['mwa', 'rfa', 'cryo', 'pef'] as const)('only grows during %s', (energy) => {
    const { zone } = treat('clear', [{ energy, boosted: energy !== 'pef' }])
    const sizes = zone.injury.map((frame) => measure(frame, EDGE).volume)
    for (let i = 1; i < sizes.length; i += 1)
      expect(sizes[i]).toBeGreaterThanOrEqual(sizes[i - 1] - 1e-6)
    expect(sizes.at(-1)).toBeGreaterThan(0.3)
    expect(zone.times).toEqual([...zone.times].sort((a, b) => a - b))
  })

  it('gains less and less with more microwave time', () => {
    const [short, middle, long] = [0, 0.5, 1].map((dose) => treat('clear', [{ dose }]).span.short)
    expect(middle).toBeGreaterThan(short)
    expect(long).toBeGreaterThan(middle)
    expect(long - middle).toBeLessThan(middle - short)
  })

  it('stays near the sizes that were measured', () => {
    const microwave = treat('clear', [{ dose: 1 }]).span
    // A maker's table reads 42 x 35 mm; patients' zones averaged 21% less in volume.
    expect(microwave.long).toBeGreaterThan(34)
    expect(microwave.long).toBeLessThan(43)
    expect(microwave.short).toBeGreaterThan(29)
    expect(microwave.short).toBeLessThan(38)
    const saline = treat('clear', [{ energy: 'rfa', dose: 2 / 3, boosted: true }]).span
    expect(saline.short).toBeGreaterThan(20)
    expect(saline.long).toBeLessThan(33)
    const field = treat('clear', [{ energy: 'pef' }]).span
    expect(Math.abs(field.long - 14)).toBeLessThan(2)
    expect(Math.abs(field.short - 11)).toBeLessThan(2)
  })

  it('stops short when a dry radiofrequency tip chars, and goes on with saline', () => {
    const dry = treat('clear', [{ energy: 'rfa' }])
    const wet = treat('clear', [{ energy: 'rfa', boosted: true }])
    expect(wet.size).toBeGreaterThan(dry.size * 1.3)
    expect(Math.max(...dry.zone.impedance)).toBeGreaterThan(Math.max(...wet.zone.impedance))
    expect(Math.min(...dry.zone.power)).toBeLessThan(Math.min(...wet.zone.power))
  })

  it('is cooled by blood flow with heat, and not with pulsed field', () => {
    for (const energy of ['mwa', 'rfa'] as const) {
      const shot = { energy, boosted: energy === 'rfa' }
      const [blocked, usual, high] = (['blocked', 'usual', 'high'] as const).map(
        (flow) => treat('clear', [shot], flow).size,
      )
      expect(blocked).toBeGreaterThan(usual)
      expect(usual).toBeGreaterThan(high)
    }
    const field = (['blocked', 'high'] as const).map(
      (flow) => treat('clear', [{ energy: 'pef' }], flow).size,
    )
    expect(field[0]).toBeCloseTo(field[1], 5)
  })

  it('is dented beside an artery: the thin side faces the vessel', () => {
    const { margin, edge } = treat('vessel', [{}])
    expect(margin.side).toBe('posterior')
    expect(margin.least).toBeLessThan(4)
    expect(margin.least).toBeLessThan(treat('clear', [{}]).margin.least)
    // The wall of the artery survives: its center is outside the dead zone.
    const [x, y, z] = SITES.vessel.centre
    let deepest = { d: 9, at: [0, 0, 0] }
    for (let dx = -8; dx <= 8; dx += 0.5)
      for (let dy = -8; dy <= 8; dy += 0.5)
        for (let dz = -16; dz <= -8; dz += 0.5) {
          const d = sampleVolume(volume, 1, x + dx, y + dy, z + dz)
          if (d < deepest.d) deepest = { d, at: [x + dx, y + dy, z + dz] }
        }
    expect(deepest.d).toBeLessThan(-1)
    const alive = marginOf(
      { centre: deepest.at as [number, number, number], radius: 0.3, shape: 'round' } as Lesion,
      edge,
    )
    expect(alive.covered).toBeLessThan(0.5)
  })

  it('keeps the lethal cold inside the ice', () => {
    const { zone } = treat('clear', [{ energy: 'cryo', boosted: true }])
    const cold = zone.heat.reduce((a, b) =>
      measure(
        a.map((v) => 255 - v),
        255 - encodeTemperature(0),
      ).volume >
      measure(
        b.map((v) => 255 - v),
        255 - encodeTemperature(0),
      ).volume
        ? a
        : b,
    )
    const inside = (limit: number) =>
      measure(
        cold.map((v) => 255 - v),
        255 - encodeTemperature(limit),
      ).volume
    expect(inside(0)).toBeGreaterThan(inside(-20) * 1.5)
    expect(inside(-20)).toBeGreaterThan(inside(-40))
    const across = (ml: number) => Math.cbrt((ml * 1000 * 6) / Math.PI) / 2
    const gap = across(inside(0)) - across(inside(-20))
    expect(gap).toBeGreaterThan(2)
    expect(gap).toBeLessThan(7)
    expect(decodeTemperature(encodeTemperature(37))).toBeCloseTo(37, 0)
  })
})

describe('the margin', () => {
  it('is the shortest distance from the tumor to the edge of the zone, on the drawn surface', () => {
    const { zone, edge, lesion, margin } = treat('clear', [{}])
    const { position } = surfaceOf(zone.injury.at(-1)!, EDGE)
    let least = Infinity
    for (const [x, y, z] of lesionSurface(lesion))
      for (let i = 0; i < position.length; i += 3)
        least = Math.min(
          least,
          Math.hypot(position[i] - x, position[i + 1] - y, position[i + 2] - z),
        )
    expect(Math.abs(least - margin.least)).toBeLessThan(1)
    expect(margin.covered).toBe(1)
    expect(edge.length).toBe(zone.injury[0].length)
    expect(PER_MM).toBeGreaterThan(0)
  })

  it.each(marginCases.map((item) => [item.id, item] as const))(
    'of patient %s is thin where the lesson says, and the best move is the best',
    (_, { site, radius, shape, first, thin, moves, best }) => {
      const form = { ...(radius && { radius }), ...(shape && { shape }) }
      const before = treat(site, [first], 'usual', form).margin
      expect(before.side).toBe(thin)
      expect(before.least).toBeLessThan(5)
      const after = Object.fromEntries(
        moves.map(({ id, shot }) => [
          id,
          shot ? treat(site, [first, shot], 'usual', form).margin.least : before.least,
        ]),
      )
      if (best === 'stop') {
        // Nothing helps beside the artery.
        for (const least of Object.values(after)) expect(least).toBeLessThan(before.least + 1)
      } else {
        expect(after[best]).toBeGreaterThanOrEqual(5)
        for (const [id, least] of Object.entries(after))
          if (id !== best) expect(least).toBeLessThan(5)
      }
    },
  )
})
