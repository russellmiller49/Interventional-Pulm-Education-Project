import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Lab } from '@/features/ebus-guided/content/types'
import type { EbusObservation } from '@/lib/ebus-guided-bridge'
import { challengeBySlug, type Challenge } from '../../catalog'
import Find4l from './index'
import { patients, type Find4lVariant } from './logic'
import { play, scanner } from './scan'

/*
 * The challenge around the workbench, with the workbench replaced by a stand-in that records its
 * props: the EBUS embed is a separate build, so the iframe itself is not exercised here.
 */
type BenchProps = {
  lab: Lab
  locked: boolean
  reveal: boolean
  sessionId: string
  onObservation: (observation: EbusObservation) => void
}
let bench: BenchProps
jest.mock('@/features/ebus-guided/components/Workbench', () => ({
  Workbench: (props: BenchProps) => {
    bench = props
    return <section data-mock-workbench />
  },
}))

// The debrief scrolls itself into view; jsdom has no layout to scroll.
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})
afterEach(cleanup)

const item = challengeBySlug('left-paratracheal') as Challenge

function open(variant: Find4lVariant) {
  const track = jest.fn()
  render(<Find4l item={item} locale="en" variant={variant} track={track} />)
  return track
}

function scanExpertPath(variant: Find4lVariant) {
  const patient = patients[variant]
  const observations = play(scanner(patient.lesson, bench.lab.initialRoll!), patient.expertScript)
  act(() => observations.forEach((observation) => bench.onObservation(observation)))
}

it('runs the course lab, holds the image on Continue, asks, then debriefs', () => {
  const track = open('case-1')
  expect(bench.lab).toBe(patients['case-1'].lab)
  expect(bench).toMatchObject({ locked: false, reveal: false })
  // Nothing to continue with until the image has appeared.
  expect(screen.queryByRole('button', { name: 'Continue with this image' })).toBeNull()
  scanExpertPath('case-1')
  expect(document.querySelectorAll('[data-done="true"]')).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: 'Continue with this image' }))
  expect(bench.locked).toBe(true)
  expect(screen.queryByRole('button', { name: 'Continue with this image' })).toBeNull()
  fireEvent.click(
    screen.getByRole('button', { name: 'The upper rim of the left main pulmonary artery' }),
  )
  expect(screen.getByRole('heading', { name: /^Done in/ })).toBeTruthy()
  expect(screen.getByText('4 of 4 as an expert would do them.')).toBeTruthy()
  expect(track).toHaveBeenCalledWith('explanation')
  // The finished image can be read with its labels.
  expect(bench).toMatchObject({ locked: true, reveal: true })
})

it('says why Continue is refused, and keeps going', () => {
  open('case-3')
  const patient = patients['case-3']
  act(() => play(scanner(patient.lesson, 85), [{ turnTo: 10 }]).forEach(bench.onObservation))
  fireEvent.click(screen.getByRole('button', { name: 'Continue with this image' }))
  expect(
    screen.getByText('Find the aortic arch on the ultrasound image and click it first.'),
  ).toBeTruthy()
  expect(bench.locked).toBe(false)
})

it('opens the turned-away patient at the other end of the rotation', () => {
  open('case-2')
  expect(bench.lab.initialRoll).toBe(-85)
  expect(bench.lab.presetKey).toBe(patients['case-1'].lab.presetKey)
})

it('shows the expert path on request and stops', () => {
  open('case-2')
  fireEvent.click(screen.getByRole('button', { name: 'Show me the expert path' }))
  expect(screen.getByRole('heading', { name: 'The expert path' })).toBeTruthy()
  expect(bench).toMatchObject({ locked: true, reveal: true })
})
