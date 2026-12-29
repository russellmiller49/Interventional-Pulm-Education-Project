import { act, fireEvent, render, screen } from '@testing-library/react'
import {
  ventilationSimulationReducer,
  type VentilationSimulationState,
} from '@/features/mechanical-ventilation/engine'
import { completedBreath } from '@/features/mechanical-ventilation/engine/teachingBreath'
import { challengeBySlug } from '../../catalog'
import BreathOutOfStep from './index'
import { nameLabel, patients, stepStart, stopAt } from './logic'
import meta from './meta'

beforeAll(() => {
  jest.useFakeTimers()
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  // jsdom has no layout; the kit's debrief scrolls itself into view.
  Element.prototype.scrollIntoView = jest.fn()
})
afterAll(() => jest.useRealTimers())

const item = challengeBySlug('breath-out-of-step')!
/** Builder and scoring words the site's copy rules refuse in learner copy. */
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

function wait(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms)
  })
}

/** The copy this challenge writes — the text column and the panel beside the console — word by word. */
function ownCopy(container: HTMLElement) {
  const words: string[] = []
  for (const selector of ['[data-challenge-text]', '[data-step-side]']) {
    const root = container.querySelector(selector)
    if (!root) continue
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      words.push(node.textContent ?? '')
  }
  return words.join(' ')
}

/** The same patient after the same ticks: the host ticks 0.1 s every 100 ms. */
function after(variant: (typeof meta.variants)[number], ticks: number): VentilationSimulationState {
  let state = stepStart(variant)
  for (let i = 0; i < ticks; i += 1)
    state = ventilationSimulationReducer(state, { type: 'TICK', seconds: 0.1 })
  return state
}

describe.each(meta.variants)('breath-out-of-step on screen: %s', (variant) => {
  it('finds the place on a frozen breath, then names it, then shows the expert path', () => {
    const patient = patients[variant]
    const { container } = render(
      <BreathOutOfStep item={item} locale="en" variant={variant} track={jest.fn()} />,
    )
    expect(ownCopy(container)).not.toMatch(refused)
    expect(screen.queryByText('What is it?')).toBeNull()

    wait(8000)
    fireEvent.click(screen.getByRole('button', { name: 'Freeze the last breath' }))
    const slider = screen.getByRole('slider', { name: 'Captured breath time cursor' })
    const use = screen.getByRole('button', { name: 'Use this captured interval' })

    // Not moved yet: nothing is recorded.
    fireEvent.click(use)
    expect(screen.getByText(/Move the cursor to the moment they part first/)).toBeTruthy()

    const breath = completedBreath(after(variant, 80).waveforms)
    const keyed = breath
      .slice(0, -1)
      .findIndex((_, index) => index > 0 && stopAt(breath, index) === patient.keyedStop)
    fireEvent.change(slider, { target: { value: String(keyed) } })
    fireEvent.click(use)
    expect(screen.getByText(/^That is where they part/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: nameLabel(patient.caseId) }))
    expect(screen.getByText(/^Noted\./)).toBeTruthy()
    expect(ownCopy(container)).not.toMatch(refused)

    fireEvent.click(screen.getByRole('button', { name: 'Back to live breathing' }))
    fireEvent.click(screen.getByRole('button', { name: /Show me the expert path/ }))
    const debrief = container.querySelector('[data-challenge-debrief]')
    expect(debrief).not.toBeNull()
    expect(debrief!.textContent).toContain(patient.path[2])
    expect(ownCopy(container)).not.toMatch(refused)
  })
})
