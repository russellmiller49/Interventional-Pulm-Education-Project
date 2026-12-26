import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ImagingSuitePaneProps } from '@/features/peripheral-imaging/components/suite/types'
import type { AirwayDrillCase } from '@/features/peripheral-imaging/lib/airwayDrill'
import { challengeBySlug, type Challenge } from '../../catalog'
import NoduleFromTheTip from './index'
import { positionsFor, withdrawalAnswer, WITHDRAWAL_LABELS } from './logic'

// The suite is WebGL; it is replaced at its boundary by a stand-in that prints what it was asked to
// show and turns the C-arm the way its obliquity slider does.
jest.mock('@/features/peripheral-imaging/components/suite/ImagingSuitePane', () => ({
  ImagingSuitePane: (props: ImagingSuitePaneProps) => (
    <div
      data-pane
      data-pane-independent={String(props.independent === true)}
      data-pane-airways={String(props.lab.values.airways)}
      data-pane-drill={String(props.lab.values.drillCase)}
      data-pane-orbit={String(props.lab.values.drillOrbit)}
      data-pane-controls={(props.view.controls ?? []).join(',')}
      data-pane-readouts={(props.view.readouts ?? []).join(',')}
    >
      {[-30, -12, 0, 30].map((angle) => (
        <button
          key={angle}
          type="button"
          onClick={() => props.onLabChange({ drillOrbit: angle })}
        >{`turn ${angle}`}</button>
      ))}
    </div>
  ),
}))
jest.mock('@/features/peripheral-imaging/components/figures/DrillAxialFigure', () => ({
  DrillAxialFigure: ({ entry }: { entry: AirwayDrillCase }) => <figure data-axial={entry.id} />,
}))

// jsdom has no layout: the debrief scrolls itself into view.
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})
afterEach(cleanup)

const item = challengeBySlug('nodule-from-the-tip') as Challenge
const pane = () => document.querySelector<HTMLElement>('[data-pane]')!
const turn = (angle: number) => fireEvent.click(screen.getByText(`turn ${angle}`))
const lookBothWays = () => {
  turn(-30)
  turn(0)
  turn(30)
}
const task = (id: string) => document.querySelector<HTMLElement>(`[data-task="${id}"]`)!
const status = () =>
  [...document.querySelectorAll('[role="status"]')].map((node) => node.textContent).join(' | ')

function place(answer: string) {
  const [depth, side] = answer.split('-')
  fireEvent.click(document.querySelector(`input[name="nodule-depth"][value="${depth}"]`)!)
  fireEvent.click(document.querySelector(`input[name="nodule-side"][value="${side}"]`)!)
  fireEvent.click(document.querySelector('[data-nodule-commit]')!)
}

function flipDepth(answer: string) {
  const [depth, side] = answer.split('-')
  return `${depth === 'anterior' ? 'posterior' : 'anterior'}-${side}`
}

it('runs set A from the frontal image to the debrief', () => {
  const track = jest.fn()
  render(<NoduleFromTheTip item={item} locale="en" variant="set-a" track={track} />)
  const entries = positionsFor('set-a')

  // The image alone: no bronchus, no 3D view, no readout, one control.
  expect(pane().dataset.paneIndependent).toBe('true')
  expect(pane().dataset.paneAirways).toBe('off')
  expect(pane().dataset.paneDrill).toBe(entries[0].id)
  expect(pane().dataset.paneControls).toBe('drillOrbit')
  expect(pane().dataset.paneReadouts).toBe('')
  // Nothing to place until both obliques are seen.
  expect(document.querySelector('[data-nodule-place]')).toBeNull()
  turn(-30)
  expect(status()).toContain('LAO 30° seen. Now turn to RAO 30°.')
  expect(document.querySelector('[data-nodule-place]')).toBeNull()
  turn(30)
  expect(document.querySelector('[data-nodule-place]')).not.toBeNull()

  // A depth read backwards is named by its half and leaves the task open.
  place(flipDepth(entries[0].answer))
  expect(status()).toContain('The side is as you read it; the depth is not.')
  expect(task('position-1').dataset.done).toBe('false')
  expect(document.querySelector('[data-nodule-next]')).toBeNull()
  expect(pane().dataset.paneAirways).toBe('off')
  place(entries[0].answer)
  expect(status()).toContain('Yes: the nodule lies')
  expect(task('position-1').dataset.done).toBe('true')
  // Placed: the bronchi over the nodule are drawn, as the course's drill draws them.
  expect(pane().dataset.paneAirways).toBe('lesion')
  expect(pane().dataset.paneIndependent).toBe('true')

  // The next position opens frontal, its bronchi hidden again.
  fireEvent.click(document.querySelector('[data-nodule-next]')!)
  expect(pane().dataset.paneDrill).toBe(entries[1].id)
  expect(pane().dataset.paneOrbit).toBe('0')
  expect(pane().dataset.paneAirways).toBe('off')
  expect(document.querySelector('[data-nodule-place]')).toBeNull()
  lookBothWays()
  place(entries[1].answer)
  fireEvent.click(document.querySelector('[data-nodule-next]')!)
  // The text never names a bronchus before the final call.
  expect(document.body.textContent).not.toMatch(/\bLB\d|lower lobe bronchus|main bronchus/)
  lookBothWays()
  place(entries[2].answer)

  // The last position placed: its bronchi are drawn for the final call, still on the image alone.
  expect(pane().dataset.paneAirways).toBe('lesion')
  expect(pane().dataset.paneIndependent).toBe('true')
  expect(document.querySelector('[data-nodule-next]')).toBeNull()
  const answer = withdrawalAnswer(entries[2])
  fireEvent.click(document.querySelector(`input[name="nodule-withdraw"][value="${answer}"]`)!)
  expect(screen.getByText(WITHDRAWAL_LABELS[answer])).toBeTruthy()
  fireEvent.click(document.querySelector('[data-nodule-commit-withdraw]')!)

  // The debrief: four rows, the first one missed at first, the 3D view open on it.
  const debrief = document.querySelector<HTMLElement>('[data-challenge-debrief]')!
  expect(debrief).not.toBeNull()
  expect(track).toHaveBeenCalledWith('explanation')
  const rows = [...debrief.querySelectorAll<HTMLElement>('[data-debrief-row]')]
  expect(rows.map((row) => row.dataset.debriefRow)).toEqual([
    'Catheter position 1',
    'Catheter position 2',
    'Catheter position 3',
    'Where to withdraw',
  ])
  expect(debrief.textContent).toContain('3 of 4 as an expert would do them.')
  expect(rows[0].textContent).toContain('the depth differed')
  expect(pane().dataset.paneIndependent).toBe('false')
  expect(pane().dataset.paneAirways).toBe('lesion')
  expect(pane().dataset.paneDrill).toBe(entries[0].id)
  expect(document.querySelector('[data-axial]')?.getAttribute('data-axial')).toBe(entries[0].id)
  expect(document.querySelector('[data-nodule-focus]')?.textContent).toContain(
    'Catheter position 1, on the image.',
  )

  // Look again at another position; the C-arm still turns.
  fireEvent.click(screen.getByRole('button', { name: 'Position 3' }))
  expect(pane().dataset.paneDrill).toBe(entries[2].id)
  expect(document.querySelector('[data-axial]')?.getAttribute('data-axial')).toBe(entries[2].id)
  turn(-12)
  expect(pane().dataset.paneOrbit).toBe('-12')

  // Start over returns to the frontal image of position 1.
  fireEvent.click(screen.getByRole('button', { name: /Start over/ }))
  expect(document.querySelector('[data-challenge-debrief]')).toBeNull()
  expect(pane().dataset.paneIndependent).toBe('true')
  expect(pane().dataset.paneAirways).toBe('off')
  expect(pane().dataset.paneDrill).toBe(entries[0].id)
})

it('shows the expert path on request, without rows', () => {
  render(<NoduleFromTheTip item={item} locale="en" variant="set-c" track={jest.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: /Show me the expert path/ }))
  const debrief = document.querySelector<HTMLElement>('[data-challenge-debrief]')!
  expect(debrief.querySelector('h2')?.textContent).toBe('The expert path')
  expect(debrief.querySelectorAll('[data-debrief-row]')).toHaveLength(0)
  expect(debrief.textContent).toContain('withdraw to the left main bronchus')
  expect(pane().dataset.paneIndependent).toBe('false')
})
