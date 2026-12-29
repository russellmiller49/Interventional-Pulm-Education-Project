import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { challengeBySlug } from '../../catalog'
import TimeTheBalloon from './index'
import { balloonStart, errorNames, expertSteps, patients } from './logic'
import meta from './meta'

beforeAll(() => {
  jest.useFakeTimers()
  // jsdom has no layout; the kit's debrief scrolls itself into view.
  Element.prototype.scrollIntoView = jest.fn()
})
afterAll(() => jest.useRealTimers())

const item = challengeBySlug('time-the-balloon')!
/** Builder and scoring words the site's copy rules refuse in learner copy. */
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam|quiz|competenc|\bwrong\b|incorrect/i
// The one sentence reused from the module's Section 3 that says "correct", about timing itself.
const moduleSentence = 'Correct timing is a precondition, not an outcome.'

function watch(beats: number, heartRateBpm: number) {
  const ms = Math.ceil((beats * 60000) / heartRateBpm / 250) * 250
  act(() => {
    jest.advanceTimersByTime(ms)
  })
}

describe.each(meta.variants)('time-the-balloon on screen: %s', (variant) => {
  it('shows no setting or alarm, then the expert path on the real controls reaches the debrief', () => {
    const track = jest.fn()
    const { container } = render(
      <TimeTheBalloon item={item} locale="en" variant={variant} track={track} />,
    )
    const heartRate = balloonStart(variant).patient.heartRateBpm
    expect(container.querySelector('[data-balloon-strip="live"]')).not.toBeNull()
    expect(container.querySelector('[data-balloon-control]')).toBeNull()
    expect(container.textContent).not.toMatch(/\d+ ms|critical|advisory|warning|timing index/i)
    expect(container.textContent).not.toMatch(refused)

    for (const step of expertSteps(variant)) {
      if (step.kind === 'ratio')
        fireEvent.click(screen.getByRole('button', { name: `1:${step.ratio}` }))
      if (step.kind === 'call')
        fireEvent.click(screen.getByRole('button', { name: errorNames[step.error] }))
      if (step.kind === 'press') {
        const group = container.querySelector(`[data-balloon-control="${step.event}"]`)
        fireEvent.click(
          within(group as HTMLElement).getByRole('button', {
            name: step.direction === 'earlier' ? 'Earlier' : 'Later',
          }),
        )
      }
      if (step.kind === 'watch') watch(step.beats, heartRate)
    }

    const debrief = container.querySelector('[data-challenge-debrief]')
    expect(debrief).not.toBeNull()
    expect(track).toHaveBeenCalledWith('explanation')
    expect(container.querySelectorAll('[data-debrief-row]').length).toBe(5)
    expect(debrief!.textContent).not.toMatch(/differs/)
    expect(container.querySelectorAll('[data-balloon-strip="annotated"]')).toHaveLength(2)
    expect(container.textContent!.replace(moduleSentence, '')).not.toMatch(refused)
  })
})

it('a misread is answered without naming the error, and the timing stays closed', () => {
  const { container } = render(
    <TimeTheBalloon item={item} locale="en" variant="case-1" track={jest.fn()} />,
  )
  expect(patients['case-1'].error).toBe('late-deflation')
  fireEvent.click(screen.getByRole('button', { name: 'Early deflation' }))
  const note = screen.getByText(/does not fit this trace/)
  expect(note.textContent).not.toMatch(/late|early/i)
  expect(container.querySelector('[data-balloon-control]')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Late deflation' }))
  expect(container.querySelectorAll('[data-balloon-control]')).toHaveLength(2)
})

it('Show me the expert path stops the clock and draws both traces annotated', () => {
  const { container } = render(
    <TimeTheBalloon item={item} locale="en" variant="case-2" track={jest.fn()} />,
  )
  fireEvent.click(screen.getByRole('button', { name: /expert path/ }))
  expect(screen.getByRole('heading', { name: 'The expert path' })).toBeTruthy()
  expect(container.querySelectorAll('[data-balloon-strip="annotated"]')).toHaveLength(2)
  expect(container.querySelector('[data-balloon-strip="live"]')).toBeNull()
})
