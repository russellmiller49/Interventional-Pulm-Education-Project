import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Point3 } from '@/features/peripheral-imaging/lib/physics'
import { challengeBySlug, type Challenge } from '../../catalog'
import ToolInLesion from './index'
import {
  CONTROLS,
  PLANE_KEYS,
  RELATIONS,
  SHIFT_LABELS,
  patients,
  windowPlanes,
  type PlaneKey,
  type ToolVariant,
} from './logic'
import meta from './meta'

// The projection and the 3D view are WebGL, the tomosynthesis planes are decoded from an image:
// each is replaced at its boundary by a stand-in that prints what it was asked to show. The thin
// planes are the course's own, over a CT canvas that jsdom leaves blank.
jest.mock('@/features/peripheral-imaging/components/suite/Monitor', () => ({
  Monitor: (props: { pose: { orbit: number }; showTool: boolean; catheter: readonly Point3[] }) => (
    <div
      data-monitor
      data-orbit={props.pose.orbit}
      data-own-tool={String(props.showTool)}
      data-tip={props.catheter[1].join(',')}
    />
  ),
}))
jest.mock('@/features/peripheral-imaging/components/DTSView', () => ({
  DTSImage: (props: { sweep: number; plane: number }) => (
    <div data-dts data-arc={props.sweep} data-depth={props.plane} />
  ),
}))
jest.mock('@/features/peripheral-imaging/components/CTSlice', () => ({ CTSlice: () => null }))
jest.mock('@/features/peripheral-imaging/components/Scene3D', () => ({
  SamplingScene3D: (props: { tip: Point3 }) => <div data-scene data-tip={props.tip.join(',')} />,
}))

// jsdom has no layout: the debrief scrolls itself into view.
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})
afterEach(cleanup)

const item = challengeBySlug('tool-in-lesion') as Challenge
const variants = [...meta.variants] as ToolVariant[]
const REFUSED =
  /\b(simulat\w*|model\w*|authored|preset|synthetic|engine|reducer|seed|state|score|points?|grade|pass|mastery|exam|quiz|competency|correct|incorrect|wrong)\b/i

const open = (variant: ToolVariant) => {
  const track = jest.fn()
  render(<ToolInLesion item={item} locale="en" variant={variant} track={track} />)
  return track
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const set = (label: string, value: number) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value: String(value) } })
const task = (id: string) => document.querySelector<HTMLElement>(`[data-task="${id}"]`)!
const page = () => document.body.textContent ?? ''
const planesTo = (tip: Point3) => {
  const planes = windowPlanes(tip)
  PLANE_KEYS.forEach((key: PlaneKey) => set(CONTROLS[key].label, planes[key]))
}
const callText = (variant: ToolVariant) =>
  RELATIONS.find((relation) => relation.id === patients[variant].relation)!.text

function look(variant: ToolVariant) {
  set(CONTROLS.orbit.label, 60)
  set(CONTROLS.orbit.label, -60)
  if (patients[variant].first === 'dts') {
    press('Tomosynthesis')
    set(CONTROLS.arc.label, 60)
    set(CONTROLS.dtsPlane.label, -18)
    press('Needle is sharpest here')
    set(CONTROLS.dtsPlane.label, 0)
    press('Nodule is sharpest here')
  } else {
    press('Cone-beam CT')
    press('Take a cone-beam spin')
    press('Thick slab: on')
    planesTo(patients[variant].tip)
  }
}

it.each(variants)('%s: works the expert path with the controls on screen', (variant) => {
  const patient = patients[variant]
  const track = open(variant)
  expect(document.querySelectorAll('[data-done="true"]')).toHaveLength(0)
  expect(page()).not.toMatch(REFUSED)
  // The needle on the projection is this patient's, not the course's own.
  expect(document.querySelector<HTMLElement>('[data-monitor]')!.dataset.ownTool).toBe('false')
  look(variant)
  expect(task('obliques').dataset.done).toBe('true')
  expect(task('depth').dataset.done).toBe('true')
  // Nothing says where the needle lies, and nothing moves it, before the call.
  expect(document.querySelector('[data-tool-redirect]')).toBeNull()
  expect(page()).not.toContain(patient.reading)
  press(callText(variant))

  // The needle can be moved from the view the call was made on.
  if (patient.move.some(Boolean))
    SHIFT_LABELS.forEach((label, axis) => set(label, patient.move[axis]))
  press('Cone-beam CT')
  if (patient.move.some(Boolean)) press(/^Take a/)
  if (screen.queryByRole('button', { name: 'Thick slab: on' })) press('Thick slab: on')
  const end = patient.tip.map((n, axis) => n + patient.move[axis]) as Point3
  planesTo(end)
  expect(page()).not.toMatch(REFUSED)
  press('Record: window in the nodule')

  expect(screen.getByRole('heading', { name: /^Done in/ })).toBeTruthy()
  expect(screen.getByText('6 of 6 as an expert would do them.')).toBeTruthy()
  expect(track).toHaveBeenCalledWith('explanation')
  expect(page()).not.toMatch(REFUSED)
  const scene = () => document.querySelector<HTMLElement>('[data-scene]')!.dataset.tip
  expect(scene()).toBe(end.join(','))
  press('As it was found')
  expect(scene()).toBe(patient.tip.join(','))
})

it.each(variants)('%s: shows the expert path at once, on request', (variant) => {
  open(variant)
  press('Show me the expert path')
  expect(screen.getByRole('heading', { name: 'The expert path' })).toBeTruthy()
  expect(document.querySelectorAll('[data-challenge-debrief] ol li').length).toBeGreaterThan(3)
  expect(document.querySelectorAll('[data-debrief-row]')).toHaveLength(0)
  expect(page()).not.toMatch(REFUSED)
})

it('gives nothing away in the opening text', () => {
  for (const variant of variants) {
    const said = patients[variant].brief.join(' ')
    expect(said).not.toMatch(/\b(behind the nodule|in front of|short of|inside the nodule)\b/)
  }
})

it('moves the needle on fluoroscopy at once, and on the planes only with a new spin', () => {
  open('case-3')
  look('case-3')
  press(callText('case-3'))
  const tip = () => document.querySelector<HTMLElement>('[data-monitor]')!.dataset.tip
  const before = tip()
  const sagittal = () => document.querySelector('[data-plane="axial"] svg')!.innerHTML
  const drawn = sagittal()
  set(SHIFT_LABELS[0], 14)
  expect(tip()).not.toBe(before)
  expect(sagittal()).toBe(drawn)
  expect(document.querySelector('[data-tool-stale]')).not.toBeNull()
  press('Record: window in the nodule')
  expect(page()).toContain('The needle has moved since that spin.')
  press('Take a new spin')
  expect(document.querySelector('[data-tool-stale]')).toBeNull()
  expect(sagittal()).not.toBe(drawn)
})

it('keeps the spin for after the call where tomosynthesis comes first', () => {
  open('case-1')
  press('Cone-beam CT')
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Take a cone-beam spin' }).disabled,
  ).toBe(true)
})

it('starts over from nothing', () => {
  open('case-2')
  look('case-2')
  press('Show me the expert path')
  press('Start over')
  expect(document.querySelectorAll('[data-done="true"]')).toHaveLength(0)
  expect(document.querySelector<HTMLElement>('[data-monitor]')!.dataset.orbit).toBe('0')
})
