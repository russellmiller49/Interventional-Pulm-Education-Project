import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { challengeBySlug, type Challenge } from '../../catalog'
import LowFlowAlarm from './index'
import { VARIANTS, causeOf, expertActions, type LowFlowAction, type Variant } from './logic'

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})
beforeEach(() => {
  jest.useFakeTimers()
})
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

const item = challengeBySlug('low-flow-alarm') as Challenge
const surface = () => document.querySelector<HTMLElement>('[data-low-flow-alarm]')!
const task = (id: string) => document.querySelector<HTMLElement>(`[data-task="${id}"]`)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const seconds = (n: number) => act(() => void jest.advanceTimersByTime(n * 1000))

function mount(variant: Variant) {
  const track = jest.fn()
  render(<LowFlowAlarm item={item} locale="en" variant={variant} track={track} />)
  return track
}

function place(choice: string) {
  fireEvent.click(button('Circulation map'))
  fireEvent.click(document.querySelector(`input[name="low-flow-place"][value="${choice}"]`)!)
  fireEvent.click(button('Place it here'))
}

/** The same press on screen for each action the logic tests dispatch. */
function press(action: LowFlowAction) {
  if (action.type === 'WEDGE') fireEvent.click(button('Wedge the catheter'))
  else if (action.type === 'ECHO') fireEvent.click(button('Echo the pump'))
  else if (action.type === 'PLACE') place(action.place)
  else if (action.type === 'LEVEL')
    fireEvent.click(button(action.change > 0 ? 'Turn the level up' : 'Turn the level down'))
  else if (action.type === 'TREAT')
    fireEvent.click(document.querySelector(`[data-treat="${action.treatment}"]`)!)
}

/** What the stylesheet hides (jsdom applies none). */
const HIDDEN = [
  '[data-map-line-key]',
  "[data-echo-figure] > [role='group']",
  "[data-finished='false'] [data-echo-reading]",
]
function readable() {
  const copy = document.body.cloneNode(true) as HTMLElement
  for (const selector of HIDDEN) for (const node of copy.querySelectorAll(selector)) node.remove()
  const labels = [...copy.querySelectorAll('[aria-label]')].map((node) =>
    node.getAttribute('aria-label'),
  )
  return [copy.textContent, ...labels].join(' | ')
}
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|software|score|points|grade|\bpass(es|ed)?\b|mastery|\bexam|\btest|quiz|competenc|\bwrong\b|incorrect|\bcorrect/i

it.each(VARIANTS)('%s: the expert path on the screen finishes with every row met', (variant) => {
  const track = mount(variant)
  expect(readable()).not.toMatch(refused)
  expect(task('look')?.dataset.done).toBe('false')
  for (const action of expertActions[variant]) {
    press(action)
    seconds(3)
    expect(readable()).not.toMatch(refused)
  }
  expect(document.querySelector('[data-challenge-debrief]')).toBeNull()
  seconds(8)
  expect(document.querySelector('[data-challenge-debrief]')).not.toBeNull()
  expect(track).toHaveBeenCalledWith('explanation')
  expect(screen.getByText(/^(\d) of \1 as an expert would do them/)).toBeTruthy()
  expect(document.querySelector('[data-pump-level]')?.textContent).toBe('P-6')
  expect(readable()).not.toMatch(refused)
  // Finished: the clock and the controls stop.
  const frozen = surface().textContent
  seconds(5)
  expect(surface().textContent).toBe(frozen)
  expect(button('Turn the level up')).toHaveProperty('disabled', true)
})

it.each(VARIANTS)('%s: opens the same, with nothing named', (variant) => {
  mount(variant)
  seconds(2)
  expect(document.querySelector('[data-pump-alarms]')?.textContent).toBe('Low flow')
  expect(document.querySelector('input[name="low-flow-place"]')).toBeNull()
  expect(button('Echo')).toHaveProperty('disabled', true)
  const text = readable()
  expect(text).not.toMatch(/too deep|underfilled|failing|out of position|holding the flow down:/i)
  expect(document.querySelectorAll('[data-map-emphasis-target]')).toHaveLength(0)
})

it('draws this patient’s pump position on the module’s own echo figure', () => {
  mount('case-2')
  fireEvent.click(button('Echo the pump'))
  const figure = () => document.querySelector<HTMLElement>('[data-echo-figure]')
  expect(figure()?.dataset.echoState).toBe('too-deep')
  expect(document.querySelector('[data-echo-depth]')?.textContent).toMatch(/5 cm/)
  expect(document.querySelector('[data-pump-alarms]')?.textContent).toMatch(/Pump position/)
  fireEvent.click(document.querySelector('[data-treat="reposition"]')!)
  expect(figure()?.dataset.echoState).toBe('aligned')
  for (const selector of HIDDEN.slice(1))
    expect([selector, document.querySelectorAll(selector).length]).toEqual([selector, 1])
  cleanup()
  mount('case-1')
  expect(document.querySelectorAll('[data-map-line-key]')).toHaveLength(1)
  fireEvent.click(button('Echo the pump'))
  expect(figure()?.dataset.echoState).toBe('aligned')
})

it('answers a place that does not fit with what to read again, and lights the map only when it fits', () => {
  mount('case-3')
  press({ type: 'WEDGE' })
  press({ type: 'ECHO' })
  place('arteries')
  expect(task('place')?.dataset.done).toBe('false')
  expect(document.body.textContent).toMatch(/Read the MAP again/)
  expect(document.querySelectorAll('[data-map-emphasis-target]')).toHaveLength(0)
  place(causeOf['case-3'])
  expect(task('place')?.dataset.done).toBe('true')
  expect(document.querySelector('[data-map-emphasis-target="venous-return"]')).not.toBeNull()
  expect(screen.queryByText('Place it here')).toBeNull()
})

it('shows the suction alarm and a lower flow when the level goes up on case-1', () => {
  mount('case-1')
  const flow = () => Number(document.querySelector('[data-pump-flow]')?.textContent)
  const before = flow()
  fireEvent.click(button('Turn the level up'))
  expect(flow()).toBeLessThan(before)
  expect(document.querySelector('[data-pump-alarms]')?.textContent).toMatch(/Suction/)
})

it.each(VARIANTS)('%s: shows the expert path from any point, and starts over', (variant) => {
  mount(variant)
  fireEvent.click(button('Turn the level up'))
  fireEvent.click(screen.getByText('Show me the expert path'))
  expect(screen.getByText('The expert path')).toBeTruthy()
  expect(document.querySelectorAll('[data-challenge-debrief] ol > li').length).toBeGreaterThan(3)
  expect(document.querySelectorAll('[data-debrief-row]')).toHaveLength(0)
  expect(document.querySelector('[data-pump-level]')?.textContent).toBe('P-6')
  expect(readable()).not.toMatch(refused)
  fireEvent.click(button('Start over'))
  expect(document.querySelector('[data-challenge-debrief]')).toBeNull()
  expect(document.querySelector('[data-pump-level]')?.textContent).toBe('P-4')
})
