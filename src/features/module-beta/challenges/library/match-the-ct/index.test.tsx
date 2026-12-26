import fs from 'fs'
import path from 'path'
import { useLayoutEffect } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { AirwayAnatomyEmbedOptions } from '@/components/airway-anatomy/AirwayAnatomyModule'
import { deriveScopeLocation } from '@/lib/airway-anatomy/scope-location'
import { sampleEdgePose } from '@/lib/airway-anatomy/scope-state'
import type {
  AirwayAnatomyCaseManifest,
  AirwayGraph,
  CenterlineLabels,
  CtPreviewAsset,
  ScopePoseSnapshot,
  Vec3,
} from '@/lib/airway-anatomy/types'
import { makeSlicePlane, patientToSlicePixel, type SliceAxis } from '@/lib/bronchoscopy-core/ct'
import type { OpticalFrame } from '@/lib/bronchoscopy-core/frame'
import { challengeBySlug, type Challenge } from '../../catalog'
import MatchTheCt from './index'
import { patients, type MatchVariant } from './logic'
import meta from './meta'

let embed: AirwayAnatomyEmbedOptions = {}
// jsdom has no WebGL or workers: the module is a stub that keeps the options it is handed, and
// its CT reslicer returns the module's real slice planes with blank pixels.
jest.mock('next/dynamic', () => () => {
  function ModuleStub(props: { embed: AirwayAnatomyEmbedOptions }) {
    useLayoutEffect(() => {
      embed = props.embed
    }, [props.embed])
    return <div data-module-stub={props.embed.branchLabels} />
  }
  return ModuleStub
})
jest.mock('@/components/airway-anatomy/LinkedCtWorkspace', () => {
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    useLinkedCt: (ct: CtPreviewAsset, _volume: Int16Array, frame: OpticalFrame) => {
      const [zoom, setZoom] = React.useState(1)
      const [axis, setAxis] = React.useState<SliceAxis>('axial')
      const [offset, setOffset] = React.useState(0)
      const result = React.useMemo(
        () => ({
          images: (['axial', 'coronal', 'sagittal'] as const).map((entry) => {
            const by = entry === axis ? offset : 0
            const plane = makeSlicePlane(ct, entry, frame, zoom, [0, 0], by)
            return { plane, rgba: new Uint8ClampedArray(4) }
          }),
        }),
        [ct, frame, zoom, axis, offset],
      )
      return { result, error: null, setZoom, setAxis, setOffset }
    },
  }
})

const file = (name: string) => path.join(process.cwd(), 'public/airway-anatomy/case-001', name)
const read = <T,>(name: string) => JSON.parse(fs.readFileSync(file(name), 'utf8')) as T
const manifest = read<AirwayAnatomyCaseManifest>('case_manifest.json')
const graph = read<AirwayGraph>('metadata/airway_graph.json')
const labels = read<CenterlineLabels>('metadata/centerline_labels.json')
const edgeOf = (id: number) => graph.edges.find((edge) => edge.id === id)!

const BOX = 400
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
  HTMLCanvasElement.prototype.getContext = jest.fn(() => null) as never
  HTMLCanvasElement.prototype.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: BOX, height: BOX }) as DOMRect
  global.fetch = jest.fn(async (url: string) => ({
    ok: true,
    json: async () => (url.endsWith('case_manifest.json') ? manifest : null),
    arrayBuffer: async () => new ArrayBuffer(8),
  })) as never
})

const item = challengeBySlug('match-the-ct') as Challenge
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i
const segmentCode = /\b[RL]B\d/

/** The module reports where the tip is, as it does while the learner drives. */
function putTip(edgeId: number, distanceMm: number): Vec3 {
  const edge = edgeOf(edgeId)
  const tipLps = sampleEdgePose(edge, distanceMm).point
  const pose = { edgeId, distanceMm, edgeLengthMm: edge.lengthMm, tipLps } as ScopePoseSnapshot
  act(() => {
    embed.onLocationChange?.(deriveScopeLocation(graph, labels, pose, false))
    embed.onPoseChange?.(pose)
  })
  return tipLps
}
async function open(variant: MatchVariant, track = jest.fn()) {
  const view = render(<MatchTheCt item={item} locale="en" variant={variant} track={track} />)
  await screen.findByLabelText('CT slice')
  act(() => embed.onCaseLoaded?.({ graph, labels }))
  const { edgeId, distanceMm } = patients[variant].start
  const tip = putTip(edgeId, distanceMm)
  return { ...view, tip }
}
/** Turns the axial CT to a point, clicks it and marks it as the tip. */
function markAt(container: HTMLElement, at: Vec3) {
  const { originLps, spacingXyzMm } = manifest.ct
  const slice = Math.round((at[2] - originLps[2]) / spacingXyzMm[2])
  fireEvent.click(screen.getByRole('button', { name: 'Axial' }))
  fireEvent.change(screen.getByLabelText('CT slice'), { target: { value: String(slice) } })
  const variant = container.querySelector<HTMLElement>('[data-match-challenge]')!.dataset
    .matchChallenge as MatchVariant
  const frame: OpticalFrame = {
    position: patients[variant].crosshair,
    forward: [0, 0, -1],
    up: [0, -1, 0],
    right: [-1, 0, 0],
  }
  const plane = makeSlicePlane(manifest.ct, 'axial', frame, 2)
  const pixel = patientToSlicePixel(plane, at)
  fireEvent.click(container.querySelector('canvas')!, {
    clientX: (pixel.x / (plane.width - 1)) * BOX,
    clientY: (pixel.y / (plane.height - 1)) * BOX,
  })
  fireEvent.click(screen.getByRole('button', { name: 'The tip is here' }))
}
const done = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('[data-task][data-done="true"]')].map(
    (task) => task.dataset.task,
  )

it.each(meta.variants)('%s opens with nothing done, no names and no answer', async (variant) => {
  const { container } = await open(variant)
  expect(done(container)).toEqual([])
  expect(container.textContent).not.toMatch(refused)
  expect(container.innerHTML).not.toMatch(segmentCode)
  expect(embed).toMatchObject({
    branchLabels: 'hidden',
    showLocation: false,
    chrome: { ct: false, tree: false },
    target: null,
  })
  expect(screen.getByRole('button', { name: 'The tip is here' })).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'The tip is at the crosshair' })).toBeNull()
})

it.each(meta.variants)('%s: the expert path on screen meets every row', async (variant) => {
  const { container, tip } = await open(variant)
  const { parentEdges, targetEdge, target } = patients[variant]
  markAt(container, tip)
  expect(done(container)).toEqual(['mark-start'])
  markAt(container, putTip(parentEdges[0], 10))
  expect(done(container)).toEqual(['mark-start', 'mark-parent'])
  expect(container.innerHTML).not.toMatch(segmentCode)
  putTip(targetEdge, edgeOf(targetEdge).lengthMm / 2)
  fireEvent.click(screen.getByRole('button', { name: 'The tip is at the crosshair' }))
  expect(done(container)).toEqual(['mark-start', 'mark-parent', 'arrive'])
  fireEvent.click(container.querySelector(`[data-segment="${target}"]`)!)
  expect(screen.getByText('5 of 5 as an expert would do them.')).toBeInTheDocument()
  expect(container.textContent).not.toMatch(refused)
  expect(embed).toMatchObject({ branchLabels: 'shown', chrome: { ct: false, tree: true } })
  fireEvent.click(screen.getByRole('button', { name: 'Take the CT to the tip' }))
})

it.each(meta.variants)('%s: the expert path is there from the start', async (variant) => {
  const track = jest.fn()
  const { container } = await open(variant, track)
  fireEvent.click(screen.getByRole('button', { name: 'Show me the expert path' }))
  expect(screen.getByRole('heading', { name: 'The expert path' })).toBeInTheDocument()
  expect(container.textContent).toContain(`The segment is ${patients[variant].target}.`)
  expect(container.textContent).not.toMatch(refused)
  expect(track).toHaveBeenCalledWith('explanation')
})

it('answers a mark away from the tip, names one try only, and starts over clean', async () => {
  const { container, tip } = await open('case-1')
  markAt(container, patients['case-1'].crosshair)
  expect(done(container)).toEqual([])
  expect(container.textContent).toContain('The tip is not there.')
  markAt(container, tip)
  putTip(3, 5)
  markAt(container, putTip(9, 15))
  putTip(18, 6)
  fireEvent.click(screen.getByRole('button', { name: 'The tip is at the crosshair' }))
  expect(container.textContent).toContain('The tip is not in the marked bronchus.')
  putTip(9, 20)
  putTip(19, 6)
  fireEvent.click(screen.getByRole('button', { name: 'The tip is at the crosshair' }))
  fireEvent.click(container.querySelector('[data-segment="RB4"]')!)
  expect(container.textContent).toContain('1 of 5 as an expert would do them.')
  expect(container.textContent).toContain('You entered RUL, then RB4 on the way.')
  expect(container.textContent).not.toMatch(refused)
  const key = embed.start?.key
  fireEvent.click(screen.getByRole('button', { name: /start over|again/i }))
  expect(done(container)).toEqual([])
  expect(embed.start?.key).not.toBe(key)
  expect(embed.branchLabels).toBe('hidden')
})

it('places and moves the pin from the keyboard, and turns slices', async () => {
  const { container } = await open('case-1')
  const canvas = container.querySelector('canvas')!
  const pane = container.querySelector<HTMLElement>('[data-ct-pane]')!
  const slice = Number(pane.dataset.ctSlice)
  fireEvent.keyDown(canvas, { key: 'PageUp' })
  expect(Number(pane.dataset.ctSlice)).toBe(slice + 1)
  fireEvent.wheel(canvas, { deltaY: 100 })
  expect(Number(pane.dataset.ctSlice)).toBe(slice)
  fireEvent.keyDown(canvas, { key: 'ArrowLeft' })
  expect(screen.getByRole('button', { name: 'The tip is here' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Sagittal' }))
  expect(pane.dataset.ctPane).toBe('sagittal')
})
