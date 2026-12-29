import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { challengeBySlug, type Challenge } from '../../catalog'
import TwoArterialLines from './index'
import { SETTLE_SECONDS, VARIANTS, expertActions, type LinesAction, type Variant } from './logic'

jest.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
    href: string
    children: ReactNode
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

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

const item = challengeBySlug('two-arterial-lines') as Challenge
const surface = () => document.querySelector<HTMLElement>('[data-two-arterial-lines]')!
const task = (id: string) => document.querySelector<HTMLElement>(`[data-task="${id}"]`)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const seconds = (n: number) => act(() => void jest.advanceTimersByTime(n * 1000))
const draw = (site: string) => fireEvent.click(document.querySelector(`[data-draw="${site}"]`)!)

function mount(variant: Variant) {
  const track = jest.fn()
  render(<TwoArterialLines item={item} locale="en" variant={variant} track={track} />)
  return track
}

function place(mixing: string) {
  fireEvent.click(document.querySelector(`input[value="${mixing}"]`)!)
  fireEvent.click(button('Place it here'))
}

/** The same press on screen for each action the logic tests dispatch; `null` is the wait. */
function press(action: LinesAction | null) {
  if (action === null) seconds(SETTLE_SECONDS)
  else if (action.type === 'SAMPLE') draw(action.site)
  else if (action.type === 'PLACE') place(action.mixing)
  else if (action.type === 'SWEEP')
    fireEvent.click(button(action.change > 0 ? /^Raise the sweep/ : /^Lower the sweep/))
  else if (action.type === 'TRACE_GAS_LINE') fireEvent.click(button('Trace the gas line'))
  else if (action.type === 'RECONNECT_GAS') fireEvent.click(button('Reconnect the gas supply'))
  else if (action.type === 'RAISE_VENTILATOR') fireEvent.click(button('Raise ventilator support'))
  else if (action.type === 'PLAN')
    fireEvent.click(document.querySelector(`[data-plan="${action.plan}"]`)!)
}

/** What the stylesheet hides (jsdom applies none). */
const HIDDEN = [
  "[id='cardiohelp-console'] > div:has([id='console-heading'])",
  '[data-console-notes]',
  '[data-diagram-preview-boundary]',
  '[data-diagram-boundary]',
  '[data-concept-diagram] > div:has([data-schematic-label])',
  '[data-concept-diagram] > ul',
]
const UNPLACED = [
  '[data-stream]',
  '[data-mixing-band]',
  '[data-mixing-band] + text',
  '[data-mixing-band] + text + text',
  '[data-illustration-caption]',
]
function readable() {
  const copy = document.body.cloneNode(true) as HTMLElement
  const found = HIDDEN.flatMap((selector) => [...copy.querySelectorAll(selector)])
  const aorta = copy.querySelector('[data-aorta="unplaced"], [data-aorta="none"]')
  if (aorta) found.push(...UNPLACED.flatMap((selector) => [...aorta.querySelectorAll(selector)]))
  found.push(...copy.querySelectorAll('svg desc, .sr-only, [data-console-reading-only]'))
  for (const node of found) node.remove()
  const labels = [...copy.querySelectorAll('[aria-label]')].map((node) =>
    node.getAttribute('aria-label'),
  )
  return [copy.textContent, ...labels].join(' | ')
}
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|software|score|points|\bgrade|\bpass(es|ed)?\b|mastery|\bexam|\btest|quiz|competenc|\bwrong\b|incorrect|\bcorrect/i

it.each(VARIANTS)('%s: the expert path on the screen finishes with every row met', (variant) => {
  const track = mount(variant)
  for (const action of expertActions(variant)) {
    expect(document.querySelector('[data-challenge-debrief]')).toBeNull()
    expect(readable()).not.toMatch(refused)
    press(action)
  }
  expect(document.querySelector('[data-challenge-debrief]')).not.toBeNull()
  expect(track).toHaveBeenCalledWith('explanation')
  expect(screen.getByText(/^(\d) of \1 as an expert would do them/)).toBeTruthy()
  expect(readable()).not.toMatch(refused)
  // Finished: the clock and the controls stop.
  const frozen = surface().textContent
  seconds(5)
  expect(surface().textContent).toBe(frozen)
  expect(document.querySelector('[data-draw="femoral"]')).toHaveProperty('disabled', true)
})

it.each(VARIANTS)('%s: opens with nothing named', (variant) => {
  mount(variant)
  seconds(3)
  const text = readable()
  expect(text).not.toMatch(refused)
  expect(text).not.toMatch(
    /differential|hypercapni|interrupt|disconnect|reconnect|right-arm|native lungs|PaCO₂ \d|SaO₂ \d/i,
  )
  expect(text).toMatch(/no trace/)
  expect(document.querySelector<HTMLElement>('[data-aorta]')?.dataset.aorta).toBe('unplaced')
  expect(document.querySelector('[data-plan]')).toBeNull()
  expect(document.querySelector('input[name="two-arterial-lines-mixing"]')).toBeNull()
})

it('finds every module element its stylesheet hides', () => {
  mount('case-1')
  for (const selector of [...HIDDEN, ...UNPLACED])
    expect([selector, document.querySelectorAll(selector).length > 0]).toEqual([selector, true])
  const band = document.querySelector('[data-mixing-band]')!
  expect(band.nextElementSibling?.textContent).toBe('Mixing region')
  expect(band.nextElementSibling?.nextElementSibling?.textContent).toBe('(illustrative)')
})

it('draws the place being considered on the module’s aorta, and answers one that does not fit', () => {
  mount('case-1')
  draw('right-radial')
  draw('femoral')
  expect(document.querySelector('[data-place-commit]')).toBeNull()
  draw('post-oxygenator')
  fireEvent.click(document.querySelector('input[value="circuit"]')!)
  const band = () =>
    document.querySelector<HTMLElement>('[data-concept-diagram]')?.dataset.mixingBandPosition
  expect(band()).toBe('proximal')
  fireEvent.click(button('Place it here'))
  expect(task('place')?.dataset.done).toBe('false')
  expect(document.body.textContent).toMatch(/Would the right arm read 78% if that blood reached it/)
  place('native')
  expect(task('place')?.dataset.done).toBe('true')
  expect(band()).toBe('distal')
})

it('turns the pump on the console itself, and says what to do next', () => {
  mount('case-1')
  fireEvent.click(button('Increase setpoint'))
  expect(document.body.textContent).toMatch(/Pump speed 3400 → 3450 rpm/)
  fireEvent.click(button('Raise ventilator support'))
  expect(task('change')?.dataset.done).toBe('false')
  fireEvent.click(button('Decrease setpoint'))
  expect(task('change')?.dataset.done).toBe('true')
})

it.each(VARIANTS)('%s: shows the expert path from any point, and starts over', (variant) => {
  mount(variant)
  draw('femoral')
  fireEvent.click(screen.getByText('Show me the expert path'))
  expect(screen.getByText('The expert path')).toBeTruthy()
  expect(document.querySelectorAll('[data-challenge-debrief] ol > li')).toHaveLength(6)
  expect(document.querySelectorAll('[data-debrief-row]')).toHaveLength(0)
  expect(document.querySelectorAll('[data-sample]')).toHaveLength(4)
  expect(readable()).not.toMatch(refused)
  fireEvent.click(button('Start over'))
  expect(document.querySelector('[data-challenge-debrief]')).toBeNull()
  expect(document.querySelectorAll('[data-sample]')).toHaveLength(0)
})
