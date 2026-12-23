import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { StageRequest } from '@/features/eus-b-guided/components/Workbench'
import type { EusbObservation } from '@/lib/eus-b-guided-bridge'
import { challengeBySlug, type Challenge } from '../../catalog'
import LandmarksFromTheEsophagus from './index'
import meta from './meta'
import { patients, type EsophagusVariant } from './logic'
import { expertObservations, foundView, opened, shownView } from './scan'

/*
 * The challenge around the lab, with the lab replaced by a stand-in that records its props: the
 * EUS-B embed is a separate build, so the iframe itself is not exercised here.
 */
type BenchProps = {
  stage: StageRequest
  sessionId: string
  onObservation: (observation: EusbObservation) => void
}
let bench: BenchProps
jest.mock('@/features/eus-b-guided/components/Workbench', () => ({
  Workbench: (props: BenchProps) => {
    bench = props
    return <section data-mock-lab />
  },
}))

// The debrief scrolls itself into view; jsdom has no layout to scroll.
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})
afterEach(cleanup)

const item = challengeBySlug('landmarks-from-the-esophagus') as Challenge
const variants = [...meta.variants] as EsophagusVariant[]
const REFUSED =
  /\b(simulat\w*|model\w*|authored|preset|synthetic|engine|reducer|seed|state|score|points?|grade|pass|mastery|exam|quiz|competency|correct|incorrect|wrong)\b/i

function open(variant: EsophagusVariant) {
  const track = jest.fn()
  render(<LandmarksFromTheEsophagus item={item} locale="en" variant={variant} track={track} />)
  return track
}
const post = (...list: EusbObservation[]) =>
  act(() => list.forEach((observation) => bench.onObservation(observation)))
const goOn = () => fireEvent.click(screen.getByRole('button', { name: 'Continue with this image' }))
const done = () => document.querySelectorAll('[data-done="true"]').length
const page = () => document.body.textContent ?? ''

/** The expert path on screen, up to the question. */
function work(variant: EsophagusVariant) {
  for (const stage of patients[variant].stages) {
    expect(bench.stage).toMatchObject({ labId: stage.lab, phase: 'work', names: 'hidden' })
    post(...expertObservations(stage.lab))
    if (stage.kind === 'find') goOn()
  }
}

it.each(variants)('%s: works the expert path from the first image to the debrief', (variant) => {
  const track = open(variant)
  const { question } = patients[variant]
  expect(done()).toBe(0)
  expect(page()).not.toMatch(REFUSED)
  work(variant)
  expect(page()).not.toMatch(REFUSED)
  expect(document.querySelector('[data-esophagus-question]')).not.toBeNull()
  // Nothing names the landmarks' station until the answer is in.
  expect(bench.stage.names).toBe('hidden')
  const key = question.choices.find((choice) => choice.correct)!
  fireEvent.click(screen.getByRole('button', { name: key.text }))
  expect(screen.getByRole('heading', { name: /^Done in/ })).toBeTruthy()
  const rows = document.querySelectorAll('[data-debrief-row]').length
  expect(screen.getByText(`${rows} of ${rows} as an expert would do them.`)).toBeTruthy()
  expect(track).toHaveBeenCalledWith('explanation')
  expect(page()).not.toMatch(REFUSED)
  // The learner's own image, now labeled.
  const last = [...patients[variant].stages].reverse().find((stage) => stage.kind === 'find')!
  expect(bench.stage).toMatchObject({
    labId: last.lab,
    phase: 'review',
    names: 'shown',
    held: [foundView(last.lab).target!.foundAt],
  })
})

it.each(variants)('%s: shows the expert path at once, on request', (variant) => {
  open(variant)
  fireEvent.click(screen.getByRole('button', { name: 'Show me the expert path' }))
  expect(screen.getByRole('heading', { name: 'The expert path' })).toBeTruthy()
  expect(document.querySelectorAll('[data-challenge-debrief] ol li').length).toBeGreaterThan(2)
  expect(document.querySelectorAll('[data-debrief-row]')).toHaveLength(0)
  expect(bench.stage).toMatchObject({ phase: 'review', names: 'shown', held: undefined })
  expect(page()).not.toMatch(REFUSED)
})

it('offers no way on before a view is held, and a fresh start after one is shown', () => {
  open('case-1')
  const first = bench.sessionId
  expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull()
  post(opened('station-8-reach'), shownView('station-8-reach'))
  expect(screen.getByRole('button', { name: 'Continue with the view shown' })).toBeTruthy()
  // The lab's own text sends the learner to a button of exactly this name.
  fireEvent.click(screen.getByRole('button', { name: 'Start this task again' }))
  expect(bench.sessionId).not.toBe(first)
  expect(done()).toBe(0)
  post(opened('station-8-reach'), foundView('station-8-reach'))
  expect(screen.queryByRole('button', { name: 'Start this task again' })).toBeNull()
  goOn()
  expect(bench.stage.labId).toBe('station-8-landmarks')
})

it('asks the lab something new each time the stage changes', () => {
  open('case-2')
  const requests = new Set([`${bench.sessionId}:${bench.stage.request}`])
  for (const stage of patients['case-2'].stages) {
    post(...expertObservations(stage.lab))
    if (stage.kind === 'find') {
      goOn()
      requests.add(`${bench.sessionId}:${bench.stage.request}`)
    }
  }
  fireEvent.click(screen.getByRole('button', { name: 'Station 9' }))
  requests.add(`${bench.sessionId}:${bench.stage.request}`)
  expect(requests.size).toBe(4)
})

it('starts over from nothing', () => {
  open('case-3')
  work('case-3')
  fireEvent.click(document.querySelector('[data-choice="a"]')!)
  fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
  expect(done()).toBe(0)
  expect(bench.stage).toMatchObject({ labId: 'celiac-rotate', phase: 'work', names: 'hidden' })
})
