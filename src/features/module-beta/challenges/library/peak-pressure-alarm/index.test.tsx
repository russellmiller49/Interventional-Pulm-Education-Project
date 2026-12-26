import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { challengeBySlug } from '../../catalog'
import PeakPressureAlarm from './index'
import { keyedReading, readingLabel, treatments } from './logic'
import meta from './meta'

beforeAll(() => {
  jest.useFakeTimers()
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  // jsdom has no layout; the kit's debrief scrolls itself into view.
  Element.prototype.scrollIntoView = jest.fn()
})
afterAll(() => jest.useRealTimers())

const item = challengeBySlug('peak-pressure-alarm')!
/** Builder and scoring words the site's copy rules refuse in learner copy. */
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

/** Real milliseconds: the host ticks 0.1 s of the patient's clock every 100 ms. */
function wait(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms)
  })
}

/** The copy this challenge writes — the text column and the panel beside the console — word by word. */
function ownCopy(container: HTMLElement) {
  const words: string[] = []
  for (const selector of ['[data-challenge-text]', '[data-peak-bedside]']) {
    const root = container.querySelector(selector)
    if (!root) continue
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      words.push(node.textContent ?? '')
  }
  return words.join(' ')
}

function hold(container: HTMLElement) {
  const console = container.querySelector('[data-peak-console]') as HTMLElement
  fireEvent.click(within(console).getByRole('button', { name: 'Tools' }))
  fireEvent.click(within(console).getByRole('button', { name: 'Inspiratory hold' }))
}

describe.each(meta.variants)('peak-pressure-alarm on screen: %s', (variant) => {
  it('opens with the clock running, no plateau and no reading question', () => {
    const { container } = render(
      <PeakPressureAlarm item={item} locale="en" variant={variant} track={jest.fn()} />,
    )
    wait(1000)
    expect(container.textContent).not.toMatch(/Pplateau/)
    expect(screen.queryByText('What is driving the peak?')).toBeNull()
    expect(ownCopy(container)).not.toMatch(refused)
    expect(container.querySelector('[data-clock]')!.getAttribute('data-clock')).not.toBe('0.0')
  })
})

it('the expert path on the real controls reaches a debrief with every row met', () => {
  const track = jest.fn()
  const { container } = render(
    <PeakPressureAlarm item={item} locale="en" variant="case-3" track={track} />,
  )
  wait(2000)
  hold(container)
  wait(8000)
  fireEvent.click(screen.getByRole('button', { name: readingLabel(keyedReading) }))
  fireEvent.click(
    screen.getByRole('button', { name: 'Inspect the circuit, cuff, HME and connections' }),
  )
  expect(screen.getAllByText(/The HME appears loaded and resistive/).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: 'Remove the HME' }))
  // Watch the peak come down, then measure again.
  wait(25000)
  hold(container)
  wait(8000)

  const debrief = container.querySelector('[data-challenge-debrief]')
  expect(debrief).not.toBeNull()
  expect(track).toHaveBeenCalledWith('explanation')
  expect(container.querySelectorAll('[data-debrief-row]').length).toBe(5)
  expect(debrief!.textContent).not.toMatch(/differs/)
  expect(ownCopy(container)).not.toMatch(refused)
})

it('treating before measuring is answered, and Show me the expert path stops the clock', () => {
  const { container } = render(
    <PeakPressureAlarm item={item} locale="en" variant="case-1" track={jest.fn()} />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Remove the HME' }))
  expect(screen.getByText(/Inspect the circuit first/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: treatments[0].label }))
  fireEvent.click(screen.getByRole('button', { name: /Show me the expert path/ }))
  const clock = container.querySelector('[data-clock]')!.getAttribute('data-clock')
  wait(3000)
  expect(container.querySelector('[data-clock]')!.getAttribute('data-clock')).toBe(clock)
  expect(screen.getByText(/Suction the airway\./)).toBeTruthy()
  expect(ownCopy(container)).not.toMatch(refused)
})
