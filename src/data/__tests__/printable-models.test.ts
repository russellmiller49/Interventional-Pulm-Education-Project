import { readFileSync } from 'node:fs'
import path from 'node:path'

import { anatomyModels } from '@/data/printable-models'

interface GlbJson {
  nodes: Array<{ name: string; extras: { segmentId: string; swatch: string } }>
}

function readGlbJson(url: string): GlbJson {
  const file = readFileSync(path.join(process.cwd(), 'public', url))
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as GlbJson
}

describe('anatomy viewer models', () => {
  it.each(anatomyModels.map((model) => [model.slug, model] as const))(
    '%s lists every structure in its GLB with the authored color',
    (_slug, model) => {
      const glb = model.downloads.find((download) => download.format === 'glb')
      expect(glb?.url).toMatch(/^\/anatomy-models\//)

      const authored = readGlbJson(glb!.url).nodes.map((node) => [
        node.extras.segmentId,
        node.extras.swatch,
      ])
      const registered = model.segments.map((segment) => [segment.id, segment.color])
      expect(registered.sort()).toEqual(authored.sort())
    },
  )

  it.each(anatomyModels.map((model) => [model.slug, model] as const))(
    '%s registers its CT through the shared patient-to-model transform',
    (_slug, model) => {
      expect(model.orientation?.rotation).toEqual([0, 0, 0])
      expect(model.volume?.patientToModelMatrix).toEqual([
        0.001, 0, 0, 0, 0, 0, 0.001, 0, 0, -0.001, 0, 0, 0, 0, 0, 1,
      ])
      expect(model.volume?.volumeCenterPatientMm).toHaveLength(3)
      expect(model.volume?.ctAlignment).toBeUndefined()
    },
  )
})
