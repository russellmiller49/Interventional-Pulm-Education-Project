import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { challengeBySlug } from '../../catalog'
import SetThePeep from './index'
import meta from './meta'

beforeAll(() => {
  jest.useFakeTimers()
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  // jsdom has no layout; the kit's debrief scrolls itself into view.
  Element.prototype.scrollIntoView = jest.fn()
})
afterAll(() => jest.useRealTimers())

const item = challengeBySlug('set-the-peep')!
/** Builder and scoring words the site's copy rules refuse in learner copy. */
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

/** Real milliseconds: the clock moves 0.1 s of hers every 100 ms at 1×. */
function wait(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms)
  })
}

function ownCopy(container: HTMLElement) {
  return ['[data-challenge-text]', '[data-peep-bedside]']
    .map((selector) => container.querySelector(selector)?.textContent ?? '')
    .join(' ')
}

function mount(variant: string, track = jest.fn()) {
  const view = render(<SetThePeep item={item} locale="en" variant={variant} track={track} />)
  const vent = view.container.querySelector('[data-peep-console]') as HTMLElement
  const press = (name: string | RegExp, times = 1) => {
    for (let i = 0; i < times; i += 1) fireEvent.click(within(vent).getByRole('button', { name }))
  }
  return { ...view, vent, press, track }
}

/** On the Tools screen: a few breaths, the hold, and time for it to finish. */
function hold(press: (name: string) => void, which: 'Inspiratory hold' | 'Expiratory hold') {
  wait(8500)
  press(which)
  wait(9000)
}

describe.each(meta.variants)('set-the-peep on screen: %s', (variant) => {
  it('opens with the clock running, no plateau and no trapped gas named', () => {
    const { container } = mount(variant)
    wait(1000)
    expect(container.querySelector('[data-clock]')!.getAttribute('data-clock')).not.toBe('0.0')
    expect(ownCopy(container)).not.toMatch(refused)
    expect(ownCopy(container)).not.toMatch(/asthma|recruit|overdisten|trapped|intrinsic/i)
    expect(container.querySelector('[data-peep-table]')).toBeNull()
    expect(
      (screen.getByRole('button', { name: 'Leave her here' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    // The console's caption, which prints intrinsic PEEP, is the one the wrapper hides.
    const wrapper = container.querySelector('[data-peep-console]')!
    expect(wrapper.className).toContain('[&>section>p:last-child]:hidden')
    expect(wrapper.querySelector(':scope > section > p:last-child')!.textContent).toMatch(
      /intrinsic PEEP/,
    )
  })

  it('shows the expert path at any time and stops the clock', () => {
    const { container } = mount(variant)
    wait(500)
    fireEvent.click(screen.getByRole('button', { name: /Show me the expert path/ }))
    expect(container.querySelectorAll('[data-challenge-debrief] ol li').length).toBe(4)
    const clock = container.querySelector('[data-clock]')!.getAttribute('data-clock')
    wait(3000)
    expect(container.querySelector('[data-clock]')!.getAttribute('data-clock')).toBe(clock)
    expect(ownCopy(container)).not.toMatch(refused)
  })
})

it('case-1: the expert path on the real console reaches a debrief with every row met', () => {
  const { container, press, track } = mount('case-1')
  press('Tools')
  hold(press, 'Inspiratory hold')
  expect(screen.getByText(/You need a total PEEP/)).toBeTruthy()
  hold(press, 'Expiratory hold')
  // The knob drives PEEP from any screen.
  press('Increase selected control', 3)
  hold(press, 'Inspiratory hold')
  press('Increase selected control', 4)
  hold(press, 'Inspiratory hold')
  expect(container.querySelectorAll('[data-peep-table] tbody tr').length).toBe(3)
  fireEvent.click(screen.getByRole('button', { name: '5×' }))
  wait(15000)
  fireEvent.click(screen.getByRole('button', { name: 'Leave her here' }))
  const debrief = container.querySelector('[data-challenge-debrief]')!
  expect(debrief).not.toBeNull()
  expect(debrief.textContent).not.toMatch(/differs/)
  expect(track).toHaveBeenCalledWith('explanation')
  expect(ownCopy(container)).not.toMatch(refused)
})

it('case-3: the rate, set on the console, empties her; starting over clears the table', () => {
  const { container, press } = mount('case-3')
  press('Tools')
  hold(press, 'Inspiratory hold')
  hold(press, 'Expiratory hold')
  fireEvent.click(screen.getByRole('button', { name: 'Leave her here' }))
  expect(screen.getByText(/what is keeping the rest in/)).toBeTruthy()
  press('Controls')
  press(/^Rate, 24/)
  press('Decrease selected control', 10)
  press('Tools')
  hold(press, 'Expiratory hold')
  wait(20000)
  fireEvent.click(screen.getByRole('button', { name: 'Leave her here' }))
  expect(container.querySelector('[data-challenge-debrief]')).not.toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
  expect(container.querySelector('[data-peep-table]')).toBeNull()
  expect(container.querySelectorAll('[data-done="true"]').length).toBe(0)
})

it('answers a hold taken too soon, a mode change and a chest examination', () => {
  const { press } = mount('case-3')
  press('Tools')
  press('Increase selected control')
  press('Inspiratory hold')
  expect(screen.getByText(/Give her a few breaths first/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Examine her chest' }))
  expect(screen.getByText(/expiratory wheeze/)).toBeTruthy()
})
