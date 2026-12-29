import { act, fireEvent, render, screen } from '@testing-library/react'
import { challengeBySlug } from '../../catalog'
import CrrtPressureAlarm from './index'
import { expertPath, movedSignals, alarmStart, siteOf, variantOf } from './logic'
import meta from './meta'

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})
beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

const item = challengeBySlug('crrt-pressure-alarm')!
/** Builder and scoring words the site's copy rules refuse in learner copy. */
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

/** Everything on screen except the module's own drawing (its hidden descriptions are the module's). */
function ownCopy(container: HTMLElement) {
  const copy = container.cloneNode(true) as HTMLElement
  for (const node of copy.querySelectorAll('section[data-presentation]')) node.remove()
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT)
  const words: string[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    words.push(node.textContent ?? '')
  return words.join(' ')
}

const mount = (variant: string, track = jest.fn()) =>
  render(<CrrtPressureAlarm item={item} locale="en" variant={variant} track={track} />)
const click = (container: HTMLElement, selector: string) =>
  fireEvent.click(container.querySelector(selector)!)
const wait = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms)
  })

describe.each(meta.variants)('crrt-pressure-alarm on screen: %s', (id) => {
  const variant = variantOf(id)

  it('opens on the alarm without naming the answer', () => {
    const { container } = mount(variant)
    wait(1000)
    const copy = ownCopy(container)
    expect(copy).not.toMatch(refused)
    expect(copy).not.toMatch(/Extremely|clot|kink|vessel wall/i)
    expect(container.querySelector('[data-site]')).toBeNull()
    expect(container.querySelector('[data-bedside]')).toBeNull()
    expect(container.querySelectorAll('[data-task][data-done="true"]')).toHaveLength(0)
  })

  it('the expert path on the real controls reaches a debrief with every row met', () => {
    const track = jest.fn()
    const { container } = mount(variant, track)
    const { start, alarmed } = alarmStart(variant)
    for (const signal of movedSignals(start, alarmed))
      click(container, `[data-signal="${signal}"] input`)
    click(container, '[data-record-moved]')
    expect(container.querySelectorAll('[data-site]')).toHaveLength(4)
    click(container, `[data-site="${siteOf(variant)}"]`)
    click(container, '[data-place-commit]')
    click(container, '[data-pump]')
    click(container, `[data-bedside="${siteOf(variant)}"]`)
    expect(ownCopy(container)).not.toMatch(refused)
    click(container, '[data-pump]')
    wait(12_000)
    click(container, '[data-chart]')

    const debrief = container.querySelector('[data-challenge-debrief]')!
    expect(debrief).not.toBeNull()
    expect(debrief.textContent).not.toMatch(/differs/)
    expect(track).toHaveBeenCalledWith('explanation')
    expect(ownCopy(container)).not.toMatch(refused)
    // The clock has stopped for good.
    const status = () => container.querySelector('[data-circuit-status]')!.textContent
    const frozen = status()
    wait(5000)
    expect(status()).toBe(frozen)
  })

  it('Show me the expert path gives the steps and stops the clock', () => {
    const { container } = mount(variant)
    fireEvent.click(screen.getByRole('button', { name: /Show me the expert path/ }))
    for (const step of expertPath(variant)) expect(screen.getByText(step)).toBeTruthy()
    expect(container.querySelectorAll('[data-debrief-row]')).toHaveLength(0)
    expect(ownCopy(container)).not.toMatch(refused)
    const status = () => container.querySelector('[data-circuit-status]')!.textContent
    const frozen = status()
    wait(5000)
    expect(status()).toBe(frozen)
  })
})

it('trims only the parts of the module drawing it means to', () => {
  const { container } = mount('case-1')
  const panel = container.querySelector('section[data-presentation]')!
  expect(panel.querySelector(':scope > h3')).not.toBeNull()
  expect(
    panel.querySelector(':scope > [role="group"][aria-label="Line pattern legend"]'),
  ).not.toBeNull()
  expect(panel.querySelector(':scope > div > [data-crrt-circuit-expand]')).not.toBeNull()
  expect(panel.querySelector('svg[data-overlay][role="img"]')).not.toBeNull()
})
