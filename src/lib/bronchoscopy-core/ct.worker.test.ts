/** @jest-environment node */
import { makeSlicePlane, patientToVoxel, reslice, trilinear, type CtGeometry } from './ct'
import type { OpticalFrame } from './frame'

jest.mock('./compression', () => ({ decodeGzip: async (bytes: ArrayBuffer) => bytes }))

const BRICK = 16
const preview = {
  sizeXyz: [20, 20, 20],
  spacingXyzMm: [2, 2, 2],
  originLps: [0, 0, 0],
  directionLps: [1, 0, 0, 0, 1, 0, 0, 0, 1],
} as unknown as CtGeometry
const native = {
  baseUrl: '/bricks',
  brickSize: BRICK,
  sizeXyz: [40, 40, 40],
  spacingXyzMm: [1, 1, 1],
}
const full = { ...preview, ...native } as unknown as CtGeometry
const MISSING = '1-0-0'
const hu = (i: number, j: number, k: number) => ((i * 37 + j * 91 + k * 53) % 1400) - 1000
const coarse = (i: number, j: number, k: number) => hu(i * 2, j * 2, k * 2)

function brick(key: string) {
  const [x, y, z] = key.split('-').map((n) => Number(n) * BRICK)
  const [sx, sy, sz] = [x, y, z].map((n) => Math.min(BRICK, 40 - n))
  const out = new Int16Array(sx * sy * sz)
  for (let k = 0; k < sz; k += 1)
    for (let j = 0; j < sy; j += 1)
      for (let i = 0; i < sx; i += 1) out[(k * sy + j) * sx + i] = hu(x + i, y + j, z + k)
  return out.buffer
}

it('draws the native bricks where they have loaded and the preview where they have not', async () => {
  const frame: OpticalFrame = {
    position: [19.3, 18.7, 17.6],
    forward: [0, 0, -1],
    up: [0, -1, 0],
    right: [-1, 0, 0],
  }
  const planes = (['axial', 'coronal', 'sagittal'] as const).map((axis) =>
    makeSlicePlane(preview, axis, frame, 1, [0, 0], 0, 48),
  )
  const pictures: { images: { rgba: Uint8ClampedArray }[]; nativeRegions: number }[] = []
  const scope = { postMessage: (sent: never) => pictures.push(sent), onmessage: null as never }
  Object.assign(globalThis, {
    self: scope,
    fetch: async (url: string) => {
      const key = url.match(/(\d+-\d+-\d+)/)![1]
      return { ok: key !== MISSING, body: {}, arrayBuffer: async () => brick(key) }
    },
  })
  await import('./ct.worker')
  const send = scope.onmessage as unknown as (event: { data: unknown }) => void
  const volume = new Int16Array(20 ** 3).map((_, n) =>
    coarse(n % 20, Math.floor(n / 20) % 20, Math.floor(n / 400)),
  )
  send({ data: { type: 'init', geometry: preview, volume: volume.buffer, native } })
  send({ data: { type: 'render', id: 1, planes, low: -1000, high: 400, tip: frame.position } })
  for (let i = 0; i < 200 && pictures.length < 2; i += 1)
    await new Promise((resolve) => setTimeout(resolve, 10))

  const fromPreview = (p: [number, number, number]) =>
    trilinear(preview, patientToVoxel(preview, p), coarse)
  const fromBricks = (p: [number, number, number]) => {
    let missing = false
    const value = trilinear(full, patientToVoxel(full, p), (i, j, k) => {
      if ([i, j, k].map((n) => Math.floor(n / BRICK)).join('-') === MISSING) missing = true
      return hu(i, j, k)
    })
    return missing ? fromPreview(p) : value
  }
  expect(pictures).toHaveLength(2)
  expect(pictures[1].nativeRegions).toBeGreaterThan(8)
  planes.forEach((plane, index) => {
    expect(pictures[0].images[index].rgba).toEqual(reslice(plane, -1000, 400, fromPreview))
    expect(pictures[1].images[index].rgba).toEqual(reslice(plane, -1000, 400, fromBricks))
  })
})
